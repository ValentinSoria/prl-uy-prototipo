import "server-only";
import type { Queryable } from "../db/client";
import { q } from "../db/client";
import { formatPrice } from "@/lib/utils";
import { siteUrl } from "@/lib/site";

/**
 * Correos transaccionales.
 * Sin proveedor configurado (EMAIL_PROVIDER=outbox) los correos se guardan en
 * la bandeja de salida visible en /admin/correos. Para producción, implementar
 * el adaptador del proveedor elegido en `deliver()` (Resend, Postmark, SES…).
 */
export type Template =
  | "order_confirmed" | "payment_pending" | "payment_rejected" | "ready_for_pickup" | "shipped" | "delivered" | "picked_up"
  | "order_cancelled" | "refunded" | "return_requested" | "withdrawal_received" | "password_reset" | "restock_available"
  | "contact_received" | "newsletter_welcome" | "account_created" | "admin_user_created";

const site = () => siteUrl();

export async function sendEmail(to: string, subject: string, template: Template, lines: string[], meta: Record<string, unknown> = {}, t?: Queryable) {
  const body = [...lines, "", "—", "Polo Ralph Lauren · Boulevard Punta Carretas", "Este es un correo de un prototipo comercial. No responder."].join("\n");
  const provider = process.env.EMAIL_PROVIDER ?? "outbox";
  const exec = t ? t.query.bind(t) : q;
  await exec("insert into email_outbox (to_email, subject, template, body_text, meta, provider) values ($1,$2,$3,$4,$5,$6)", [to, subject, template, body, JSON.stringify(meta), provider]);
  await deliver(provider);
}

async function deliver(provider: string) {
  if (provider === "outbox") return; // solo bandeja de salida
  // Punto de integración: enviar con el proveedor y marcar sent_at.
}

export interface OrderMailInfo {
  number: string; email: string; first_name: string; total: number; access_token: string; fulfillment: "shipping" | "pickup";
  pickup_code?: string | null; tracking_number?: string | null; carrier?: string | null; estimated_ready?: string | null;
}

export const orderLink = (o: { access_token: string }) => `${site()}/pedidos/${o.access_token}`;

export async function notifyOrder(template: Template, o: OrderMailInfo, extra: Record<string, string> = {}, t?: Queryable) {
  const link = orderLink(o);
  const hi = `Hola, ${o.first_name}:`;
  const map: Partial<Record<Template, [string, string[]]>> = {
    order_confirmed: [`Confirmamos tu pedido ${o.number}`, [hi, "", `Recibimos el pago de tu pedido ${o.number} por ${formatPrice(o.total)}.`,
      o.fulfillment === "pickup" ? `Te avisamos cuando esté listo para retirar en Boulevard Punta Carretas. ${o.estimated_ready ?? ""}` : "Te avisamos cuando salga hacia tu domicilio.",
      "", `Seguimiento: ${link}`]],
    payment_pending: [`Tu pedido ${o.number} espera el pago`, [hi, "", `Tu pedido ${o.number} quedó reservado a la espera del pago por ${formatPrice(o.total)}.`,
      extra.voucher ? `Código de pago: ${extra.voucher} (${extra.method ?? ""}). Vence: ${extra.expires ?? ""}.` : "", "", `Detalle: ${link}`]],
    payment_rejected: [`No pudimos procesar el pago del pedido ${o.number}`, [hi, "", "El medio de pago rechazó la operación. Tus productos siguen reservados por un tiempo limitado.",
      `Podés reintentar con otro medio desde: ${link}`]],
    ready_for_pickup: [`Tu pedido ${o.number} está listo para retirar`, [hi, "", "Tu pedido te espera en Polo Ralph Lauren, Boulevard Punta Carretas Shopping (José Ellauri 350, Local B-1).",
      `Código de retiro: ${o.pickup_code ?? "-"}`, "Presentá este código y tu cédula de identidad.", "", `Detalle: ${link}`]],
    shipped: [`Tu pedido ${o.number} está en camino`, [hi, "", `Tu pedido salió con ${o.carrier ?? "el operador logístico"}.`, o.tracking_number ? `Número de seguimiento: ${o.tracking_number}` : "", "", `Detalle: ${link}`]],
    delivered: [`Entregamos tu pedido ${o.number}`, [hi, "", "Tu pedido fue entregado. Si necesitás un cambio, podés iniciarlo desde el detalle del pedido.", link]],
    picked_up: [`Retiraste tu pedido ${o.number}`, [hi, "", "Gracias por tu visita. Si necesitás un cambio, podés hacerlo en la tienda o desde el detalle del pedido.", link]],
    order_cancelled: [`Pedido ${o.number} cancelado`, [hi, "", `Tu pedido ${o.number} fue cancelado. ${extra.reason ?? ""}`, "Si se había aprobado un pago, gestionamos su devolución con el medio de pago.", link]],
    refunded: [`Reembolso del pedido ${o.number}`, [hi, "", `Registramos el reembolso de ${formatPrice(o.total)}. El plazo de acreditación depende del medio de pago.`, link]],
  };
  const entry = map[template];
  if (!entry) return;
  await sendEmail(o.email, entry[0], template, entry[1].filter((x) => x !== undefined), { order: o.number }, t);
}
