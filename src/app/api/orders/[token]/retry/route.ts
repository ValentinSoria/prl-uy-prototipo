import { z } from "zod";
import { retryPayment } from "@/lib/server/services/orders";
import { error, guard, json } from "@/lib/server/security/request";

const schema = z.object({ methodId: z.string().min(1).max(30), installments: z.number().int().min(1).max(12) });

export async function POST(req: Request, ctx: RouteContext<"/api/orders/[token]/retry">) {
  const g = await guard(req, { name: "retry", limit: 10 });
  if (g.res) return g.res;
  const parsed = schema.safeParse(g.body);
  if (!parsed.success) return error(400, "Elegí un medio de pago.");
  const { token } = await ctx.params;
  const r = await retryPayment(token, parsed.data.methodId, parsed.data.installments);
  if (!r.ok) return error(r.status, r.error);
  return json({ ok: true, redirectUrl: r.redirectUrl });
}
