import "server-only";
import { q, q1 } from "../db/client";
import type { Department, Product, ProductColor, ProductImage, ProductSummary } from "@/lib/commerce/types";
import { normalizeText } from "@/lib/utils";
import { FAMILY_LABELS } from "@/data/catalog";

// ── Tipos internos ───────────────────────────────────────────
interface RawColor { code: string; name: string; hex: string; hex2: string | null; pattern: string; family: string; images: ProductImage[] }
interface RawVariant { size: string; sizeSort: number; color: string; available: number; pickup: number }
export interface CatalogRow {
  id: string; slug: string; name: string; fit: string | null; price: number; compare_at_price: number | null;
  is_new: boolean; featured: boolean; is_icon: boolean; department: Department; category_id: string; category_name: string;
  category_slug: string; collection_ids: string[]; material: string | null; search_text: string; sort_order: number; created_at: string;
  colors: RawColor[]; variants: RawVariant[];
}

const CATALOG_SQL = `
select p.id, p.slug, p.name, p.fit, p.price, p.compare_at_price, p.is_new, p.featured, p.is_icon, p.department, p.category_id,
  cat.name as category_name, cat.slug as category_slug, p.collection_ids, p.material, p.search_text, p.sort_order, p.created_at,
  coalesce((select json_agg(json_build_object('code', c.code, 'name', c.name, 'hex', c.hex, 'hex2', c.hex2, 'pattern', c.pattern, 'family', c.family, 'images', c.images) order by c.sort)
    from product_colors c where c.product_id = p.id), '[]'::json) as colors,
  coalesce((select json_agg(json_build_object('size', v.size, 'sizeSort', v.size_sort, 'color', pc.code, 'available', coalesce(a.avail, 0), 'pickup', coalesce(a.pick, 0)))
    from variants v join product_colors pc on pc.id = v.color_id
    left join lateral (
      select sum(greatest(i.on_hand - i.reserved, 0)) filter (where l.ship_from or l.pickup_enabled) as avail,
             sum(greatest(i.on_hand - i.reserved, 0)) filter (where l.pickup_enabled) as pick
      from inventory i join locations l on l.id = i.location_id and l.active where i.variant_id = v.id
    ) a on true
    where v.product_id = p.id and v.active), '[]'::json) as variants
from products p join categories cat on cat.id = p.category_id
where p.status = 'active'`;

export async function loadCatalogRows(scope: { department?: Department; ids?: string[] } = {}): Promise<CatalogRow[]> {
  const params: unknown[] = [];
  let where = "";
  if (scope.department) { params.push(scope.department); where += ` and p.department = $${params.length}`; }
  if (scope.ids) { params.push(scope.ids); where += ` and p.id = any($${params.length})`; }
  const rows = await q<CatalogRow>(`${CATALOG_SQL}${where} order by p.sort_order`, params);
  return rows.map((r) => ({ ...r, variants: r.variants.map((v) => ({ ...v, available: Number(v.available), pickup: Number(v.pickup) })) }));
}

export function toSummary(r: CatalogRow, preferFamilies?: string[]): ProductSummary {
  let colors = r.colors;
  if (preferFamilies?.length) {
    colors = [...colors].sort((a, b) => Number(preferFamilies.includes(b.family)) - Number(preferFamilies.includes(a.family)));
  }
  return {
    id: r.id, slug: r.slug, name: r.name, fit: r.fit, price: r.price, compareAtPrice: r.compare_at_price, isNew: r.is_new,
    department: r.department, categoryName: r.category_name,
    available: r.variants.some((v) => v.available > 0),
    colors: colors.map((c) => {
      const front = c.images.find((i) => i.kind === "front") ?? c.images[0];
      const alt = c.images.find((i) => i.kind === "back" || i.kind === "lifestyle");
      return { code: c.code, name: c.name, hex: c.hex, hex2: c.hex2, pattern: c.pattern, image: front?.url ?? "", hoverImage: alt?.url ?? null, alt: front?.alt ?? r.name };
    }),
  };
}

// ── Listado con filtros (facetas calculadas sobre el alcance) ─
export interface CatalogQuery {
  department?: Department;
  categorySlug?: string;
  collection?: string;
  q?: string;
  onlyNew?: boolean;
  onlyIcons?: boolean;
  filters: { category: string[]; size: string[]; color: string[]; collection: string[]; fit: string[]; material: string[]; availability: string[]; priceMin?: number; priceMax?: number };
  sort: "relevancia" | "novedades" | "precio-asc" | "precio-desc" | "destacados";
  page: number;
  pageSize?: number;
}

