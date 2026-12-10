"use server";

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { q, q1, tx } from "@/lib/server/db/client";
import { actorOf, adminFor, bool, done, int, str } from "@/lib/server/admin";
import { audit, listLocations } from "@/lib/server/repositories/settings";
import { buildSearchText, imagesFor, makeSku } from "@/lib/server/db/seed";
import { GARMENTS, PATTERNS } from "@/lib/media/flats";
import { SIZE_CHARTS } from "@/data/size-charts";
import { slugify } from "@/lib/utils";
import { uploadsDir } from "@/lib/server/uploads";

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Color hexadecimal inválido (ej.: #1c2b47).");
const FAMILIES = ["azul", "blanco", "beige", "verde", "rojo", "rosa", "gris", "marron", "negro", "amarillo"];

async function refreshSearch(productId: string) {
  const p = await q1<{ name: string; fit: string | null; material: string | null; department: string; garment: string; category: string; collection_ids: string[] }>(
    "select p.name, p.fit, p.material, p.department, p.garment, c.name as category, p.collection_ids from products p join categories c on c.id = p.category_id where p.id = $1", [productId]);
  if (!p) return;
  const colors = (await q<{ name: string }>("select name from product_colors where product_id = $1", [productId])).map((c) => c.name);
  const cols = (await q<{ name: string }>("select name from collections where id = any($1)", [p.collection_ids])).map((c) => c.name);
  await q("update products set search_text = $2, updated_at = now() where id = $1", [productId, buildSearchText({ ...p, categoryName: p.category, colors, collections: cols })]);
}

function touch(productId?: string) {
  revalidatePath("/", "layout");
  if (productId) revalidatePath(`/admin/productos/${productId}`);
}

// ── Crear ─────────────────────────────────────────────────────
const createSchema = z.object({
  name: z.string().trim().min(3, "Ingresá el nombre.").max(80),
  categoryId: z.string().min(1, "Elegí una categoría."),
  garment: z.enum(GARMENTS, { error: "Elegí el tipo de prenda." }),
  price: z.number().int().min(1, "Ingresá el precio.").max(1_000_000),
});

export async function createProductAction(fd: FormData) {
  const admin = await adminFor("products");
  const parsed = createSchema.safeParse({ name: str(fd, "name"), categoryId: str(fd, "categoryId"), garment: str(fd, "garment"), price: int(fd, "price") });
  if (!parsed.success) done("/admin/productos/nuevo", { error: parsed.error.issues[0].message });
  const d = parsed.data;
  const cat = await q1<{ department: string }>("select department from categories where id = $1", [d.categoryId]);
  if (!cat) done("/admin/productos/nuevo", { error: "Categoría inexistente." });
  let slug = slugify(d.name);
  if (await q1("select 1 from products where slug = $1", [slug])) slug = `${slug}-${randomUUID().slice(0, 4)}`;
  const id = `p-${randomUUID().slice(0, 8)}`;
  const chart = cat.department === "accesorios" ? "one-size" : cat.department === "mujer" ? "women-tops" : "men-tops";
  await q(`insert into products (id, slug, name, description, department, category_id, garment, price, status, size_chart, is_demo)
     values ($1,$2,$3,'',$4,$5,$6,$7,'draft',$8,false)`, [id, slug, d.name, cat.department, d.categoryId, d.garment, d.price, chart]);
  await refreshSearch(id);
  await audit(actorOf(admin), "product_create", "product", id, { name: d.name });
  done(`/admin/productos/${id}`, { ok: "Producto creado como borrador. Agregá colores y talles, y publicalo cuando esté listo." });
}

// ── Datos generales ──────────────────────────────────────────
const productSchema = z.object({
  name: z.string().trim().min(3, "El nombre es obligatorio.").max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "La URL solo admite minúsculas, números y guiones.").max(90),
  status: z.enum(["active", "draft", "archived"]),
  categoryId: z.string().min(1),
  garment: z.enum(GARMENTS),
  fit: z.string().trim().max(40),
  description: z.string().trim().max(1200),
  material: z.string().trim().max(80),
  composition: z.string().trim().max(160),
  care: z.array(z.string().max(160)),
  details: z.array(z.string().max(160)),
  fitNotes: z.string().trim().max(300),
  price: z.number().int().min(1, "El precio debe ser mayor a 0.").max(1_000_000),
  compareAt: z.number().int().nullable(),
  isNew: z.boolean(), featured: z.boolean(), isIcon: z.boolean(),
  sizeChart: z.string().refine((s) => s in SIZE_CHARTS, "Guía de talles inválida."),
  collections: z.array(z.string()),
  sortOrder: z.number().int().min(0).max(9999),
});

