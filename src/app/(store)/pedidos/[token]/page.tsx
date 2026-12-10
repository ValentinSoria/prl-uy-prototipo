import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrderByToken, getOrderDetail } from "@/lib/server/services/orders";
import { getPickupLocations, getSettings } from "@/lib/server/repositories/settings";
import { sandboxLinkToken } from "@/lib/server/integrations/payments/providers";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, formatDeliveryWindow, trackingSteps } from "@/lib/commerce/rules";
import { RetryPayment, SimulateCashPayment, PurchaseTracker } from "@/components/checkout/OrderActions";
import { IconAlert, IconCheck } from "@/components/ui/icons";
import { cx, formatDateTime, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false, follow: false } };

export default async function OrderPage(props: PageProps<"/pedidos/[token]">) {
  const [{ token }, sp] = await Promise.all([props.params, props.searchParams]);
  const order = await getOrderByToken(token);
  if (!order) notFound();
  const [{ items, payments, events }, settings, locations] = await Promise.all([getOrderDetail(order.id), getSettings(), getPickupLocations()]);
  const latest = payments[0];
  const method = settings.payments.methods.find((m) => m.id === (latest?.method ?? order.payment_method));
  const retryMethods = settings.payments.methods.filter((m) => m.enabled && m.provider !== "manual");
  const loc = locations.find((l) => l.id === order.pickup_location_id);
  const steps = trackingSteps(order.fulfillment);
  const stepIdx = steps.indexOf(order.status);
  const paid = !["pending_payment", "cancelled"].includes(order.status) || (order.status === "cancelled" && order.paid_at);
  const zone = settings.shipping.zones.find((z) => z.id === order.shipping_zone);
  const ship = zone && order.shipping_method ? zone.methods[order.shipping_method as "standard" | "express"] : null;
  const pendingVoucher = order.status === "pending_payment" && latest?.status === "pending" && latest.voucher_code;
  const awaitingStart = order.status === "pending_payment" && latest?.status === "pending" && !latest.voucher_code;
  const visibleEvents = events.filter((e) => e.visible_to_customer).reverse();
  const canReturn = ["delivered", "picked_up"].includes(order.status);
  const canWithdraw = !["cancelled", "refunded"].includes(order.status);

  let headline = "", sub = "";
  if (order.status === "pending_payment") {
    if (order.payment_status === "rejected") { headline = "No pudimos procesar el pago"; sub = "Tus productos siguen reservados por un tiempo limitado. Podés reintentar con el mismo u otro medio de pago."; }
    else if (pendingVoucher) { headline = "Tu pedido espera el pago"; sub = `Pagá con el código en cualquier local de ${method?.label ?? "cobranza"} antes del vencimiento.`; }
    else if (order.payment_status === "cancelled") { headline = "El pago no se completó"; sub = "Cancelaste el pago. Tus productos siguen reservados por un tiempo limitado."; }
    else { headline = "Tu pedido espera el pago"; sub = "Completá el pago para confirmar el pedido."; }
  } else if (order.status === "cancelled") { headline = "Pedido cancelado"; sub = visibleEvents.find((e) => e.type === "cancelled")?.message ?? ""; }
  else if (order.status === "refunded") { headline = "Pedido reembolsado"; sub = "Registramos el reintegro del importe. La acreditación depende del medio de pago."; }
  else { headline = sp.retorno ? "¡Gracias! Confirmamos tu pedido" : ORDER_STATUS_LABEL[order.status]; sub = `Te enviamos la confirmación a ${order.email}.`; }

  return (
    <div className="container-narrow pt-10">
      <p className="eyebrow text-muted">Pedido {order.number}{order.is_demo && " · dato de demostración"}</p>
      <h1 className="display-md mt-3">{headline}</h1>
      {sub && <p className="body-lg mt-3 text-ink-soft">{sub}</p>}
      {sp.error === "pasarela" && <p className="mt-4 flex gap-2 border border-error/30 bg-error-bg p-3 text-[14px] text-error"><IconAlert size={18} />No pudimos conectar con la pasarela de pago. No se realizó ningún cobro.</p>}

      {/* Acciones de pago */}
      {order.status === "pending_payment" && (
        <section className="mt-8 border border-line bg-paper p-5 sm:p-6" aria-label="Pago">
          {pendingVoucher ? (
            <>
              <p className="label-caps text-muted">Código de pago · {method?.label}</p>
              <p className="mt-2 font-display text-3xl tracking-[0.08em] tabular">{latest!.voucher_code}</p>
              <p className="mt-2 text-[14px] text-ink-soft">Importe: {formatPrice(order.total)} · Vence el {order.reservation_expires_at ? formatDateTime(order.reservation_expires_at) : "-"}</p>
              {latest!.provider === "sandbox" && <SimulateCashPayment paymentId={latest!.id} t={sandboxLinkToken(latest!.id)} />}
              <details className="mt-5"><summary className="cursor-pointer text-[13px] underline underline-offset-4">Pagar con otro medio</summary><RetryPayment token={order.access_token} methods={retryMethods} total={order.total} currentMethod={null} label="Pagar" /></details>
            </>
          ) : (
            <>
              <p className="text-[14px] text-ink-soft">Reserva vigente hasta: <strong className="font-semibold text-ink">{order.reservation_expires_at ? formatDateTime(order.reservation_expires_at) : "-"}</strong></p>
              {awaitingStart && latest!.provider === "sandbox" && <a href={`/pago/sandbox/${latest!.id}?t=${sandboxLinkToken(latest!.id)}`} className="btn btn-primary mt-4">Ir a pagar {formatPrice(order.total)}</a>}
              <RetryPayment token={order.access_token} methods={retryMethods} total={order.total} currentMethod={order.payment_method} label={awaitingStart ? "Pagar con otro medio" : "Reintentar el pago"} />
            </>
          )}
        </section>
      )}

      {/* Seguimiento */}
      {!["pending_payment", "cancelled", "refunded"].includes(order.status) && (
        <section className="mt-10" aria-labelledby="seguimiento">
          <h2 id="seguimiento" className="label-caps">Seguimiento</h2>
          <ol className="mt-5 grid grid-cols-4 gap-2">
            {steps.map((s, i) => (
              <li key={s} className="text-center">
                <div className={cx("mx-auto h-[3px] w-full", i <= stepIdx ? "bg-navy-900" : "bg-line")} />
                <span className={cx("mx-auto mt-3 grid size-7 place-items-center rounded-full border text-[12px]", i <= stepIdx ? "border-navy-900 bg-navy-900 text-ivory" : "border-line-strong text-muted")} aria-hidden>{i < stepIdx || (i === stepIdx && i === steps.length - 1) ? <IconCheck size={14} /> : i + 1}</span>
                <span className={cx("mt-2 block text-[12px] sm:text-[13px]", i === stepIdx ? "font-semibold" : "text-muted")}>{ORDER_STATUS_LABEL[s]}{i === stepIdx && <span className="sr-only"> (estado actual)</span>}</span>
              </li>
            ))}
          </ol>
          {order.status === "ready_for_pickup" && order.pickup_code && (
            <div className="mt-8 border border-navy-900 p-5 text-center">
              <p className="label-caps text-muted">Código de retiro</p>
              <p className="mt-2 font-display text-4xl tracking-[0.15em]">{order.pickup_code}</p>
              <p className="mt-3 text-[14px] text-ink-soft">Presentalo junto con la cédula de {order.pickup_person?.who === "other" ? order.pickup_person.name : "quien hizo la compra"} en {loc?.name}. Lo guardamos {settings.pickup.holdDays} días.</p>
            </div>
          )}
          {order.status === "shipped" && <p className="mt-6 text-[14px]">Operador: {order.carrier}{order.tracking_number && <> · Número de seguimiento: <strong className="font-semibold">{order.tracking_number}</strong></>}</p>}
          {order.status === "paid" && order.fulfillment === "pickup" && order.estimated_ready && <p className="mt-6 text-[14px] text-ink-soft">Preparación estimada: {order.estimated_ready}. Te avisamos por correo.</p>}
          {order.status === "paid" && order.fulfillment === "shipping" && ship && <p className="mt-6 text-[14px] text-ink-soft">Entrega estimada: {formatDeliveryWindow(ship.minDays, ship.maxDays)} desde la confirmación del pago.</p>}
        </section>
      )}

      {/* Detalle */}
      <section className="mt-10 grid gap-8 border-t border-line pt-8 sm:grid-cols-2" aria-label="Detalle del pedido">
        <div>
          <h2 className="label-caps text-muted">{order.fulfillment === "pickup" ? "Retiro en tienda" : "Envío a domicilio"}</h2>
          {order.fulfillment === "pickup" ? (
            <p className="mt-2 text-[14.5px]">{loc?.name}<br />{loc?.address}<br /><span className="text-muted">Retira: {order.pickup_person?.name}</span></p>
          ) : (
            <p className="mt-2 text-[14.5px]">{order.shipping_address?.firstName} {order.shipping_address?.lastName}<br />{order.shipping_address?.street} {order.shipping_address?.number}{order.shipping_address?.apartment ? `, ap. ${order.shipping_address.apartment}` : ""}<br />{order.shipping_address?.city}, {order.shipping_address?.department}</p>
          )}
        </div>
        <div>
          <h2 className="label-caps text-muted">Pago y facturación</h2>
          <p className="mt-2 text-[14.5px]">{method?.label ?? order.payment_method}{order.installments > 1 ? ` · ${order.installments} cuotas` : ""} · {PAYMENT_STATUS_LABEL[order.payment_status]}<br />{order.billing?.type === "rut" ? `e-Factura · ${order.billing.businessName} · RUT ${order.billing.rut}` : "e-Ticket · Consumidor final"}</p>
          {latest?.provider === "sandbox" && <p className="tag tag-demo mt-2">Pago simulado (sandbox)</p>}
        </div>
      </section>

      <ul className="mt-8 divide-y divide-line border-y border-line">
        {items.map((i) => (
          <li key={i.id} className="flex gap-4 py-4">
            {i.image && <img src={i.image} alt="" className="aspect-[4/5] w-16 bg-cream object-contain" />}
            <div className="flex-1 text-[14px]"><p>{i.name}</p><p className="text-muted">{i.color_name} · Talle {i.size} · Cant. {i.qty}</p><p className="text-[12px] text-muted">SKU {i.sku}</p></div>
            <p className="text-[14px] tabular">{formatPrice(i.line_total)}</p>
          </li>
        ))}
      </ul>
      <dl className="ml-auto mt-4 max-w-xs space-y-1.5 text-[14px]">
        <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{formatPrice(order.subtotal)}</dd></div>
        {order.discount > 0 && <div className="flex justify-between text-success"><dt>Descuento {order.promo_code}</dt><dd className="tabular">− {formatPrice(order.discount)}</dd></div>}
        <div className="flex justify-between"><dt>{order.fulfillment === "pickup" ? "Retiro" : "Envío"}</dt><dd className="tabular">{order.shipping_cost === 0 ? "Sin costo" : formatPrice(order.shipping_cost)}</dd></div>
        <div className="flex justify-between border-t border-line pt-2 text-[16px]"><dt>Total</dt><dd className="tabular">{formatPrice(order.total)}</dd></div>
      </dl>

      {visibleEvents.length > 0 && (
        <section className="mt-10" aria-labelledby="historial">
          <h2 id="historial" className="label-caps">Historial</h2>
          <ol className="mt-4 space-y-3 border-l border-line pl-5">
            {visibleEvents.map((e) => <li key={e.id} className="text-[14px]"><span className="block text-[12px] text-muted">{formatDateTime(e.created_at)}</span>{e.message}</li>)}
          </ol>
        </section>
      )}

      <section className="mt-10 flex flex-wrap gap-3 border-t border-line pt-8" aria-label="Ayuda con el pedido">
        {canReturn && <Link href={`/solicitudes?t=${order.access_token}`} className="btn btn-secondary btn-sm">Solicitar cambio o devolución</Link>}
        {canWithdraw && paid && <Link href={`/arrepentimiento?pedido=${order.number}`} className="btn btn-secondary btn-sm">Botón de arrepentimiento</Link>}
        <Link href={`/contacto?pedido=${order.number}`} className="link-text self-center text-[14px]">Necesito ayuda con este pedido</Link>
      </section>
      {paid && <PurchaseTracker number={order.number} total={order.total} shipping={order.shipping_cost} items={items.map((i) => ({ item_id: i.product_id, item_name: i.name, item_variant: i.variant_id, price: i.unit_price, quantity: i.qty }))} />}
    </div>
  );
}
