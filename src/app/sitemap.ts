import type { MetadataRoute } from "next";
import { allProductSlugs, getCategories, getCollections } from "@/lib/server/repositories/catalog";
import { listPages } from "@/lib/server/repositories/settings";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const [products, categories, collections, pages] = await Promise.all([allProductSlugs(), getCategories(), getCollections(), listPages()]);
  const url = (path: string, lastModified?: string | Date, priority = 0.5): MetadataRoute.Sitemap[number] =>
    ({ url: `${site}${path}`, ...(lastModified ? { lastModified: new Date(lastModified) } : {}), priority });
  return [
    url("/", undefined, 1),
    ...["/hombre", "/mujer", "/accesorios", "/novedades", "/polo-classics", "/colecciones"].map((p) => url(p, undefined, 0.8)),
    ...categories.filter((c) => (c.count ?? 0) > 0).map((c) => url(`/${c.department}/${c.slug}`, undefined, 0.7)),
    ...collections.filter((c) => (c.count ?? 0) > 0).map((c) => url(`/colecciones/${c.slug}`, undefined, 0.7)),
    ...products.map((p) => url(`/producto/${p.slug}`, p.updated_at, 0.6)),
    ...["/nuestra-tienda", "/historia", "/guia-de-talles", "/atencion-al-cliente", "/contacto", "/arrepentimiento"].map((p) => url(p, undefined, 0.4)),
    ...pages.map((p) => url(`/${p.slug}`, p.updated_at, 0.3)),
  ];
}