export async function saveProductAction(fd: FormData) {
  const admin = await adminFor("products");
  const id = str(fd, "id");
  const back = `/admin/productos/${id}`;
  const compare = str(fd, "compareAt");
  const parsed = productSchema.safeParse({
    name: str(fd, "name"), slug: str(fd, "slug"), status: str(fd, "status"), categoryId: str(fd, "categoryId"), garment: str(fd, "garment"),
    fit: str(fd, "fit"), description: str(fd, "description"), material: str(fd, "material"), composition: str(fd, "composition"),
    care: lines(str(fd, "care")), details: lines(str(fd, "details")), fitNotes: str(fd, "fitNotes"),
    price: int(fd, "price"), compareAt: compare ? int(fd, "compareAt") : null,
    isNew: bool(fd, "isNew"), featured: bool(fd, "featured"), isIcon: bool(fd, "isIcon"), sizeChart: str(fd, "sizeChart"),
    collections: fd.getAll("collections").map(String), sortOrder: int(fd, "sortOrder"),
  });
  if (!parsed.success) done(back, { error: parsed.error.issues[0].message });
  const d = parsed.data;
  if (d.compareAt !== null && d.compareAt <= d.price) done(back, { error: "El precio anterior debe ser mayor al precio actual (o dejalo vacío)." });
  if (d.status === "active") {
    const ready = await q1<{ colors: number; variants: number }>("select (select count(*)::int from product_colors where product_id = $1) as colors, (select count(*)::int from variants where product_id = $1 and active) as variants", [id]);
    if (!ready?.colors || !ready.variants) done(back, { error: "Para publicar, el producto necesita al menos un color y un talle activos." });
    if (!d.description) done(back, { error: "Para publicar, agregá la descripción." });
  }
  const dup = await q1("select 1 from products where slug = $1 and id <> $2", [d.slug, id]);
  if (dup) done(back, { error: "Ya existe otro producto con esa URL." });
  const cat = await q1<{ department: string }>("select department from categories where id = $1", [d.categoryId]);
  if (!cat) done(back, { error: "Categoría inexistente." });
  const validCollections = (await q<{ id: string }>("select id from collections where id = any($1)", [d.collections])).map((c) => c.id);
  const prev = await q1<{ price: number; status: string; garment: string; name: string; fit: string | null }>("select price, status, garment, name, fit from products where id = $1", [id]);
  if (!prev) done("/admin/productos", { error: "Producto inexistente." });
  await q(`update products set name=$2, slug=$3, status=$4, category_id=$5, department=$6, garment=$7, fit=nullif($8,''), description=$9, material=nullif($10,''),
     composition=nullif($11,''), care=$12, details=$13, fit_notes=nullif($14,''), price=$15, compare_at_price=$16, is_new=$17, featured=$18, is_icon=$19,
     size_chart=$20, collection_ids=$21, sort_order=$22, updated_at=now() where id = $1`,
    [id, d.name, d.slug, d.status, d.categoryId, cat.department, d.garment, d.fit, d.description, d.material, d.composition, d.care, d.details, d.fitNotes,
      d.price, d.compareAt, d.isNew, d.featured, d.isIcon, d.sizeChart, validCollections, d.sortOrder]);
  // Si cambió el tipo de prenda o el nombre, se regeneran las ilustraciones (las fotos subidas se conservan).
  if (prev.garment !== d.garment || prev.name !== d.name || (prev.fit ?? "") !== d.fit) await regenerateFlats(id);
  await refreshSearch(id);
  await audit(actorOf(admin), "product_update", "product", id, { price: prev.price !== d.price ? { from: prev.price, to: d.price } : undefined, status: prev.status !== d.status ? { from: prev.status, to: d.status } : undefined });
  touch(id);
  done(back, { ok: d.status === "active" ? "Cambios guardados y publicados." : "Cambios guardados." });
}

