import { suggest, FAMILY_HEX } from "@/lib/server/repositories/catalog";
import { error, json, rateLimit, clientIp } from "@/lib/server/security/request";

export async function GET(req: Request) {
  const rl = rateLimit("suggest", clientIp(req), 90, 60_000);
  if (!rl.ok) return error(429, "Demasiadas búsquedas.");
  const query = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80);
  const s = await suggest(query);
  return json({
    products: s.products.map((p) => ({ slug: p.slug, name: p.name, price: p.price, image: p.colors[0]?.image ?? "", color: p.colors[0]?.name ?? "" })),
    categories: s.categories,
    colors: s.colors.map((c) => ({ ...c, hex: FAMILY_HEX[new URL(c.href, "http://x").searchParams.get("color") ?? ""] ?? "#ccc" })),
  });
}
