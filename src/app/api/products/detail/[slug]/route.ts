import { getProduct } from "@/lib/server/repositories/catalog";
import { clientIp, error, json, rateLimit } from "@/lib/server/security/request";

/**
 * Datos mínimos de un producto para la compra rápida (vista rápida, Shop the Look, Completá el look).
 * Solo lectura. El stock se informa acotado (hasta 10) porque la interfaz solo distingue
 * agotado, pocas unidades y disponible; el servidor revalida todo al cotizar y al comprar.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/products/detail/[slug]">) {
  if (!rateLimit("pdetail", clientIp(req), 120, 60_000).ok) return error(429, "Demasiadas solicitudes.");
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return error(400, "Producto inválido.");
  const p = await getProduct({ slug });
  if (!p) return error(404, "Producto no encontrado.");
  return json({
    ok: true,
    product: {
      id: p.id, slug: p.slug, name: p.name, fit: p.fit, price: p.price, compareAtPrice: p.compareAtPrice, isNew: p.isNew, isDemo: p.isDemo,
      colors: p.colors.map((c) => ({ id: c.id, code: c.code, name: c.name, hex: c.hex, hex2: c.hex2, images: c.images.slice(0, 2) })),
      variants: p.variants.filter((v) => v.active).sort((a, b) => a.sizeSort - b.sizeSort).map((v) => ({
        id: v.id, colorId: v.colorId, size: v.size, price: v.price, available: Math.max(0, Math.min(10, v.available)), pickup: v.pickupAvailable > 0,
      })),
    },
  });
}