async function regenerateFlats(productId: string) {
  const p = await q1<{ garment: string; name: string; fit: string | null }>("select garment, name, fit from products where id = $1", [productId]);
  if (!p) return;
  const colors = await q<{ id: string; name: string; hex: string; hex2: string | null; pattern: string; images: { url: string; kind: string; alt: string }[] }>("select id, name, hex, hex2, pattern, images from product_colors where product_id = $1", [productId]);
  for (const c of colors) {
    const photos = c.images.filter((i) => i.url.startsWith("/media/uploads/"));
    await q("update product_colors set images = $2 where id = $1", [c.id, JSON.stringify([...photos, ...imagesFor(p, c.name, c.hex, c.hex2, c.pattern)])]);
  }
}

export async function archiveProductAction(fd: FormData) {
  const admin = await adminFor("products");
  const id = str(fd, "id");
  const used = await q1("select 1 from order_items where product_id = $1 limit 1", [id]);
  if (str(fd, "mode") === "delete") {
    if (used) done(`/admin/productos/${id}`, { error: "No se puede eliminar: el producto tiene pedidos. Archivalo para ocultarlo de la tienda." });
    await q("delete from products where id = $1 and status <> 'active'", [id]);
    await audit(actorOf(admin), "product_delete", "product", id);
    touch();
    done("/admin/productos", { ok: "Producto eliminado." });
  }
  await q("update products set status = 'archived', updated_at = now() where id = $1", [id]);
  await audit(actorOf(admin), "product_archive", "product", id);
  touch(id);
  done(`/admin/productos/${id}`, { ok: "Producto archivado: ya no se muestra en la tienda. Los pedidos existentes no cambian." });
}

// ── Colores ───────────────────────────────────────────────────
const colorSchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre del color.").max(40),
  hex, hex2: hex.or(z.literal("")),
  pattern: z.enum(PATTERNS),
  family: z.string().refine((f) => FAMILIES.includes(f), "Elegí la familia de color (se usa en los filtros)."),
});

export async function saveColorAction(fd: FormData) {
  const admin = await adminFor("products");
  const productId = str(fd, "productId");
  const colorId = str(fd, "colorId");
  const back = `/admin/productos/${productId}#colores`;
  const parsed = colorSchema.safeParse({ name: str(fd, "name"), hex: str(fd, "hex"), hex2: str(fd, "hex2"), pattern: str(fd, "pattern") || "solid", family: str(fd, "family") });
  if (!parsed.success) done(back, { error: parsed.error.issues[0].message });
  const c = parsed.data;
  const p = await q1<{ garment: string; name: string; fit: string | null }>("select garment, name, fit from products where id = $1", [productId]);
  if (!p) done("/admin/productos", { error: "Producto inexistente." });
  const flats = imagesFor(p, c.name, c.hex, c.hex2 || null, c.pattern);
  if (colorId) {
    const cur = await q1<{ images: { url: string; kind: string; alt: string }[] }>("select images from product_colors where id = $1 and product_id = $2", [colorId, productId]);
    if (!cur) done(back, { error: "Color inexistente." });
    const photos = cur.images.filter((i) => i.url.startsWith("/media/uploads/"));
    await q("update product_colors set name=$3, hex=$4, hex2=nullif($5,''), pattern=$6, family=$7, images=$8 where id = $1 and product_id = $2",
      [colorId, productId, c.name, c.hex, c.hex2, c.pattern, c.family, JSON.stringify([...photos, ...flats])]);
  } else {
    const code = slugify(c.name).slice(0, 20) || "color";
    if (await q1("select 1 from product_colors where product_id = $1 and code = $2", [productId, code])) done(back, { error: "Ese color ya existe en el producto." });
    const sizes = (await q<{ size: string; size_sort: number }>("select distinct size, size_sort from variants where product_id = $1 order by size_sort", [productId]));
    const locations = await listLocations();
    await tx(async (t) => {
      const [{ n }] = await t.query<{ n: number }>("select count(*)::int as n from product_colors where product_id = $1", [productId]);
      const newId = `${productId}--${code}`;
      await t.query("insert into product_colors (id, product_id, code, name, hex, hex2, pattern, family, images, sort) values ($1,$2,$3,$4,$5,nullif($6,''),$7,$8,$9,$10)",
        [newId, productId, code, c.name, c.hex, c.hex2, c.pattern, c.family, JSON.stringify(flats), n]);
      for (const s of sizes) {
        const sku = makeSku(productId, code, s.size);
        await t.query("insert into variants (id, sku, product_id, color_id, size, size_sort) values ($1,$1,$2,$3,$4,$5)", [sku, productId, newId, s.size, s.size_sort]);
        for (const l of locations) await t.query("insert into inventory (variant_id, location_id, on_hand) values ($1,$2,0)", [sku, l.id]);
      }
    });
  }
  await refreshSearch(productId);
  await audit(actorOf(admin), colorId ? "color_update" : "color_create", "product", productId, { color: c.name });
  touch(productId);
  done(back, { ok: colorId ? "Color actualizado." : "Color agregado. Cargá el stock desde Inventario." });
}

