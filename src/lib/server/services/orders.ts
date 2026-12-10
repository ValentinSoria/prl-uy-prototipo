import "server-only";
import { z } from "zod";
import { q, q1, tx, type Queryable } from "../db/client";
import { getPickupLocations, getSettings } from "../repositories/settings";
import { humanCode, randomToken } from "../security/crypto";
import { providerFor } from "../integrations/payments/providers";
import type { PaymentUpdate } from "../integrations/payments/types";
import { allocate, commit, commitWithoutReservation, OutOfStockError, release, reserve, restock } from "./inventory";
import { quoteCart, type DeliveryInput } from "./cart";
import { notifyOrder, sendEmail, type OrderMailInfo } from "./notifications";
import { canTransitionOrder, canTransitionPayment, ORDER_STATUS_LABEL } from "@/lib/commerce/rules";
import { isValidCI, isValidEmail, isValidPostalCode, isValidRUT, isValidUYPhone } from "@/lib/commerce/validation";
import type { OrderStatus, PaymentStatus } from "@/lib/commerce/types";
import { DEPARTMENTS_UY, formatDateTime } from "@/lib/utils";

const site = () => process.env.SITE_URL ?? "http://localhost:3000";

// ── Validación de entrada (servidor) ─────────────────────────
const name = (label: string) => z.string().trim().min(1, `Ingresá ${label}.`).max(60, "Es demasiado largo.");
const email = z.string().trim().toLowerCase().max(120).refine(isValidEmail, "Ingresá un correo válido.");
const phone = z.string().trim().refine(isValidUYPhone, "Ingresá un teléfono uruguayo válido (ej.: 099 123 456).");
/** Documento: si es numérico se valida como cédula uruguaya; si no, se acepta como pasaporte/documento extranjero. */
const document = z.string().trim().max(20).refine((v) => (/^[\d.\-\s]+$/.test(v) ? isValidCI(v) : /^[A-Za-z0-9]{5,20}$/.test(v)), "Revisá el número de documento.");

const address = z.object({
  firstName: name("el nombre"),
  lastName: name("el apellido"),
  phone,
  department: z.string().refine((d) => (DEPARTMENTS_UY as readonly string[]).includes(d), "Elegí un departamento."),
  city: z.string().trim().min(2, "Ingresá la localidad o barrio.").max(60),
  street: z.string().trim().min(2, "Ingresá la calle.").max(80),
  number: z.string().trim().min(1, "Ingresá el número de puerta.").max(10),
  apartment: z.string().trim().max(20).optional().default(""),
  postalCode: z.string().trim().max(5).optional().default("").refine((v) => !v || isValidPostalCode(v), "El código postal tiene 5 dígitos."),
  notes: z.string().trim().max(200).optional().default(""),
});

