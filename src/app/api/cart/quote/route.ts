import { z } from "zod";
import { quoteCart } from "@/lib/server/services/cart";
import { guard, json, error } from "@/lib/server/security/request";

const schema = z.object({
  lines: z.array(z.object({ variantId: z.string().max(80), qty: z.number().int().min(1).max(10) })).max(30),
  promoCode: z.string().trim().max(40).nullable().optional(),
  delivery: z.union([
    z.object({ type: z.literal("shipping"), department: z.string().max(40), city: z.string().max(60), method: z.enum(["standard", "express"]).optional() }),
    z.object({ type: z.literal("pickup"), locationId: z.string().max(40).optional() }),
    z.null(),
  ]).optional(),
});

/** Cotización del carrito con precios, stock, promociones y envío vigentes (fuente de verdad: servidor). */
export async function POST(req: Request) {
  const g = await guard(req, { name: "quote", limit: 120 });
  if (g.res) return g.res;
  const parsed = schema.safeParse(g.body);
  if (!parsed.success) return error(400, "Solicitud inválida.");
  const quote = await quoteCart(parsed.data.lines, { promoCode: parsed.data.promoCode ?? null, delivery: parsed.data.delivery ?? null });
  return json({ ok: true, quote });
}