export async function deleteColorAction(fd: FormData) {
  const admin = await adminFor("products");
  const productId = str(fd, "productId");
  const colorId = str(fd, "colorId");
  const back = `/admin/productos/${productId}#colores`;
  const used = await q1("select 1 from order_items i join variants v on v.id = i.variant_id where v.color_id = $1 limit 1", [colorId]);
  if (used) {
    await q("update variants set active = false where color_id = $1", [colorId]);
    await audit(actorOf(admin), "color_deactivate", "product", productId, { colorId });
    touch(productId);
    done(back, { ok: "El color tiene pedidos: se desactivaron sus talles en lugar de eliminarlo." });
  }
  const stock = await q1<{ n: number }>("select coalesce(sum(i.on_hand),0)::int as n from inventory i join variants v on v.id = i.variant_id where v.color_id = $1", [colorId]);
  if ((stock?.n ?? 0) > 0) done(back, { error: `El color tiene ${stock!.n} unidad(es) en stock. Llevá el stock a 0 o desactivá sus talles.` });
  await q("delete from product_colors where id = $1 and product_id = $2", [colorId, productId]);
  await refreshSearch(productId);
  await audit(actorOf(admin), "color_delete", "product", productId, { colorId });
  touch(productId);
  done(back, { ok: "Color eliminado." });
}

// ── Fotos ─────────────────────────────────────────────────────
const MAX_BYTES = 5 * 1024 * 1024;
function sniff(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "webp";
  return null;
}

export async function uploadPhotoAction(fd: FormData) {
  const admin = await adminFor("products");
  const productId = str(fd, "productId");
  const colorId = str(fd, "colorId");
  const back = `/admin/productos/${productId}#colores`;
  const file = fd.get("photo");
  const alt = str(fd, "alt").slice(0, 160);
  if (!(file instanceof File) || file.size === 0) done(back, { error: "Elegí una imagen." });
  if (file.size > MAX_BYTES) done(back, { error: "La imagen supera 5 MB." });
  if (!alt) done(back, { error: "Escribí una descripción de la foto (texto alternativo): es obligatoria por accesibilidad." });
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = sniff(buf);
  if (!ext) done(back, { error: "Formato no admitido. Usá JPG, PNG o WebP." });
  const color = await q1<{ images: unknown[] }>("select images from product_colors where id = $1 and product_id = $2", [colorId, productId]);
  if (!color) done(back, { error: "Color inexistente." });
  if (bool(fd, "licensed") === false) done(back, { error: "Confirmá que la imagen es propia o tiene licencia de uso." });
  const name = `${randomUUID()}.${ext}`;
  await fs.mkdir(uploadsDir(), { recursive: true });
  await fs.writeFile(path.join(uploadsDir(), name), buf);
  const img = { url: `/media/uploads/${name}`, kind: "lifestyle", alt };
  const position = str(fd, "position") === "first" ? "first" : "last";
  await q(`update product_colors set images = ${position === "first" ? "jsonb_build_array($2::jsonb) || images" : "images || jsonb_build_array($2::jsonb)"} where id = $1`, [colorId, JSON.stringify(img)]);
  await audit(actorOf(admin), "photo_upload", "product", productId, { colorId, file: name, bytes: file.size });
  touch(productId);
  done(back, { ok: "Foto agregada." });
}

