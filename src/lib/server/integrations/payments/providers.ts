import "server-only";
import { createHmac } from "node:crypto";
import type { PaymentStatus } from "@/lib/commerce/types";
import { hmac, safeEqual, webhookSecret } from "../../security/crypto";
import type { CheckoutRequest, PaymentProvider, PaymentUpdate } from "./types";

// ─────────────────────────────────────────────────────────────
// SANDBOX — Nivel B: funcional en modo demostración. No mueve dinero.
// Simula el recorrido completo: redirect a una "pasarela" de prueba,
// webhook firmado con HMAC, idempotencia y estados.
// ─────────────────────────────────────────────────────────────
export function sandboxLinkToken(paymentId: string) {
  return hmac(webhookSecret(), `sbx-link:${paymentId}`);
}
export function signSandboxBody(rawBody: string) {
  return hmac(webhookSecret(), rawBody);
}

export const sandboxProvider: PaymentProvider = {
  id: "sandbox",
  label: "Pasarela de pruebas (sandbox)",
  readiness: "sandbox",
  isConfigured: () => process.env.DEMO_MODE !== "false",
  async createCheckout(req: CheckoutRequest) {
    return { redirectUrl: `/pago/sandbox/${req.paymentId}?t=${sandboxLinkToken(req.paymentId)}`, providerRef: `SBX-${req.paymentId.slice(0, 8).toUpperCase()}` };
  },
  async parseWebhook(req: Request, rawBody: string) {
    const sig = req.headers.get("x-sandbox-signature") ?? "";
    if (!sig || !safeEqual(sig, signSandboxBody(rawBody))) throw new Error("invalid-signature");
    const b = JSON.parse(rawBody) as { id: string; paymentId: string; status: PaymentStatus; reason?: string; voucherCode?: string; providerRef?: string };
    if (!b.id || !b.paymentId || !["pending", "approved", "rejected", "cancelled", "refunded"].includes(b.status)) throw new Error("invalid-payload");
    return { provider: "sandbox", eventId: b.id, paymentId: b.paymentId, status: b.status, reason: b.reason, voucherCode: b.voucherCode, providerRef: b.providerRef } satisfies PaymentUpdate;
  },
};

// ─────────────────────────────────────────────────────────────
// MERCADO PAGO (Checkout Pro) — Nivel C: pendiente de credenciales.
// Implementado según la documentación pública de la API REST; NO fue
// probado contra la API real. Requiere cuenta Mercado Pago Uruguay,
// MERCADOPAGO_ACCESS_TOKEN y MERCADOPAGO_WEBHOOK_SECRET.
// ─────────────────────────────────────────────────────────────
const MP_API = "https://api.mercadopago.com";
const MP_STATUS: Record<string, PaymentStatus> = {
  approved: "approved", authorized: "pending", in_process: "pending", in_mediation: "pending", pending: "pending",
  rejected: "rejected", cancelled: "cancelled", refunded: "refunded", charged_back: "refunded",
};

export const mercadoPagoProvider: PaymentProvider = {
  id: "mercadopago",
  label: "Mercado Pago",
  readiness: "pending-credentials",
  isConfigured: () => !!process.env.MERCADOPAGO_ACCESS_TOKEN && !!process.env.MERCADOPAGO_WEBHOOK_SECRET,
  async createCheckout(req) {
    const res = await fetch(`${MP_API}/checkout/preferences`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": req.paymentId },
      body: JSON.stringify({
        items: req.items.map((i) => ({ title: i.title, quantity: i.quantity, unit_price: i.unitPrice, currency_id: req.currency })),
        payer: { email: req.payer.email, name: req.payer.firstName, surname: req.payer.lastName },
        external_reference: req.paymentId,
        back_urls: { success: req.returnUrl, failure: req.returnUrl, pending: req.returnUrl },
        auto_return: "approved",
        notification_url: req.notificationUrl,
        payment_methods: { installments: Math.max(1, req.installments) },
        statement_descriptor: "POLO RALPH LAUREN",
      }),
    });
    if (!res.ok) throw new Error(`Mercado Pago respondió ${res.status}`);
    const data = (await res.json()) as { id: string; init_point: string };
    return { redirectUrl: data.init_point, providerRef: data.id };
  },
  async parseWebhook(req, rawBody) {
    const url = new URL(req.url);
    const body = rawBody ? (JSON.parse(rawBody) as { type?: string; data?: { id?: string } }) : {};
    const dataId = url.searchParams.get("data.id") ?? body.data?.id;
    if ((url.searchParams.get("type") ?? body.type) !== "payment" || !dataId) return null;
    // Validación de firma x-signature: "ts=...,v1=..." sobre "id:{data.id};request-id:{x-request-id};ts:{ts};"
    const sigHeader = req.headers.get("x-signature") ?? "";
    const parts = Object.fromEntries(sigHeader.split(",").map((p) => p.trim().split("=") as [string, string]));
    const manifest = `id:${dataId};request-id:${req.headers.get("x-request-id") ?? ""};ts:${parts.ts};`;
    const expected = createHmac("sha256", process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "").update(manifest).digest("hex");
    if (!parts.v1 || !safeEqual(parts.v1, expected)) throw new Error("invalid-signature");
    // El estado se consulta a la API (no se confía en el cuerpo del webhook)
    const res = await fetch(`${MP_API}/v1/payments/${encodeURIComponent(dataId)}`, { headers: { Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}` } });
    if (!res.ok) throw new Error(`Mercado Pago respondió ${res.status}`);
    const p = (await res.json()) as { id: number; status: string; status_detail?: string; external_reference: string };
    return { provider: "mercadopago", eventId: `${p.id}:${p.status}`, paymentId: p.external_reference, status: MP_STATUS[p.status] ?? "pending", providerRef: String(p.id), reason: p.status_detail };
  },
};

export const PROVIDERS: Record<string, PaymentProvider> = { sandbox: sandboxProvider, mercadopago: mercadoPagoProvider };

/** Resuelve el proveedor real a usar para un medio de pago según configuración y credenciales. */
export function providerFor(configured: string): PaymentProvider {
  const p = PROVIDERS[configured];
  if (p && p.isConfigured()) return p;
  if (sandboxProvider.isConfigured()) return sandboxProvider;
  throw new Error("No hay una pasarela de pagos configurada para este medio.");
}

/** Estado de cada proveedor para mostrar en el panel y en /prototipo (sin exponer credenciales). */
export function providerReadiness() {
  return Object.values(PROVIDERS).map((p) => ({
    id: p.id,
    label: p.label,
    configured: p.isConfigured(),
    status: p.id === "sandbox"
      ? (p.isConfigured() ? "Activo en modo de prueba (nivel B)" : "Deshabilitado")
      : p.isConfigured() ? "Credenciales cargadas · integración sin validar en producción (nivel C)" : "Adaptador preparado · faltan credenciales (nivel C)",
  }));
}
