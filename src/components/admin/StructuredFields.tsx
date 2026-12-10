import type { ReactNode } from "react";
import type { FieldHints } from "./structured-hints";
import { KIND_LABEL } from "./structured-hints";

/**
 * Renderiza un formulario a partir de un valor JSON. Los nombres de campo
 * (f.clave.0.subclave) los interpreta parseStructured en el servidor.
 */
type Props = { value: unknown; defaults: unknown; hints: FieldHints; rootKey: string; productNames?: Record<string, string> };
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

function union(items: unknown[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const it of items) if (isObj(it)) for (const [k, v] of Object.entries(it)) {
    if (!(k in out)) out[k] = isObj(v) ? union([v]) : typeof v === "string" ? "" : Array.isArray(v) && v.every((x) => typeof x === "string") ? [] : v;
  }
  return out;
}

export function StructuredFields({ value, defaults, hints, rootKey, productNames = {} }: Props) {
  const pathOf = (name: string) => name.replace(/^f\.?/, "").replace(/\.\d+/g, "");
  const label = (k: string, name = "") => hints.labels[pathOf(name)] ?? hints.labels[k] ?? k;
  const help = (k: string) => hints.help?.[k];
  const fid = (name: string) => name.replace(/[^a-z0-9]/gi, "-");

  function Help({ k }: { k: string }) {
    const t = help(k);
    return t ? <span className="mt-1 block text-[12px] text-muted">{t}</span> : null;
  }

  function field(v: unknown, def: unknown, key: string, name: string, isNew: boolean): ReactNode {
    if (hints.readonly?.includes(key)) {
      if (key === "kind" && typeof v === "string") return <p key={name} className="text-[12.5px] text-muted">{label(key, name)}: {KIND_LABEL[v] ?? v}</p>;
      return null;
    }
    const id = fid(name);
    if (hints.nullableNumbers?.includes(key)) {
      return (
        <div key={name}>
          <label htmlFor={id} className="admin-label">{label(key, name)}</label>
          <input id={id} name={name} inputMode="numeric" defaultValue={v === null || v === undefined ? "" : String(v)} className="admin-input w-40" />
          <Help k={key} />
        </div>
      );
    }
    if (typeof v === "boolean") {
      return (
        <label key={name} className="flex items-start gap-2.5 text-[14px]">
          <input type="checkbox" name={name} defaultChecked={v} className="check" />
          <span>{label(key, name)}{help(key) && <span className="block text-[12px] text-muted">{help(key)}</span>}</span>
        </label>
      );
    }
    if (typeof v === "number") {
      return (
        <div key={name}>
          <label htmlFor={id} className="admin-label">{label(key, name)}</label>
          <input id={id} name={name} inputMode="numeric" required defaultValue={String(v)} className="admin-input w-40" />
          <Help k={key} />
        </div>
      );
    }
    if (typeof v === "string") {
      const opts = hints.enums?.[key];
      if (opts) {
        return (
          <div key={name}>
            <label htmlFor={id} className="admin-label">{label(key, name)}</label>
            <select id={id} name={name} defaultValue={v} className="admin-input">
              {opts.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
            </select>
            <Help k={key} />
          </div>
        );
      }
      const isImage = /^image/.test(key) && !/Alt$/.test(key);
      const long = hints.textareas?.includes(key) || v.length > 110;
      return (
        <div key={name} className={long ? "sm:col-span-2" : undefined}>
          <label htmlFor={id} className="admin-label">{label(key, name)}</label>
          {long
            ? <textarea id={id} name={name} rows={3} defaultValue={v} className="admin-input" />
            : <input id={id} name={name} defaultValue={v} list={isImage ? "media-lib" : undefined} placeholder={key === "href" ? "/ruta" : undefined} className="admin-input" />}
          {isImage && v && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v} alt="" className="mt-2 h-20 w-auto border border-line object-cover" />
          )}
          <Help k={key} />
        </div>
      );
    }
    if (Array.isArray(v)) {
      const defArr = Array.isArray(def) && def.length ? def : v;
      const stringList = hints.productLists?.includes(key) || (v.every((x) => typeof x === "string") && defArr.every((x) => typeof x === "string"));
      if (stringList) {
        const isProducts = hints.productLists?.includes(key);
        return (
          <div key={name} className="sm:col-span-2">
            <label htmlFor={id} className="admin-label">{label(key, name)}</label>
            <textarea id={id} name={name} rows={Math.min(8, Math.max(3, v.length + 1))} defaultValue={(v as string[]).join("\n")} className="admin-input font-mono text-[13px]" />
            <Help k={key} />
            {isProducts && v.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-soft">
                {(v as string[]).map((p) => <li key={p}>{productNames[p] ? `${p}: ${productNames[p]}` : <span className="text-error">{p}: no encontrado</span>}</li>)}
              </ul>
            )}
          </div>
        );
      }
      const fixed = hints.fixedArrays?.includes(key);
      const tpl = union(defArr);
      const itemName = hints.itemNames?.[key] ?? hints.itemNames?.[""] ?? "elemento";
      return (
        <fieldset key={name} className="sm:col-span-2">
          <legend className="admin-label">{label(key, name)}</legend>
          <input type="hidden" name={`${name}.__n`} value={v.length} />
          <div className="grid gap-3">
            {v.map((item, i) => {
              const title = isObj(item) ? String(item.label ?? item.title ?? item.name ?? item.bank ?? item.text ?? "") : "";
              return (
                <div key={i} className="border border-line bg-ivory p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-[13px] font-semibold">{i + 1}. {title.length > 60 ? title.slice(0, 60) + "…" : title}</p>
                    {!fixed && <label className="flex items-center gap-2 text-[12.5px] text-error"><input type="checkbox" name={`${name}.${i}.__del`} className="check" />Quitar</label>}
                  </div>
                  {object(item, fixed ? item : tpl, `${name}.${i}`, false)}
                </div>
              );
            })}
            {!fixed && (
              <details className="border border-dashed border-line-strong p-4">
                <summary className="cursor-pointer text-[13px] font-medium">Agregar {itemName}</summary>
                <label className="mt-3 flex items-center gap-2 text-[13px]"><input type="checkbox" name={`${name}.${v.length}.__add`} className="check" />Agregar este {itemName} al guardar</label>
                <div className="mt-3">{object(tpl, tpl, `${name}.${v.length}`, true)}</div>
              </details>
            )}
          </div>
        </fieldset>
      );
    }
    if (isObj(v)) {
      return (
        <fieldset key={name} className="sm:col-span-2 border-t border-line pt-4">
          <legend className="label-caps pr-2 text-muted">{label(key, name)}</legend>
          <div className="mt-2">{object(v, def, name, isNew)}</div>
        </fieldset>
      );
    }
    return null;
  }

  function object(v: unknown, def: unknown, name: string, isNew: boolean): ReactNode {
    if (!isObj(v)) return null;
    const keys = Object.keys(v);
    const extra = isObj(def) ? Object.keys(def).filter((k) => !(k in v) && hints.optional?.includes(k)) : [];
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {keys.map((k) => field(v[k], isObj(def) ? def[k] : undefined, k, `${name}.${k}`, isNew))}
        {extra.map((k) => field((def as Record<string, unknown>)[k], (def as Record<string, unknown>)[k], k, `${name}.${k}`, isNew))}
      </div>
    );
  }

  return <div className="grid gap-4 sm:grid-cols-2">{isObj(value) ? <div className="sm:col-span-2">{object(value, defaults, "f", false)}</div> : field(value, defaults, rootKey, "f", false)}</div>;
}

export function MediaDatalist({ items }: { items: string[] }) {
  return <datalist id="media-lib">{items.map((m) => <option key={m} value={m} />)}</datalist>;
}
