import { z } from "zod";
import { lookupOrder } from "@/lib/server/services/orders";
import { error, guard, json } from "@/lib/server/security/request";

const schema = z.object({ number: z.string().trim().min(3).max(20), email: z.string().trim().max(120), next: z.enum(["pedido", "solicitudes"]).optional() });

/** Seguimiento de invitados: número de pedido + correo. Mismo error si no coincide (no revela existencia). */
export async function POST(req: Request) {
  const g = await guard(req, { name: "lookup", limit: 8, windowMs: 10 * 60_000 });
  if (g.res) return g.res;
  const parsed = schema.safeParse(g.body);
  if (!parsed.success) return error(400, "Completá el número de pedido y el correo.");
  const found = await lookupOrder(parsed.data.number, parsed.data.email);
  if (!found) return error(404, "No encontramos un pedido con esos datos. Revisá el número (por ejemplo PRL-100123) y el correo usado en la compra.");
  return json({ ok: true, redirectUrl: parsed.data.next === "solicitudes" ? `/solicitudes?t=${found.access_token}` : `/pedidos/${found.access_token}` });
}