export interface Facet { key: string; label: string; options: { value: string; label: string; count: number; hex?: string }[] }
export interface CatalogResult { items: ProductSummary[]; total: number; shown: number; facets: Facet[]; priceRange: [number, number] }

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "2", "4", "6", "8", "10", "12", "30", "31", "32", "33", "34", "36", "38", "Único"];
export const FAMILY_HEX: Record<string, string> = { azul: "#1c2b47", blanco: "#f7f5f0", beige: "#d6c3a0", verde: "#25453a", rojo: "#a3302e", rosa: "#ecbcc2", gris: "#a8a7a3", marron: "#6a4126", negro: "#202022", amarillo: "#e8cd6e" };

function matchesSearch(r: CatalogRow, terms: string[]) {
  return terms.every((t) => r.search_text.includes(t) || (t.length > 3 && r.search_text.includes(t.replace(/(es|s)$/, ""))));
}

export async function queryCatalog(cq: CatalogQuery): Promise<CatalogResult> {
  let rows = await loadCatalogRows({ department: cq.department });
  // Alcance base (no son filtros "facetados")
  if (cq.categorySlug) rows = rows.filter((r) => r.category_slug === cq.categorySlug);
  if (cq.collection) rows = rows.filter((r) => r.collection_ids.includes(cq.collection!));
  if (cq.onlyNew) rows = rows.filter((r) => r.is_new);
  if (cq.onlyIcons) rows = rows.filter((r) => r.is_icon || r.collection_ids.includes("polo-classics"));
  const terms = cq.q ? normalizeText(cq.q).split(" ").filter((t) => t.length > 1) : [];
  if (terms.length) rows = rows.filter((r) => matchesSearch(r, terms));

  const f = cq.filters;
  const pass = {
    category: (r: CatalogRow) => !f.category.length || f.category.includes(r.category_slug),
    size: (r: CatalogRow) => !f.size.length || r.variants.some((v) => f.size.includes(v.size) && v.available > 0),
    color: (r: CatalogRow) => !f.color.length || r.colors.some((c) => f.color.includes(c.family)),
    collection: (r: CatalogRow) => !f.collection.length || r.collection_ids.some((c) => f.collection.includes(c)),
    fit: (r: CatalogRow) => !f.fit.length || (r.fit != null && f.fit.includes(r.fit)),
    material: (r: CatalogRow) => !f.material.length || (r.material != null && f.material.includes(r.material)),
    availability: (r: CatalogRow) =>
      !f.availability.length ||
      ((!f.availability.includes("stock") || r.variants.some((v) => v.available > 0)) &&
        (!f.availability.includes("retiro") || r.variants.some((v) => v.pickup > 0))),
    price: (r: CatalogRow) => (f.priceMin == null || r.price >= f.priceMin) && (f.priceMax == null || r.price <= f.priceMax),
  };
  const keys = Object.keys(pass) as (keyof typeof pass)[];
  const passAll = (r: CatalogRow, except?: keyof typeof pass) => keys.every((k) => k === except || pass[k](r));
  const filtered = rows.filter((r) => passAll(r));

  // Facetas: cada una se cuenta con todos los filtros salvo el propio
  const count = <T extends string>(except: keyof typeof pass, values: (r: CatalogRow) => T[]) => {
    const m = new Map<T, number>();
    for (const r of rows) if (passAll(r, except)) for (const v of new Set(values(r))) m.set(v, (m.get(v) ?? 0) + 1);
    return m;
  };
  const collections = await getCollections();
  const facets: Facet[] = [];
  const cat = count("category", (r) => [r.category_slug]);
  const catNames = new Map(rows.map((r) => [r.category_slug, r.category_name]));
  if (!cq.categorySlug && cat.size > 1) facets.push({ key: "category", label: "Categoría", options: [...cat].map(([v, n]) => ({ value: v, label: catNames.get(v) ?? v, count: n })) });
  const sizes = count("size", (r) => r.variants.filter((v) => v.available > 0).map((v) => v.size));
  facets.push({ key: "size", label: "Talle", options: [...sizes].sort((a, b) => SIZE_ORDER.indexOf(a[0]) - SIZE_ORDER.indexOf(b[0])).map(([v, n]) => ({ value: v, label: v, count: n })) });
  const colors = count("color", (r) => r.colors.map((c) => c.family));
  facets.push({ key: "color", label: "Color", options: [...colors].sort((a, b) => b[1] - a[1]).map(([v, n]) => ({ value: v, label: FAMILY_LABELS[v] ?? v, count: n, hex: FAMILY_HEX[v] })) });
  const col = count("collection", (r) => r.collection_ids);
  if (!cq.collection) facets.push({ key: "collection", label: "Colección", options: [...col].map(([v, n]) => ({ value: v, label: collections.find((c) => c.id === v)?.name ?? v, count: n })) });
  const fits = count("fit", (r) => (r.fit ? [r.fit] : []));
  if (fits.size) facets.push({ key: "fit", label: "Corte", options: [...fits].sort().map(([v, n]) => ({ value: v, label: v, count: n })) });
  const mats = count("material", (r) => (r.material ? [r.material] : []));
  facets.push({ key: "material", label: "Material", options: [...mats].sort().map(([v, n]) => ({ value: v, label: v, count: n })) });
  const stockN = rows.filter((r) => passAll(r, "availability") && r.variants.some((v) => v.available > 0)).length;
  const pickN = rows.filter((r) => passAll(r, "availability") && r.variants.some((v) => v.pickup > 0)).length;
  facets.push({ key: "availability", label: "Disponibilidad", options: [{ value: "stock", label: "Con stock online", count: stockN }, { value: "retiro", label: "Disponible para retiro en tienda", count: pickN }] });

  const sorted = [...filtered];
  const byFeatured = (a: CatalogRow, b: CatalogRow) => Number(b.featured) - Number(a.featured) || a.sort_order - b.sort_order;
  switch (cq.sort) {
    case "novedades": sorted.sort((a, b) => Number(b.is_new) - Number(a.is_new) || +new Date(b.created_at) - +new Date(a.created_at)); break;
    case "precio-asc": sorted.sort((a, b) => a.price - b.price || a.sort_order - b.sort_order); break;
    case "precio-desc": sorted.sort((a, b) => b.price - a.price || a.sort_order - b.sort_order); break;
    case "destacados": sorted.sort((a, b) => Number(b.is_icon) - Number(a.is_icon) || byFeatured(a, b)); break;
    default:
      if (terms.length) {
        const score = (r: CatalogRow) => terms.reduce((s, t) => s + (normalizeText(r.name).includes(t) ? 3 : 0) + (normalizeText(r.category_name).includes(t) ? 2 : 0), 0);
        sorted.sort((a, b) => score(b) - score(a) || byFeatured(a, b));
      } else sorted.sort(byFeatured);
  }
  // Productos agotados al final, sin ocultarlos
  sorted.sort((a, b) => Number(b.variants.some((v) => v.available > 0)) - Number(a.variants.some((v) => v.available > 0)));

  const pageSize = cq.pageSize ?? 24;
  const shown = Math.min(sorted.length, cq.page * pageSize);
  const prices = rows.map((r) => r.price);
  return {
    items: sorted.slice(0, shown).map((r) => toSummary(r, f.color)),
    total: sorted.length,
    shown,
    facets: facets.filter((fc) => fc.options.length > 0),
    priceRange: prices.length ? [Math.min(...prices), Math.max(...prices)] : [0, 0],
  };
}

