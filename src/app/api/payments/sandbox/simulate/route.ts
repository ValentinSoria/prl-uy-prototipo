import { z } from "zod";
import { randomUUID } from "node:crypto";
import { q1 } from "@/lib/server/db/client";
import { sandboxLinkToken, sandboxProvider, signSandboxBody } from "@/lib/server/integrations/payments/providers";
import { applyPaymentUpdate } from "@/lib/server/services/orders";
import { error, guard, json } from "@/lib/server/security/request";
import { safeEqual, humanCode } from "@/lib/server/security/crypto";

const schema = z.object({
  paymentId: z.string().uuid(),
  t: z.string().min(10).max(100),
  outcome: z.enum(["approved", "rejected", "pending", "cancelled"]),
  reason: z.string().max(120).optional(),
});

/**
 * SOLO SANDBOX. Simula la decisión de la pasarela y emite el webhook firmado,
 * que se procesa por el mismo camino que un webhook real (verificación de firma
 * + aplicación idempotente). Deshabilitado si DEMO_MODE=false.
 */
export async function POST(req: Request) {
  if (process.env.DEMO_MODE === "false") return error(404, "No disponible.");
  const g = await guard(req, { name: "sandbox", limit: 30 });
  if (g.res) return g.res;
  const parsed = schema.safeParse(g.body);
  if (!parsed.success) return error(400, "Solicitud inválida.");
  const { paymentId, t, outcome, reason } = parsed.data;
  if (!safeEqual(t, sandboxLinkToken(paymentId))) return error(403, "Enlace de pago inválido.");
  const pay = await q1<{ method: string; status: string; order_id: string }>("select method, status, order_id from payments where id = $1 and provider = 'sandbox'", [paymentId]);
  if (!pay) return error(404, "Pago inexistente.");
  const isCash = ["abitab", "redpagos"].includes(pay.method);
  const body = JSON.stringify({
    id: `evt_${randomUUID()}`, paymentId, status: outcome,
    reason: outcome === "rejected" ? reason ?? "Fondos insuficientes (simulado)" : undefined,
    voucherCode: outcome === "pending" && isCash ? `${pay.method === "abitab" ? "AB" : "RP"}-${humanCode(8)}` : undefined,
    providerRef: `SBX-${paymentId.slice(0, 8).toUpperCase()}`,
  });
  const fakeReq = new Request("http://sandbox.local/webhook", { method: "POST", headers: { "x-sandbox-signature": signSandboxBody(body) } });
  const update = await sandboxProvider.parseWebhook(fakeReq, body);
  if (!update) return error(400, "Evento ignorado.");
  const result = await applyPaymentUpdate(update);
  const order = await q1<{ access_token: string; status: string; payment_status: string }>("select access_token, status, payment_status from orders where id = $1", [pay.order_id]);
  return json({ ok: true, result: result.result, note: result.note, redirectUrl: `/pedidos/${order!.access_token}?retorno=1` });
}