export const checkoutSchema = z.object({
  idempotencyKey: z.string().min(16).max(80),
  lines: z.array(z.object({ variantId: z.string().min(1).max(80), qty: z.number().int().min(1).max(10) })).min(1, "Tu bolsa está vacía.").max(30),
  contact: z.object({ email, firstName: name("tu nombre"), lastName: name("tu apellido"), phone, document: z.union([z.literal(""), document]).optional().default("") }),
  delivery: z.discriminatedUnion("type", [
    z.object({ type: z.literal("shipping"), method: z.enum(["standard", "express"]), address }),
    z.object({
      type: z.literal("pickup"),
      locationId: z.string().min(1).max(40),
      person: z.discriminatedUnion("who", [
        z.object({ who: z.literal("self") }),
        z.object({ who: z.literal("other"), firstName: name("el nombre"), lastName: name("el apellido"), document }),
      ]),
    }),
  ]),
  billing: z.discriminatedUnion("type", [
    z.object({ type: z.literal("final") }),
    z.object({
      type: z.literal("rut"),
      rut: z.string().trim().refine(isValidRUT, "El RUT no es válido (12 dígitos)."),
      businessName: z.string().trim().min(2, "Ingresá la razón social.").max(120),
      address: z.string().trim().min(4, "Ingresá el domicilio fiscal.").max(160),
    }),
  ]),
  payment: z.object({ methodId: z.string().min(1).max(30), installments: z.number().int().min(1).max(12) }),
  promoCode: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(300).optional().default(""),
  marketingOptIn: z.boolean().optional().default(false),
  acceptTerms: z.literal(true, { error: "Necesitamos que aceptes los términos y condiciones." }),
  expectedTotal: z.number().int().min(0),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type CreateOrderResult =
  | { ok: true; orderNumber: string; accessToken: string; redirectUrl: string; replay?: boolean }
  | { ok: false; status: number; error: string; code: string; quote?: unknown; fields?: Record<string, string> };

// ── Pedido ───────────────────────────────────────────────────
export interface OrderRow {
  id: string; number: string; access_token: string; customer_id: string | null; email: string; phone: string | null; first_name: string; last_name: string;
  document: string | null; status: OrderStatus; payment_status: PaymentStatus; fulfillment: "shipping" | "pickup"; shipping_method: string | null;
  shipping_zone: string | null; shipping_address: Record<string, string> | null; pickup_location_id: string | null; pickup_code: string | null;
  pickup_person: Record<string, string> | null; billing: Record<string, string>; subtotal: number; discount: number; shipping_cost: number; total: number;
  promo_code: string | null; payment_method: string | null; installments: number; carrier: string | null; tracking_number: string | null;
  estimated_ready: string | null; marketing_opt_in: boolean; customer_notes: string | null; is_demo: boolean; reservation_expires_at: string | null;
  created_at: string; updated_at: string; paid_at: string | null; completed_at: string | null; cancelled_at: string | null;
}
export interface OrderItemRow { id: number; product_id: string; variant_id: string; sku: string; name: string; color_name: string; size: string; qty: number; unit_price: number; line_total: number; location_id: string; image: string | null }
export interface PaymentRow { id: string; order_id: string; provider: string; method: string; status: PaymentStatus; amount: number; installments: number; provider_ref: string | null; failure_reason: string | null; voucher_code: string | null; created_at: string; updated_at: string }
export interface OrderEventRow { id: number; type: string; message: string; actor: string | null; visible_to_customer: boolean; created_at: string }

const mailInfo = (o: OrderRow): OrderMailInfo => ({
  number: o.number, email: o.email, first_name: o.first_name, total: o.total, access_token: o.access_token, fulfillment: o.fulfillment,
  pickup_code: o.pickup_code, tracking_number: o.tracking_number, carrier: o.carrier, estimated_ready: o.estimated_ready,
});

async function event(t: Queryable, orderId: string, type: string, message: string, actor = "sistema", visible = true) {
  await t.query("insert into order_events (order_id, type, message, actor, visible_to_customer) values ($1,$2,$3,$4,$5)", [orderId, type, message, actor, visible]);
}

function isUniqueViolation(e: unknown) {
  return typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "23505";
}

// ── Crear pedido ─────────────────────────────────────────────
export async function createOrder(input: CheckoutInput, ctx: { customerId: string | null }): Promise<CreateOrderResult> {
  await expireReservations();

  // Idempotencia: el mismo intento de compra (doble clic, reintento de red) devuelve el mismo pedido.
  const existing = await q1<OrderRow>("select * from orders where idempotency_key = $1", [input.idempotencyKey]);
  if (existing) return { ok: true, orderNumber: existing.number, accessToken: existing.access_token, redirectUrl: `/pedidos/${existing.access_token}`, replay: true };

  const settings = await getSettings();
  const method = settings.payments.methods.find((m) => m.id === input.payment.methodId && m.enabled);
  if (!method) return { ok: false, status: 400, code: "payment_method", error: "El medio de pago elegido no está disponible." };
  const maxInst = method.installments?.max ?? 1;
  if (input.payment.installments > maxInst) return { ok: false, status: 400, code: "installments", error: `Este medio admite hasta ${maxInst} cuota(s).` };

  // Entrega
  let delivery: DeliveryInput;
  let pickupLocation: Awaited<ReturnType<typeof getPickupLocations>>[number] | undefined;
  if (input.delivery.type === "pickup") {
    if (!settings.pickup.enabled) return { ok: false, status: 400, code: "pickup", error: "El retiro en tienda no está disponible en este momento." };
    pickupLocation = (await getPickupLocations()).find((l) => l.id === (input.delivery as { locationId: string }).locationId);
    if (!pickupLocation) return { ok: false, status: 400, code: "pickup", error: "Elegí una tienda de retiro válida." };
    if (settings.pickup.requireDocument && input.delivery.person.who === "self" && !input.contact.document)
      return { ok: false, status: 400, code: "document", error: "Para retirar necesitamos el documento de quien retira.", fields: { "contact.document": "Ingresá tu documento." } };
    delivery = { type: "pickup", locationId: pickupLocation.id };
  } else {
    delivery = { type: "shipping", department: input.delivery.address.department, city: input.delivery.address.city, method: input.delivery.method };
  }

  // Revalidación de precios, stock, promoción y envío con datos vigentes
  const quote = await quoteCart(input.lines, { promoCode: input.promoCode || null, delivery });
  const changed = quote.issues.length > 0 || quote.lines.length !== input.lines.length || quote.lines.some((l) => l.issue);
  if (changed) return { ok: false, status: 409, code: "cart_changed", error: "Algunos productos cambiaron de disponibilidad. Revisá tu bolsa antes de continuar.", quote };
  if (input.promoCode && quote.promoError) return { ok: false, status: 409, code: "promo", error: quote.promoError, quote };
  if (input.delivery.type === "shipping") {
    const opt = quote.shippingOptions.find((o) => o.id === (input.delivery as { method: string }).method);
    if (!opt) return { ok: false, status: 400, code: "shipping", error: "El método de envío elegido no está disponible para esa zona.", quote };
  }
  if (quote.shippingCost === null) return { ok: false, status: 400, code: "shipping", error: "No pudimos calcular el costo de entrega.", quote };
  if (quote.total !== input.expectedTotal) return { ok: false, status: 409, code: "total_changed", error: "El total se actualizó. Revisá el resumen antes de pagar.", quote };

  const isCash = method.kind === "cash";
  const holdMinutes = isCash ? settings.checkout.cashPaymentHoldHours * 60 : settings.checkout.reservationMinutes;
  const provider = method.provider === "manual" ? null : providerFor(method.provider);

  let created: { order: OrderRow; paymentId: string | null };
  try {
    created = await tx(async (t) => {
      const [{ n }] = await t.query<{ n: string }>("select nextval('order_number_seq')::text as n");
      const number = `PRL-${n}`;
      // Asignación de ubicación por línea
      const allocations: { line: (typeof quote.lines)[number]; locationId: string; needsTransfer: boolean }[] = [];
      for (const line of quote.lines) {
        const a = await allocate(t, line.variantId, line.qty, input.delivery.type, pickupLocation?.id);
        allocations.push({ line, ...a });
      }
      const estimatedReady = input.delivery.type === "pickup"
        ? allocations.some((a) => a.needsTransfer) ? settings.pickup.readyFromWarehouseText : settings.pickup.readyFromStoreText
        : null;
      const d = input.delivery;
      const [order] = await t.query<OrderRow>(
        `insert into orders (number, access_token, idempotency_key, customer_id, email, phone, first_name, last_name, document, fulfillment,
           shipping_method, shipping_zone, shipping_address, pickup_location_id, pickup_person, billing, subtotal, discount, shipping_cost, total,
           promo_code, payment_method, installments, estimated_ready, marketing_opt_in, customer_notes, reservation_expires_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26, now() + make_interval(mins => $27::int))
         returning *`,
        [number, randomToken(24), input.idempotencyKey, ctx.customerId, input.contact.email, input.contact.phone, input.contact.firstName, input.contact.lastName,
          input.contact.document || null, d.type,
          d.type === "shipping" ? d.method : null, d.type === "shipping" ? quote.shippingOptions[0]?.zoneId ?? null : null,
          d.type === "shipping" ? JSON.stringify(d.address) : null, d.type === "pickup" ? pickupLocation!.id : null,
          d.type === "pickup" ? JSON.stringify(d.person.who === "self"
            ? { who: "self", name: `${input.contact.firstName} ${input.contact.lastName}`, document: input.contact.document }
            : { who: "other", name: `${d.person.firstName} ${d.person.lastName}`, document: d.person.document }) : null,
          JSON.stringify(input.billing), quote.subtotal, quote.discount, quote.shippingCost, quote.total,
          quote.promo?.code ?? null, method.id, input.payment.installments, estimatedReady, input.marketingOptIn, input.notes || null, holdMinutes],
      );
      for (const a of allocations) {
        await reserve(t, a.line.variantId, a.locationId, a.line.qty, number);
        await t.query(
          "insert into order_items (order_id, product_id, variant_id, sku, name, color_name, size, qty, unit_price, line_total, location_id, image) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
          [order.id, a.line.productId, a.line.variantId, a.line.sku, a.line.name, a.line.colorName, a.line.size, a.line.qty, a.line.unitPrice, a.line.lineTotal, a.locationId, a.line.image]);
      }
      await event(t, order.id, "created", "Recibimos tu pedido.");
      if (allocations.some((a) => a.needsTransfer)) await event(t, order.id, "transfer", "Requiere traslado desde depósito a la tienda de retiro.", "sistema", false);
      let paymentId: string | null = null;
      if (provider) {
        const [p] = await t.query<{ id: string }>("insert into payments (order_id, provider, method, amount, installments) values ($1,$2,$3,$4,$5) returning id",
          [order.id, provider.id, method.id, quote.total, input.payment.installments]);
        paymentId = p.id;
      }
      if (input.marketingOptIn) {
        await t.query("insert into newsletter_subscribers (email, first_name, source) values ($1,$2,'checkout') on conflict (email) do nothing", [input.contact.email, input.contact.firstName]);
        if (ctx.customerId) await t.query("update customers set marketing_opt_in = true, marketing_opt_in_at = now() where id = $1", [ctx.customerId]);
      }
      return { order, paymentId };
    });
  } catch (e) {
    if (e instanceof OutOfStockError) {
      const fresh = await quoteCart(input.lines, { promoCode: input.promoCode || null, delivery });
      return { ok: false, status: 409, code: "out_of_stock", error: "Mientras completabas la compra se agotó un producto. Revisá tu bolsa.", quote: fresh };
    }
    if (isUniqueViolation(e)) {
      const again = await q1<OrderRow>("select * from orders where idempotency_key = $1", [input.idempotencyKey]);
      if (again) return { ok: true, orderNumber: again.number, accessToken: again.access_token, redirectUrl: `/pedidos/${again.access_token}`, replay: true };
    }
    throw e;
  }

  const { order, paymentId } = created;
  if (!provider || !paymentId) {
    // Medio manual (p. ej. transferencia): queda pendiente de confirmación por administración.
    await notifyOrder("payment_pending", mailInfo(order), { method: method.label });
    return { ok: true, orderNumber: order.number, accessToken: order.access_token, redirectUrl: `/pedidos/${order.access_token}?nuevo=1` };
  }
  const redirectUrl = await startCheckout(order, paymentId, method.id, input.payment.installments);
  return { ok: true, orderNumber: order.number, accessToken: order.access_token, redirectUrl };
}

async function startCheckout(order: OrderRow, paymentId: string, methodId: string, installments: number) {
  const settings = await getSettings();
  const method = settings.payments.methods.find((m) => m.id === methodId)!;
  const provider = providerFor(method.provider);
  const items = await q<OrderItemRow>("select * from order_items where order_id = $1 order by id", [order.id]);
  try {
    const session = await provider.createCheckout({
      paymentId, orderNumber: order.number, amount: order.total, currency: "UYU", method: methodId, installments,
      payer: { email: order.email, firstName: order.first_name, lastName: order.last_name },
      items: [
        ...items.map((i) => ({ title: `${i.name} · ${i.color_name} · ${i.size}`, quantity: i.qty, unitPrice: i.unit_price })),
        ...(order.shipping_cost > 0 ? [{ title: "Envío", quantity: 1, unitPrice: order.shipping_cost }] : []),
        ...(order.discount > 0 ? [{ title: `Descuento ${order.promo_code ?? ""}`.trim(), quantity: 1, unitPrice: -order.discount }] : []),
      ],
      returnUrl: `${site()}/pedidos/${order.access_token}?retorno=1`,
      notificationUrl: `${site()}/api/webhooks/payments/${provider.id}`,
    });
    if (session.providerRef) await q("update payments set provider_ref = $2, updated_at = now() where id = $1", [paymentId, session.providerRef]);
    return session.redirectUrl;
  } catch (e) {
    console.error("[payments] createCheckout", e);
    await q("update payments set status = 'rejected', failure_reason = 'No se pudo iniciar el pago con la pasarela', updated_at = now() where id = $1 and status = 'pending'", [paymentId]);
    await q("update orders set payment_status = 'rejected', updated_at = now() where id = $1", [order.id]);
    return `/pedidos/${order.access_token}?error=pasarela`;
  }
}

/** Reintentar el pago (rechazado, cancelado o cambio de medio) mientras la reserva siga vigente. */
export async function retryPayment(accessToken: string, methodId: string, installments: number) {
  await expireReservations();
  const order = await q1<OrderRow>("select * from orders where access_token = $1", [accessToken]);
  if (!order) return { ok: false as const, status: 404, error: "No encontramos el pedido." };
  if (order.status !== "pending_payment") return { ok: false as const, status: 409, error: "Este pedido ya no admite pagos." };
  const settings = await getSettings();
  const method = settings.payments.methods.find((m) => m.id === methodId && m.enabled && m.provider !== "manual");
  if (!method) return { ok: false as const, status: 400, error: "Elegí un medio de pago disponible." };
  if (installments > (method.installments?.max ?? 1)) return { ok: false as const, status: 400, error: "Cantidad de cuotas no disponible para este medio." };
  const provider = providerFor(method.provider);
  const paymentId = await tx(async (t) => {
    const cur = await t.query<OrderRow>("select * from orders where id = $1 for update", [order.id]);
    if (cur[0].status !== "pending_payment") throw new Error("estado");
    const approved = await t.query("select 1 from payments where order_id = $1 and status = 'approved'", [order.id]);
    if (approved.length) throw new Error("estado");
    // Un único intento vigente por pedido: se anulan los pendientes anteriores.
    await t.query("update payments set status = 'cancelled', failure_reason = 'Reemplazado por un nuevo intento', updated_at = now() where order_id = $1 and status = 'pending'", [order.id]);
    const [p] = await t.query<{ id: string }>("insert into payments (order_id, provider, method, amount, installments) values ($1,$2,$3,$4,$5) returning id",
      [order.id, provider.id, method.id, order.total, installments]);
    const extend = method.kind === "cash" ? `, reservation_expires_at = greatest(reservation_expires_at, now() + interval '${Number(settings.checkout.cashPaymentHoldHours)} hours')` : "";
    await t.query(`update orders set payment_method = $2, installments = $3, payment_status = 'pending', updated_at = now() ${extend} where id = $1`, [order.id, method.id, installments]);
    await event(t, order.id, "payment_retry", `Nuevo intento de pago con ${method.label}.`);
    return p.id;
  }).catch((e) => {
    if (e instanceof Error && e.message === "estado") return null;
    throw e;
  });
  if (!paymentId) return { ok: false as const, status: 409, error: "Este pedido ya no admite pagos." };
  const fresh = (await q1<OrderRow>("select * from orders where id = $1", [order.id]))!;
  return { ok: true as const, redirectUrl: await startCheckout(fresh, paymentId, method.id, installments) };
}

// ── Actualizaciones de pago (webhook) ────────────────────────
export type ApplyResult = { result: "applied" | "duplicate" | "ignored"; orderNumber?: string; note?: string };

/**
 * Aplica un evento de pago de forma idempotente:
 * - (provider, event_id) único: un evento repetido no se procesa dos veces.
 * - Bloqueo de fila del pago y del pedido dentro de la transacción.
 * - Máquina de estados: no se retrocede de "aprobado" a "pendiente", etc.
 */
export async function applyPaymentUpdate(u: PaymentUpdate): Promise<ApplyResult> {
  const mails: (() => Promise<void>)[] = [];
  const settings = await getSettings();
  const res = await tx(async (t): Promise<ApplyResult> => {
    const ins = await t.query("insert into payment_events (provider, event_id, payment_id, status, payload) values ($1,$2,$3,$4,$5) on conflict (provider, event_id) do nothing returning id",
      [u.provider, u.eventId, isUuid(u.paymentId) ? u.paymentId : null, u.status, JSON.stringify(u)]);
    if (!ins.length) return { result: "duplicate" };
    if (!isUuid(u.paymentId)) return { result: "ignored", note: "Pago desconocido" };
    const [payment] = await t.query<PaymentRow>("select * from payments where id = $1 for update", [u.paymentId]);
    if (!payment || payment.provider !== u.provider) return { result: "ignored", note: "Pago desconocido" };
    const [order] = await t.query<OrderRow>("select * from orders where id = $1 for update", [payment.order_id]);
    if (!canTransitionPayment(payment.status, u.status) || payment.status === u.status && u.status !== "pending") {
      if (u.status === "approved" && payment.status === "cancelled") {
        // Aprobación tardía de un intento ya reemplazado o anulado: se registra para reembolso manual.
        await event(t, order.id, "payment_alert", `Atención: llegó una aprobación del intento ${payment.id.slice(0, 8)} que estaba anulado. Verificar y reembolsar si corresponde.`, "sistema", false);
      }
      return { result: "ignored", orderNumber: order.number, note: `Transición ${payment.status} → ${u.status} no permitida` };
    }
    await t.query("update payments set status = $2, provider_ref = coalesce($3, provider_ref), failure_reason = $4, voucher_code = coalesce($5, voucher_code), updated_at = now() where id = $1",
      [payment.id, u.status, u.providerRef ?? null, u.status === "rejected" ? u.reason ?? "Rechazado por el emisor" : null, u.voucherCode ?? null]);
    const info = mailInfo(order);

    if (u.status === "approved") {
      if (order.status === "pending_payment") {
        const items = await t.query<OrderItemRow>("select * from order_items where order_id = $1", [order.id]);
        for (const i of items) await commit(t, i.variant_id, i.location_id, i.qty, order.number);
        await t.query("update orders set status = 'paid', payment_status = 'approved', paid_at = now(), reservation_expires_at = null, updated_at = now() where id = $1", [order.id]);
        if (order.promo_code) await t.query("update promotions set used_count = used_count + 1 where code = $1", [order.promo_code]);
        await event(t, order.id, "paid", "Pago aprobado.");
        mails.push(() => notifyOrder("order_confirmed", info));
      } else if (order.status === "cancelled") {
        // Pago aprobado después de vencida la reserva: se intenta reabrir si todavía hay stock.
        await t.exec("savepoint reopen");
        try {
          const items = await t.query<OrderItemRow>("select * from order_items where order_id = $1", [order.id]);
          for (const i of items) {
            const a = await allocate(t, i.variant_id, i.qty, order.fulfillment, order.pickup_location_id ?? undefined);
            await commitWithoutReservation(t, i.variant_id, a.locationId, i.qty, order.number);
            if (a.locationId !== i.location_id) await t.query("update order_items set location_id = $2 where id = $1", [i.id, a.locationId]);
          }
          await t.exec("release savepoint reopen");
          await t.query("update orders set status = 'paid', payment_status = 'approved', paid_at = now(), cancelled_at = null, updated_at = now() where id = $1", [order.id]);
          await event(t, order.id, "paid", "Pago aprobado. Reactivamos tu pedido.");
          mails.push(() => notifyOrder("order_confirmed", info));
        } catch (e) {
          if (!(e instanceof OutOfStockError)) throw e;
          await t.exec("rollback to savepoint reopen");
          await t.query("update orders set payment_status = 'approved', updated_at = now() where id = $1", [order.id]);
          await event(t, order.id, "payment_alert", "Pago aprobado sobre un pedido cancelado sin stock disponible: gestionar reembolso.", "sistema", false);
          await event(t, order.id, "refund_pending", "El pago se aprobó después de vencida la reserva y el producto ya no está disponible. Vamos a reintegrar el importe.");
        }
      } else {
        await event(t, order.id, "payment_alert", `Pago adicional aprobado (${payment.id.slice(0, 8)}) sobre un pedido ya pagado: verificar y reembolsar.`, "sistema", false);
      }
    } else if (u.status === "rejected") {
      await t.query("update orders set payment_status = 'rejected', updated_at = now() where id = $1 and status = 'pending_payment'", [order.id]);
      await event(t, order.id, "payment_rejected", "El pago fue rechazado. Podés reintentar con otro medio mientras la reserva siga vigente.");
      mails.push(() => notifyOrder("payment_rejected", info));
    } else if (u.status === "pending") {
      const method = settings.payments.methods.find((m) => m.id === payment.method);
      if (method?.kind === "cash") {
        await t.query(`update orders set payment_status = 'pending', reservation_expires_at = greatest(reservation_expires_at, now() + interval '${Number(settings.checkout.cashPaymentHoldHours)} hours'), updated_at = now() where id = $1`, [order.id]);
      }
      const [{ reservation_expires_at }] = await t.query<{ reservation_expires_at: string }>("select reservation_expires_at from orders where id = $1", [order.id]);
      await event(t, order.id, "payment_pending", u.voucherCode ? `Generamos tu código de pago ${u.voucherCode}, que vence el ${formatDateTime(reservation_expires_at)}` : "El pago está en proceso de acreditación.");
      if (u.voucherCode) mails.push(() => notifyOrder("payment_pending", info, { voucher: u.voucherCode!, method: method?.label ?? payment.method, expires: formatDateTime(reservation_expires_at) }));
    } else if (u.status === "cancelled") {
      await t.query("update orders set payment_status = 'cancelled', updated_at = now() where id = $1 and status = 'pending_payment'", [order.id]);
      await event(t, order.id, "payment_cancelled", "El intento de pago se canceló. Podés volver a intentarlo.");
    } else if (u.status === "refunded") {
      await refundSideEffects(t, order, "Reembolso informado por el medio de pago", "sistema");
      mails.push(() => notifyOrder("refunded", info));
    }
    return { result: "applied", orderNumber: order.number };
  });
  for (const m of mails) await m();
  return res;
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/** Repone stock de lo que no salió del local/depósito y marca el pedido como reembolsado. */
async function refundSideEffects(t: Queryable, order: OrderRow, reason: string, actor: string) {
  if (["paid", "preparing", "ready_for_pickup"].includes(order.status)) {
    const items = await t.query<OrderItemRow>("select * from order_items where order_id = $1", [order.id]);
    for (const i of items) await restock(t, i.variant_id, i.location_id, i.qty, order.number, "Reingreso por reembolso", actor);
  }
  const next: OrderStatus = canTransitionOrder(order.status, "refunded", order.fulfillment) ? "refunded" : order.status;
  await t.query("update orders set status = $2, payment_status = 'refunded', updated_at = now() where id = $1", [order.id, next]);
  await t.query("update payments set status = 'refunded', updated_at = now() where order_id = $1 and status = 'approved'", [order.id]);
  await event(t, order.id, "refunded", `Reembolso registrado. ${reason}`.trim(), actor);
}

// ── Vencimiento de reservas ──────────────────────────────────
const g = globalThis as unknown as { __lastExpire?: number };

/** Cancela pedidos impagos con reserva vencida y libera el stock. Se ejecuta de forma perezosa (máx. 1 vez/min) y vía /api/cron/expire. */
export async function expireReservations(force = false) {
  if (!force && g.__lastExpire && Date.now() - g.__lastExpire < 60_000) return 0;
  g.__lastExpire = Date.now();
  const due = await q<{ id: string }>("select id from orders where status = 'pending_payment' and reservation_expires_at < now() limit 50");
  let n = 0;
  for (const { id } of due) {
    const order = await tx(async (t) => {
      const [o] = await t.query<OrderRow>("select * from orders where id = $1 for update", [id]);
      if (!o || o.status !== "pending_payment" || !o.reservation_expires_at || new Date(o.reservation_expires_at) > new Date()) return null;
      const items = await t.query<OrderItemRow>("select * from order_items where order_id = $1", [id]);
      for (const i of items) await release(t, i.variant_id, i.location_id, i.qty, o.number, "Reserva vencida");
      await t.query("update payments set status = 'cancelled', failure_reason = 'Reserva vencida', updated_at = now() where order_id = $1 and status = 'pending'", [id]);
      await t.query("update orders set status = 'cancelled', payment_status = case when payment_status = 'pending' then 'cancelled' else payment_status end, cancelled_at = now(), updated_at = now() where id = $1", [id]);
      await event(t, id, "cancelled", "Cancelamos el pedido porque venció el plazo de pago y liberamos los productos.");
      return o;
    });
    if (order) {
      n++;
      await notifyOrder("order_cancelled", mailInfo(order), { reason: "Venció el plazo para completar el pago." });
    }
  }
  return n;
}

// ── Consultas ────────────────────────────────────────────────
export async function getOrderByToken(token: string) {
  if (!token || token.length < 20 || token.length > 64) return null;
  await expireReservations();
  return q1<OrderRow>("select * from orders where access_token = $1", [token]);
}
export async function getOrderDetail(orderId: string) {
  const [items, payments, events] = await Promise.all([
    q<OrderItemRow>("select * from order_items where order_id = $1 order by id", [orderId]),
    q<PaymentRow>("select * from payments where order_id = $1 order by created_at desc", [orderId]),
    q<OrderEventRow>("select * from order_events where order_id = $1 order by created_at, id", [orderId]),
  ]);
  return { items, payments, events };
}
/** Búsqueda de pedido de invitado: requiere número + correo (mismo mensaje si no coincide). */
export async function lookupOrder(number: string, mail: string) {
  const n = number.trim().toUpperCase().replace(/^(PRL-?)?/, "PRL-");
  return q1<{ access_token: string }>("select access_token from orders where number = $1 and lower(email) = lower($2)", [n, mail.trim()]);
}

// ── Transiciones desde administración ────────────────────────
export interface TransitionData { carrier?: string; trackingNumber?: string; pickupCode?: string; documentChecked?: boolean; reason?: string }

export async function transitionOrder(orderId: string, to: OrderStatus, actor: string, data: TransitionData = {}) {
  const mails: (() => Promise<void>)[] = [];
  const result = await tx(async (t) => {
    const [o] = await t.query<OrderRow>("select * from orders where id = $1 for update", [orderId]);
    if (!o) return { ok: false as const, error: "Pedido inexistente." };
    if (!canTransitionOrder(o.status, to, o.fulfillment)) return { ok: false as const, error: `No se puede pasar de «${ORDER_STATUS_LABEL[o.status]}» a «${ORDER_STATUS_LABEL[to]}».` };
    const info = () => mailInfo(o);
    switch (to) {
      case "paid":
        return { ok: false as const, error: "El pago se aprueba desde la sección Pagos del pedido." };
      case "preparing":
        await t.query("update orders set status = 'preparing', updated_at = now() where id = $1", [orderId]);
        await event(t, orderId, "preparing", "Estamos preparando tu pedido.", actor);
        break;
      case "ready_for_pickup": {
        const code = o.pickup_code ?? humanCode(6);
        await t.query("update orders set status = 'ready_for_pickup', pickup_code = $2, updated_at = now() where id = $1", [orderId, code]);
        o.pickup_code = code;
        await event(t, orderId, "ready_for_pickup", "Tu pedido está listo para retirar en la tienda.", actor);
        mails.push(() => notifyOrder("ready_for_pickup", info()));
        break;
      }
      case "picked_up": {
        if (!data.pickupCode || data.pickupCode.trim().toUpperCase() !== (o.pickup_code ?? "").toUpperCase())
          return { ok: false as const, error: "El código de retiro no coincide." };
        if (!data.documentChecked) return { ok: false as const, error: "Confirmá que verificaste el documento de quien retira." };
        await t.query("update orders set status = 'picked_up', completed_at = now(), updated_at = now() where id = $1", [orderId]);
        await event(t, orderId, "picked_up", "Retiraste tu pedido. ¡Gracias!", actor);
        mails.push(() => notifyOrder("picked_up", info()));
        break;
      }
      case "shipped": {
        const carrier = data.carrier?.trim();
        if (!carrier) return { ok: false as const, error: "Indicá el operador logístico." };
        const tracking = data.trackingNumber?.trim() || null;
        await t.query("update orders set status = 'shipped', carrier = $2, tracking_number = $3, updated_at = now() where id = $1", [orderId, carrier.slice(0, 60), tracking?.slice(0, 60) ?? null]);
        o.carrier = carrier; o.tracking_number = tracking;
        await event(t, orderId, "shipped", `Tu pedido salió con ${carrier}${tracking ? ` (seguimiento ${tracking})` : ""}.`, actor);
        mails.push(() => notifyOrder("shipped", info()));
        break;
      }
      case "delivered":
        await t.query("update orders set status = 'delivered', completed_at = now(), updated_at = now() where id = $1", [orderId]);
        await event(t, orderId, "delivered", "Entregamos tu pedido.", actor);
        mails.push(() => notifyOrder("delivered", info()));
        break;
      case "cancelled": {
        const items = await t.query<OrderItemRow>("select * from order_items where order_id = $1", [orderId]);
        if (o.status === "pending_payment") {
          for (const i of items) await release(t, i.variant_id, i.location_id, i.qty, o.number, "Cancelación de pedido");
          await t.query("update payments set status = 'cancelled', updated_at = now() where order_id = $1 and status = 'pending'", [orderId]);
          await t.query("update orders set status = 'cancelled', payment_status = case when payment_status = 'pending' then 'cancelled' else payment_status end, cancelled_at = now(), updated_at = now() where id = $1", [orderId]);
        } else {
          for (const i of items) await restock(t, i.variant_id, i.location_id, i.qty, o.number, "Reingreso por cancelación", actor);
          await t.query("update payments set status = 'refunded', updated_at = now() where order_id = $1 and status = 'approved'", [orderId]);
          await t.query("update orders set status = 'cancelled', payment_status = 'refunded', cancelled_at = now(), updated_at = now() where id = $1", [orderId]);
          await event(t, orderId, "refunded", "Registramos el reintegro del pago (en sandbox: sin movimiento de dinero).", actor);
        }
        await event(t, orderId, "cancelled", `Pedido cancelado.${data.reason ? ` ${data.reason}` : ""}`, actor);
        mails.push(() => notifyOrder("order_cancelled", info(), { reason: data.reason ?? "" }));
        break;
      }
      case "refunded":
        await refundSideEffects(t, o, data.reason ?? "", actor);
        mails.push(() => notifyOrder("refunded", info()));
        break;
    }
    return { ok: true as const };
  });
  if (result.ok) for (const m of mails) await m();
  return result;
}

/** Aprobación manual de un pago (p. ej. transferencia) desde administración. */
export async function approveManualPayment(orderId: string, actor: string) {
  const order = await q1<OrderRow>("select * from orders where id = $1", [orderId]);
  if (!order || order.status !== "pending_payment") return { ok: false as const, error: "El pedido no está pendiente de pago." };
  const paymentId = await tx(async (t) => {
    await t.query("update payments set status = 'cancelled', failure_reason = 'Reemplazado por confirmación manual', updated_at = now() where order_id = $1 and status = 'pending'", [orderId]);
    const [p] = await t.query<{ id: string }>("insert into payments (order_id, provider, method, amount, installments, provider_ref) values ($1,'manual',$2,$3,$4,$5) returning id",
      [orderId, order.payment_method ?? "manual", order.total, order.installments, `MANUAL-${actor}`]);
    return p.id;
  });
  const r = await applyPaymentUpdate({ provider: "manual", eventId: `manual:${paymentId}`, paymentId, status: "approved" });
  return r.result === "applied" ? { ok: true as const } : { ok: false as const, error: r.note ?? "No se pudo aplicar." };
}

// ── Cambios, devoluciones y arrepentimiento ──────────────────
export const returnSchema = z.object({
  orderNumber: z.string().trim().min(4).max(20),
  email,
  kind: z.enum(["exchange", "return", "withdrawal"]),
  items: z.array(z.object({ itemId: z.number().int().positive(), qty: z.number().int().min(1).max(10), exchangeFor: z.string().trim().max(80).optional().default("") })).max(30).optional().default([]),
  reason: z.string().trim().max(600).optional().default(""),
});

export async function createReturnRequest(input: z.infer<typeof returnSchema>) {
  const found = await lookupOrder(input.orderNumber, input.email);
  if (!found) return { ok: false as const, status: 404, error: "No encontramos un pedido con ese número y correo." };
  const order = (await q1<OrderRow>("select * from orders where access_token = $1", [found.access_token]))!;
  const settings = await getSettings();
  const items = await q<OrderItemRow>("select * from order_items where order_id = $1", [order.id]);
  const chosen = input.kind === "withdrawal" && !input.items.length
    ? items.map((i) => ({ itemId: i.id, qty: i.qty, exchangeFor: "" }))
    : input.items.filter((s) => items.some((i) => i.id === s.itemId && s.qty <= i.qty));
  if (!chosen.length) return { ok: false as const, status: 400, error: "Elegí al menos un producto." };

  if (input.kind === "withdrawal") {
    if (["cancelled", "refunded"].includes(order.status)) return { ok: false as const, status: 409, error: "Este pedido ya fue cancelado o reembolsado." };
    const from = new Date(order.completed_at ?? order.created_at);
    const days = (Date.now() - from.getTime()) / 86_400_000;
    if (days > settings.policies.withdrawalDays) return { ok: false as const, status: 409, error: `El plazo de arrepentimiento (${settings.policies.withdrawalDays} días) para este pedido venció. Podés solicitar un cambio.` };
  } else {
    if (!["delivered", "picked_up"].includes(order.status)) return { ok: false as const, status: 409, error: "Podés solicitar cambios o devoluciones una vez que recibiste el pedido." };
    const days = (Date.now() - new Date(order.completed_at ?? order.created_at).getTime()) / 86_400_000;
    if (days > settings.policies.exchangeDays) return { ok: false as const, status: 409, error: `El plazo para cambios (${settings.policies.exchangeDays} días) venció.` };
  }
  const open = await q1("select 1 from return_requests where order_id = $1 and kind = $2 and status in ('requested','approved')", [order.id, input.kind]);
  if (open) return { ok: false as const, status: 409, error: "Ya hay una solicitud en curso para este pedido." };

  const enriched = chosen.map((c) => {
    const i = items.find((x) => x.id === c.itemId)!;
    return { itemId: i.id, variantId: i.variant_id, sku: i.sku, name: i.name, color: i.color_name, size: i.size, qty: c.qty, exchangeFor: c.exchangeFor };
  });
  const [{ n }] = await q<{ n: string }>("select (count(*) + 1001)::text as n from return_requests");
  const number = `SOL-${n}-${humanCode(3)}`;
  await q("insert into return_requests (number, order_id, order_number, kind, items, reason, contact_email) values ($1,$2,$3,$4,$5,$6,$7)",
    [number, order.id, order.number, input.kind, JSON.stringify(enriched), input.reason || null, order.email]);
  const kindLabel = { exchange: "cambio", return: "devolución", withdrawal: "arrepentimiento" }[input.kind];
  await q("insert into order_events (order_id, type, message, actor) values ($1,'return_requested',$2,'cliente')", [order.id, `Recibimos tu solicitud de ${kindLabel} ${number}.`]);
  await sendEmail(order.email, `Recibimos tu solicitud ${number}`, input.kind === "withdrawal" ? "withdrawal_received" : "return_requested", [
    `Hola, ${order.first_name}:`, "",
    `Recibimos tu solicitud de ${kindLabel} para el pedido ${order.number}.`,
    `Número de solicitud: ${number}`,
    input.kind === "withdrawal" ? "Te contactaremos para coordinar la devolución del producto y el reintegro del importe." : "Te contactaremos para coordinar los próximos pasos.",
  ], { order: order.number, request: number });
  return { ok: true as const, number };
}

export type ReturnStatus = "requested" | "approved" | "received" | "completed" | "rejected";
const RETURN_FLOW: Record<ReturnStatus, ReturnStatus[]> = {
  requested: ["approved", "rejected"], approved: ["received", "rejected"], received: ["completed"], completed: [], rejected: [],
};

export async function updateReturnRequest(id: string, to: ReturnStatus, actor: string, opts: { resolution?: string; restockLocationId?: string } = {}) {
  return tx(async (t) => {
    const [r] = await t.query<{ id: string; status: ReturnStatus; kind: string; items: { variantId: string; qty: number }[]; order_id: string | null; order_number: string; number: string }>(
      "select * from return_requests where id = $1 for update", [id]);
    if (!r) return { ok: false as const, error: "Solicitud inexistente." };
    if (!RETURN_FLOW[r.status].includes(to)) return { ok: false as const, error: "Transición no permitida." };
    if (to === "received" && opts.restockLocationId) {
      for (const i of r.items) await restock(t, i.variantId, opts.restockLocationId, i.qty, r.number, `Reingreso por ${r.kind === "exchange" ? "cambio" : "devolución"}`, actor);
    }
    if (to === "completed" && r.kind !== "exchange" && r.order_id) {
      const [o] = await t.query<OrderRow>("select * from orders where id = $1 for update", [r.order_id]);
      if (o && o.payment_status === "approved" && canTransitionOrder(o.status, "refunded", o.fulfillment)) {
        // El stock ya se repuso al recibir: reembolso sin reingreso adicional.
        await t.query("update orders set status = 'refunded', payment_status = 'refunded', updated_at = now() where id = $1", [o.id]);
        await t.query("update payments set status = 'refunded', updated_at = now() where order_id = $1 and status = 'approved'", [o.id]);
        await event(t, o.id, "refunded", `Reembolso por la solicitud ${r.number}.`, actor);
      }
    }
    await t.query("update return_requests set status = $2, resolution = coalesce($3, resolution), updated_at = now() where id = $1", [id, to, opts.resolution?.slice(0, 600) ?? null]);
    if (r.order_id) await event(t, r.order_id, `return_${to}`, `Solicitud ${r.number}: ${{ approved: "aprobada", received: "producto recibido", completed: "finalizada", rejected: "rechazada", requested: "recibida" }[to]}.`, actor);
    return { ok: true as const };
  });
}