// ── Producto ─────────────────────────────────────────────────
interface ProductRow {
  id: string; slug: string; name: string; fit: string | null; description: string; department: Department; category_id: string;
  category_name: string; category_slug: string; collection_ids: string[]; garment: string; material: string | null; composition: string | null;
  care: string[]; details: string[]; fit_notes: string | null; price: number; compare_at_price: number | null; is_new: boolean; featured: boolean;
  is_icon: boolean; status: Product["status"]; size_chart: string | null; related_ids: string[]; complete_look_ids: string[]; is_demo: boolean;
}

export async function getProduct(where: { slug?: string; id?: string }, includeInactive = false): Promise<Product | null> {
  const row = await q1<ProductRow>(
    `select p.*, c.name as category_name, c.slug as category_slug from products p join categories c on c.id = p.category_id
     where ${where.slug ? "p.slug = $1" : "p.id = $1"} ${includeInactive ? "" : "and p.status = 'active'"}`,
    [where.slug ?? where.id],
  );
  if (!row) return null;
  const colors = await q<{ id: string; code: string; name: string; hex: string; hex2: string | null; pattern: string; family: string; images: ProductImage[] }>(
    "select id, code, name, hex, hex2, pattern, family, images from product_colors where product_id = $1 order by sort", [row.id]);
  const variants = await q<{ id: string; sku: string; color_id: string; size: string; size_sort: number; price_override: number | null; active: boolean; avail: number; pick: number }>(
    `select v.id, v.sku, v.color_id, v.size, v.size_sort, v.price_override, v.active,
       coalesce(sum(greatest(i.on_hand - i.reserved,0)) filter (where l.ship_from or l.pickup_enabled), 0)::int as avail,
       coalesce(sum(greatest(i.on_hand - i.reserved,0)) filter (where l.pickup_enabled), 0)::int as pick
     from variants v left join inventory i on i.variant_id = v.id left join locations l on l.id = i.location_id and l.active
     where v.product_id = $1 group by v.id order by v.size_sort`, [row.id]);
  return {
    id: row.id, slug: row.slug, name: row.name, fit: row.fit, description: row.description, department: row.department,
    categoryId: row.category_id, categoryName: row.category_name, categorySlug: row.category_slug, collectionIds: row.collection_ids,
    garment: row.garment, material: row.material, composition: row.composition, care: row.care, details: row.details, fitNotes: row.fit_notes,
    price: row.price, compareAtPrice: row.compare_at_price, isNew: row.is_new, featured: row.featured, isIcon: row.is_icon, status: row.status,
    sizeChart: row.size_chart, relatedIds: row.related_ids, completeLookIds: row.complete_look_ids, isDemo: row.is_demo,
    colors: colors.map((c): ProductColor => ({ id: c.id, code: c.code, name: c.name, hex: c.hex, hex2: c.hex2, pattern: c.pattern, family: c.family, images: c.images })),
    variants: variants.map((v) => ({ id: v.id, sku: v.sku, colorId: v.color_id, size: v.size, sizeSort: v.size_sort, price: v.price_override ?? row.price, available: v.avail, pickupAvailable: v.pick, active: v.active })),
  };
}

