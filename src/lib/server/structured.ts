import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import type { FieldHints } from "@/components/admin/structured-hints";
import { q } from "./db/client";
import { uploadsDir } from "./uploads";

/**
 * Lectura de formularios estructurados: el valor vigente define la forma y los
 * tipos; el formulario solo puede cambiar valores, nunca agregar claves ni tipos.
 */
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Completa claves que falten en el valor guardado con las del valor por defecto. */
export function mergeDefaults(def: unknown, cur: unknown): unknown {
  if (cur === undefined) return structuredClone(def);
  if (isObj(def) && isObj(cur)) {
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(def), ...Object.keys(cur)])) out[k] = mergeDefaults(def[k], cur[k]);
    return out;
  }
  return cur;
}

/** Plantilla para un elemento nuevo: unión de claves de los elementos por defecto, textos vacíos. */
export function blankItem(items: unknown[]): Record<string, unknown> {
  const union = items.reduce<unknown>((acc, it) => mergeDefaults(acc, it), {}) as Record<string, unknown>;
  const blank = (v: unknown): unknown => {
    if (typeof v === "string") return "";
    if (Array.isArray(v)) return v.every((x) => typeof x === "string") ? [] : v;
    if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)]));
    return v;
  };
  return blank(union) as Record<string, unknown>;
}

export const versionOf = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16);

const isStringList = (v: unknown[], key: string, h: FieldHints) => h.productLists?.includes(key) || v.every((x) => typeof x === "string");

export function parseStructured(current: unknown, defaults: unknown, fd: FormData, h: FieldHints, rootKey = "") {
  const errors: string[] = [];
  const label = (key: string) => h.labels[key] ?? key;

  function read(tpl: unknown, def: unknown, key: string, name: string, isNew: boolean, where: string): unknown {
    const raw = fd.get(name);
    const s = typeof raw === "string" ? raw.trim() : "";
    if (h.readonly?.includes(key)) {
      if (!isNew) return tpl;
      return key === "id" ? `${where.split(" ")[0].toLowerCase() || "item"}-${randomBytes(3).toString("hex")}` : tpl;
    }
    if (h.nullableNumbers?.includes(key)) {
      if (s === "") return null;
      const n = Number(s.replace(/\./g, "").replace(",", "."));
      if (!Number.isInteger(n) || n < 0) errors.push(`${where}${label(key)}: ingresá un número entero, o dejalo vacío.`);
      return Number.isInteger(n) && n >= 0 ? n : tpl;
    }
    if (typeof tpl === "boolean") return raw === "on";
    if (typeof tpl === "number") {
      const n = Number(s.replace(/\./g, "").replace(",", "."));
      if (s === "" || !Number.isInteger(n) || n < 0 || n > 10_000_000) { errors.push(`${where}${label(key)}: ingresá un número entero mayor o igual a 0.`); return tpl; }
      return n;
    }
    if (typeof tpl === "string" || tpl === null || tpl === undefined) {
      const max = h.textareas?.includes(key) ? 1200 : 300;
      if (s.length > max) errors.push(`${where}${label(key)}: máximo ${max} caracteres.`);
      const opts = h.enums?.[key];
      if (opts && !opts.some((o) => o.value === s && !o.disabled)) {
        errors.push(`${where}${label(key)}: opción no válida.`);
        return tpl;
      }
      return s.slice(0, max);
    }
    if (Array.isArray(tpl)) {
      const defArr = Array.isArray(def) ? def : tpl;
      if (isStringList(tpl, key, h) && isStringList(defArr, key, h)) {
        const list = [...new Set(s.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean))];
        if (list.length > 40) errors.push(`${where}${label(key)}: máximo 40 elementos.`);
        return list.slice(0, 40);
      }
      const fixed = h.fixedArrays?.includes(key);
      const n = Math.min(Number(fd.get(`${name}.__n`) ?? tpl.length) || 0, tpl.length);
      const out: unknown[] = [];
      for (let i = 0; i < n; i++) {
        if (!fixed && fd.get(`${name}.${i}.__del`) === "on") continue;
        out.push(read(tpl[i], fixed ? tpl[i] : blankItem(defArr), "", `${name}.${i}`, false, `${where}${label(key)} ${i + 1} · `));
      }
      if (!fixed && fd.get(`${name}.${n}.__add`) === "on") {
        const item = blankItem(defArr);
        out.push(read(item, item, "", `${name}.${n}`, true, `${h.itemNames?.[key] ?? "item"} nuevo · `));
      }
      if (out.length > 30) errors.push(`${where}${label(key)}: máximo 30 elementos.`);
      return out;
    }
    if (isObj(tpl)) {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(tpl)) {
        const v = read(tpl[k], isObj(def) ? def[k] : undefined, k, `${name}.${k}`, isNew, where);
        if (h.optional?.includes(k) && (v === "" || (Array.isArray(v) && !v.length))) continue;
        out[k] = v;
      }
      // Claves opcionales que el elemento no tenía pero el formulario mostró (p. ej. localidades en una zona nueva)
      if (isObj(def)) for (const k of Object.keys(def)) {
        if (k in tpl || !h.optional?.includes(k)) continue;
        const v = read(def[k], def[k], k, `${name}.${k}`, isNew, where);
        if (!(v === "" || (Array.isArray(v) && !v.length))) out[k] = v;
      }
      return out;
    }
    return tpl;
  }

  const value = read(current, defaults, rootKey, "f", false, "");
  return { value, errors };
}

