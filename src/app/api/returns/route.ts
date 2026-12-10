import { createReturnRequest, returnSchema } from "@/lib/server/services/orders";
import { error, guard, json, zodFieldErrors } from "@/lib/server/security/request";

/** Solicitudes de cambio, devolución y arrepentimiento (botón de arrepentimiento). */
export async function POST(req: Request) {
  const g = await guard(req, { name: "returns", limit: 6, windowMs: 10 * 60_000 });
  if (g.res) return g.res;
  const parsed = returnSchema.safeParse(g.body);
  if (!parsed.success) return error(422, "Revisá los datos.", { fields: zodFieldErrors(parsed.error) });
  const r = await createReturnRequest(parsed.data);
  if (!r.ok) return error(r.status, r.error);
  return json({ ok: true, number: r.number });
}