export async function getSummariesByIds(ids: string[]): Promise<ProductSummary[]> {
  if (!ids.length) return [];
  const rows = await loadCatalogRows({ ids });
  const map = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => map.get(id)).filter((r): r is CatalogRow => !!r).map((r) => toSummary(r));
}

export async function getSummariesBySlugs(slugs: string[]) {
  if (!slugs.length) return [];
  const idRows = await q<{ id: string; slug: string }>("select id, slug from products where slug = any($1) and status='active'", [slugs]);
  const bySlug = new Map(idRows.map((r) => [r.slug, r.id]));
  return getSummariesByIds(slugs.map((s) => bySlug.get(s)).filter((x): x is string => !!x));
}

// ── Categorías y colecciones ─────────────────────────────────
export interface CategoryRow { id: string; department: Department; slug: string; name: string; description: string | null; sort: number; count: number }
export async function getCategories(department?: Department) {
  return q<CategoryRow>(
    `select c.*, (select count(*)::int from products p where p.category_id = c.id and p.status='active') as count
     from categories c ${department ? "where c.department = $1" : ""} order by c.department, c.sort`, department ? [department] : []);
}
export interface CollectionRow { id: string; slug: string; name: string; eyebrow: string | null; description: string | null; image: string | null; sort: number; featured: boolean; count?: number }
export async function getCollections() {
  return q<CollectionRow>(`select c.*, (select count(*)::int from products p where c.id = any(p.collection_ids) and p.status='active') as count from collections c order by sort`);
}
export async function getCollection(slug: string) {
  return q1<CollectionRow>("select * from collections where slug = $1", [slug]);
}

// ── Búsqueda predictiva ─────────────────────────────────────
export async function suggest(query: string) {
  const terms = normalizeText(query).split(" ").filter((t) => t.length > 0);
  if (!terms.length) return { products: [], categories: [], colors: [] };
  const rows = await loadCatalogRows();
  const matched = rows.filter((r) => matchesSearch(r, terms));
  const score = (r: CatalogRow) => (normalizeText(r.name).startsWith(terms[0]) ? 4 : 0) + (normalizeText(r.name).includes(terms[0]) ? 2 : 0) + Number(r.featured);
  matched.sort((a, b) => score(b) - score(a));
  const cats = await getCategories();
  const last = terms[terms.length - 1];
  const categories = cats.filter((c) => normalizeText(c.name).includes(last) || normalizeText(c.slug).includes(last)).slice(0, 4)
    .map((c) => ({ label: `${c.name} · ${c.department === "hombre" ? "Hombre" : c.department === "mujer" ? "Mujer" : "Accesorios"}`, href: `/${c.department}/${c.slug}` }));
  const colors = Object.entries(FAMILY_LABELS).filter(([k, v]) => normalizeText(v).startsWith(last) || k.startsWith(last)).slice(0, 3)
    .map(([k, v]) => ({ label: `${v}`, href: `/buscar?q=${encodeURIComponent(terms.filter((t) => t !== last).join(" ") || "")}&color=${k}`.replace("q=&", "") }));
  return {
    total: matched.length,
    products: matched.slice(0, 6).map((r) => toSummary(r)),
    categories,
    colors,
  };
}

export async function allProductSlugs() {
  return q<{ slug: string; updated_at: string }>("select slug, updated_at from products where status = 'active'");
}