/** Recorre el valor y aplica las validaciones comunes (enlaces, imágenes, productos). */
export async function validateCommon(value: unknown, h: FieldHints) {
  const errors: string[] = [];
  const productRefs = new Set<string>();
  const label = (k: string) => h.labels[k] ?? k;
  const walk = (v: unknown, where: string) => {
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${where}${i + 1} · `)); return; }
    if (!isObj(v)) return;
    for (const [k, x] of Object.entries(v)) {
      if (k === "href" && typeof x === "string" && x && !/^\/[^\s]*$|^https:\/\/[^\s]+$/.test(x)) errors.push(`${where}${label(k)}: usá una ruta interna (/…) o una dirección https://.`);
      if (/^image/.test(k) && !/Alt$/.test(k) && typeof x === "string") {
        if (!x) errors.push(`${where}${label(k)}: elegí una imagen.`);
        else if (!mediaExists(x)) errors.push(`${where}${label(k)}: no existe la imagen «${x}».`);
        const alt = v[`${k}Alt`] ?? (k === "image" ? v.alt : undefined);
        if (typeof alt === "string" && !alt.trim()) errors.push(`${where}${label(`${k}Alt`) ?? "Descripción"}: describí la imagen (accesibilidad).`);
      }
      if (h.productLists?.includes(k) && Array.isArray(x)) x.forEach((p) => productRefs.add(String(p)));
      if (isObj(x) || Array.isArray(x)) walk(x, where);
    }
  };
  walk(value, "");
  // Productos: acepta código o slug y normaliza a código
  let map = new Map<string, string>();
  if (productRefs.size) {
    const rows = await q<{ id: string; slug: string; status: string }>("select id, slug, status from products where id = any($1) or slug = any($1)", [[...productRefs]]);
    map = new Map(rows.flatMap((r) => [[r.id, r.id], [r.slug, r.id]]));
    for (const ref of productRefs) if (!map.has(ref)) errors.push(`Producto «${ref}» inexistente.`);
  }
  const normalize = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(normalize);
    if (!isObj(v)) return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, h.productLists?.includes(k) && Array.isArray(x) ? [...new Set(x.map((p) => map.get(String(p)) ?? String(p)))] : normalize(x)]));
  };
  return { value: normalize(value), errors };
}

/** ¿La ruta de imagen apunta a un archivo existente de /public/media o de las subidas? */
export function mediaExists(url: string) {
  if (!/^\/media\/[a-z0-9/_.-]+$/i.test(url) || url.includes("..")) return false;
  if (url.startsWith("/media/uploads/")) return existsSync(path.join(uploadsDir(), url.slice("/media/uploads/".length)));
  return existsSync(path.join(process.cwd(), "public", url));
}

export async function mediaLibrary() {
  const { readdir } = await import("node:fs/promises");
  const pub = await readdir(path.join(process.cwd(), "public/media/editorial")).catch(() => [] as string[]);
  const up = await readdir(uploadsDir()).catch(() => [] as string[]);
  return [...pub.filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => `/media/editorial/${f}`), ...up.filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => `/media/uploads/${f}`)];
}
