import type { MetadataRoute } from "next";

/**
 * Durante el prototipo privado (SITE_INDEXABLE distinto de "true") se bloquea
 * todo el rastreo. Además, cada respuesta lleva X-Robots-Tag: noindex.
 */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  if (process.env.SITE_INDEXABLE !== "true") return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/checkout", "/bolsa", "/cuenta", "/pedidos", "/pago", "/solicitudes", "/buscar", "/favoritos", "/prototipo"] }],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
