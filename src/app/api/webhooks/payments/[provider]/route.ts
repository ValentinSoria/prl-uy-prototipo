import { PROVIDERS } from "@/lib/server/integrations/payments/providers";
import { applyPaymentUpdate } from "@/lib/server/services/orders";
import { clientIp, rateLimit } from "@/lib/server/security/request";

/**
 * Webhooks de pasarelas. Sin verificación de origen (los envía el proveedor),
 * pero con firma obligatoria y procesamiento idempotente.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/webhooks/payments/[provider]">) {
  const { provider } = await ctx.params;
  const p = PROVIDERS[provider];
  if (!p || !p.isConfigured()) return new Response("not found", { status: 404 });
  if (!rateLimit("webhook", clientIp(req), 300, 60_000).ok) return new Response("rate", { status: 429 });
  const raw = await req.text();
  if (raw.length > 64_000) return new Response("too large", { status: 413 });
  let update;
  try {
    update = await p.parseWebhook(req, raw);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    return new Response(msg === "invalid-signature" ? "invalid signature" : "bad request", { status: msg === "invalid-signature" ? 401 : 400 });
  }
  if (!update) return Response.json({ ok: true, ignored: true });
  try {
    const r = await applyPaymentUpdate(update);
    return Response.json({ ok: true, result: r.result });
  } catch (e) {
    console.error("[webhook]", e);
    // 500 => el proveedor reintenta; la idempotencia evita doble procesamiento.
    return new Response("error", { status: 500 });
  }
}