export async function photoOrderAction(fd: FormData) {
  const admin = await adminFor("products");
  const productId = str(fd, "productId");
  const colorId = str(fd, "colorId");
  const url = str(fd, "url");
  const back = `/admin/productos/${productId}#colores`;
  const color = await q1<{ images: { url: string; kind: string; alt: string }[] }>("select images from product_colors where id = $1 and product_id = $2", [colorId, productId]);
  if (!color) done(back, { error: "Color inexistente." });
  const target = color.images.find((i) => i.url === url);
  if (!target) done(back, { error: "Imagen inexistente." });
  let next = color.images;
  if (str(fd, "op") === "remove") {
    if (!url.startsWith("/media/uploads/")) done(back, { error: "Las ilustraciones generadas no se eliminan; se reemplazan al cambiar el color." });
    next = color.images.filter((i) => i.url !== url);
    await fs.unlink(path.join(uploadsDir(), path.basename(url))).catch(() => undefined);
  } else {
    next = [target, ...color.images.filter((i) => i.url !== url)];
  }
  await q("update product_colors set images = $2 where id = $1", [colorId, JSON.stringify(next)]);
  await audit(actorOf(admin), `photo_${str(fd, "op") === "remove" ? "remove" : "main"}`, "product", productId, { colorId, url });
  touch(productId);
  done(back, { ok: str(fd, "op") === "remove" ? "Foto eliminada." : "Foto principal actualizada." });
}

// ── Talles y variantes ───────────────────────────────────────
export async function addSizeAction(fd: FormData) {
  const admin = await adminFor("products");
  const productId = str(fd, "productId");
  const size = str(fd, "size").toUpperCase().slice(0, 8);
  const back = `/admin/productos/${productId}#talles`;
  if (!/^[A-Z0-9ÚÉ]{1,8}$/i.test(size)) done(back, { error: "Talle inválido." });
  if (await q1("select 1 from variants where product_id = $1 and upper(size) = $2", [productId, size])) done(back, { error: "Ese talle ya existe." });
  const colors = await q<{ id: string; code: string }>("select id, code from product_colors where product_id = $1", [productId]);
  if (!colors.length) done(back, { error: "Primero agregá un color." });
  const locations = await listLocations();
  const [{ s }] = await q<{ s: number }>("select coalesce(max(size_sort),-1)::int + 1 as s from variants where product_id = $1", [productId]);
  await tx(async (t) => {
    for (const c of colors) {
      const sku = makeSku(productId, c.code, size);
      await t.query("insert into variants (id, sku, product_id, color_id, size, size_sort) values ($1,$1,$2,$3,$4,$5)", [sku, productId, c.id, size, s]);
      for (const l of locations) await t.query("insert into inventory (variant_id, location_id, on_hand) values ($1,$2,0)", [sku, l.id]);
    }
  });
  await audit(actorOf(admin), "size_add", "product", productId, { size });
  touch(productId);
  done(back, { ok: `Talle ${size} agregado en ${colors.length} color(es). Cargá el stock desde Inventario.` });
}

export async function saveVariantAction(fd: FormData) {
  const admin = await adminFor("products");
  const productId = str(fd, "productId");
  const variantId = str(fd, "variantId");
  const back = `/admin/productos/${productId}#talles`;
  const override = str(fd, "priceOverride");
  const price = override ? int(fd, "priceOverride", -1) : null;
  if (price !== null && (price < 1 || price > 1_000_000)) done(back, { error: "Precio inválido." });
  const r = await q("update variants set price_override = $3, active = $4 where id = $1 and product_id = $2 returning id", [variantId, productId, price, bool(fd, "active")]);
  if (!r.length) done(back, { error: "Variante inexistente." });
  await audit(actorOf(admin), "variant_update", "variant", variantId, { price, active: bool(fd, "active") });
  touch(productId);
  done(back, { ok: "Variante actualizada." });
}
