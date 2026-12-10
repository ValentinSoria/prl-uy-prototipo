import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { q1 } from "@/lib/server/db/client";
import { requireAdmin } from "@/lib/server/admin";
import { can } from "@/lib/server/services/auth";
import { getOrderDetail, type OrderRow } from "@/lib/server/services/orders";
import { getPickupLocations, getSettings } from "@/lib/server/repositories/settings";
import { Badge, Card, Flash, ORDER_TONE, PageHeader, Table } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, nextOrderStatuses } from "@/lib/commerce/rules";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { approvePaymentAction, noteAction, resendAction, transitionAction } from "../actions";

export const metadata: Metadata = { title: "Pedido" };

const ACTION_LABEL: Record<string, string> = {
  preparing: "Marcar en preparación", ready_for_pickup: "Marcar listo para retirar", shipped: "Marcar despachado",
  delivered: "Marcar entregado", picked_up: "Registrar retiro", cancelled: "Cancelar pedido", refunded: "Registrar reembolso",
};

export default async function Page(props: PageProps<"/admin/pedidos/[id]">) {
  const { id } = await props.params;
  const admin = await requireAdmin("orders", `/admin/pedidos/${id}`);
  const sp = await props.searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const order = await q1<OrderRow & { customer_notes: string | null; marketing_opt_in: boolean }>("select * from orders where id = $1", [id]);
  if (!order) notFound();
  const [{ items, payments, events }, settings, locations] = await Promise.all([getOrderDetail(order.id), getSettings(), getPickupLocations()]);
  const next = nextOrderStatuses(order.status, order.fulfillment).filter((s) => s !== "paid");
  const isStore = admin.role === "store";
  const methodLabel = (m: string | null) => settings.payments.methods.find((x) => x.id === m)?.label ?? m ?? "—";
  const loc = locations.find((l) => l.id === order.pickup_location_id);
  const manualPending = order.status === "pending_payment" && settings.payments.methods.find((m) => m.id === order.payment_method)?.provider === "manual";

  return (
    <div>
      <Flash sp={sp} />
      <PageHeader back={{ href: "/admin/pedidos", label: "Pedidos" }} title={`Pedido ${order.number}`}
        description={<>Creado el {formatDateTime(order.created_at)}{order.is_demo && " · pedido de demostración"}</>}
        actions={<>
          <Badge tone={ORDER_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
          <Link href={`/pedidos/${order.access_token}`} target="_blank" className="btn btn-secondary btn-sm">Ver como cliente</Link>
          <form action={resendAction}><input type="hidden" name="orderId" value={order.id} /><SubmitButton className="btn-secondary" pendingText="Enviando…">Reenviar enlace</SubmitButton></form>
        </>} />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card title="Acciones">
            {next.length === 0 && !manualPending ? <p className="text-[14px] text-muted">El pedido está en un estado final. No hay acciones disponibles.</p> : (
              <div className="space-y-4">
                {manualPending && !isStore && (
                  <form action={approvePaymentAction} className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
                    <input type="hidden" name="orderId" value={order.id} />
                    <p className="text-[14px]">Pago con {methodLabel(order.payment_method)} pendiente de confirmación manual.</p>
                    <SubmitButton confirm="¿Confirmás que el pago está acreditado?">Confirmar pago recibido</SubmitButton>
                  </form>
                )}
                {order.status === "pending_payment" && !manualPending && <p className="text-[13.5px] text-muted">El pago se confirma automáticamente cuando la pasarela notifica la aprobación. Si la reserva vence, el pedido se cancela y el stock se libera.</p>}
                {next.map((to) => {
                  const danger = to === "cancelled" || to === "refunded";
                  if (danger && isStore) return null;
                  if (to === "picked_up" && !can(admin, "pickups")) return null;
                  return (
                    <form key={to} action={transitionAction} className="flex flex-wrap items-end gap-3">
                      <input type="hidden" name="orderId" value={order.id} />
                      <input type="hidden" name="to" value={to} />
                      {to === "shipped" && <>
                        <div><label className="admin-label" htmlFor="carrier">Operador logístico</label><input id="carrier" name="carrier" className="admin-input w-56" required placeholder="Ej.: DAC" /></div>
                        <div><label className="admin-label" htmlFor="tracking">Número de seguimiento</label><input id="tracking" name="trackingNumber" className="admin-input w-48" /></div>
                      </>}
                      {to === "picked_up" && <>
                        <div><label className="admin-label" htmlFor="code">Código de retiro</label><input id="code" name="pickupCode" className="admin-input w-36 uppercase" required autoComplete="off" /></div>
                        <label className="flex items-center gap-2 pb-2 text-[13px]"><input type="checkbox" name="documentChecked" className="check" required />Verifiqué el documento de {order.pickup_person?.name || `${order.first_name} ${order.last_name}`}</label>
                      </>}
                      {danger && <div><label className="admin-label" htmlFor={`reason-${to}`}>Motivo</label><input id={`reason-${to}`} name="reason" className="admin-input w-72" required maxLength={200} /></div>}
                      <SubmitButton className={danger ? "btn-danger" : "btn-primary"} confirm={danger ? (to === "cancelled" ? "¿Cancelar el pedido? Se libera o repone el stock y, si estaba pago, se registra el reembolso." : "¿Registrar el reembolso total del pedido?") : undefined}>{ACTION_LABEL[to]}</SubmitButton>
                    </form>
                  );
                })}
                {isStore && next.some((s) => s === "cancelled" || s === "refunded") && <p className="text-[12.5px] text-muted">Las cancelaciones y reembolsos los gestiona Gerencia o Administración.</p>}
              </div>
            )}
          </Card>

          <Card title={`Productos (${items.reduce((a, i) => a + i.qty, 0)})`}>
            <Table>
              <thead><tr><th>Producto</th><th>SKU</th><th>Ubicación</th><th className="text-right">Cant.</th><th className="text-right">Precio</th><th className="text-right">Total</th></tr></thead>
              <tbody>{items.map((i) => (
                <tr key={i.id}>
                  <td><Link href={`/admin/productos/${i.product_id}`} className="link-text">{i.name}</Link><span className="block text-[12px] text-muted">{i.color_name} · {i.size}</span></td>
                  <td className="font-mono text-[12px]">{i.sku}</td>
                  <td>{locations.find((l) => l.id === i.location_id)?.name ?? i.location_id}</td>
                  <td className="text-right tabular">{i.qty}</td>
                  <td className="text-right tabular">{formatPrice(i.unit_price)}</td>
                  <td className="text-right tabular">{formatPrice(i.line_total)}</td>
                </tr>
              ))}</tbody>
            </Table>
            <dl className="ml-auto mt-4 max-w-xs space-y-1 text-[14px]">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{formatPrice(order.subtotal)}</dd></div>
              {order.discount > 0 && <div className="flex justify-between"><dt>Descuento {order.promo_code}</dt><dd className="tabular">− {formatPrice(order.discount)}</dd></div>}
              <div className="flex justify-between"><dt>{order.fulfillment === "pickup" ? "Retiro" : "Envío"}</dt><dd className="tabular">{formatPrice(order.shipping_cost)}</dd></div>
              <div className="flex justify-between border-t border-line pt-1 font-semibold"><dt>Total</dt><dd className="tabular">{formatPrice(order.total)}</dd></div>
            </dl>
          </Card>

          <Card title="Historial">
            <ol className="space-y-3 border-l border-line pl-5 text-[14px]">
              {[...events].reverse().map((e) => (
                <li key={e.id}>
                  <span className="text-[12px] text-muted">{formatDateTime(e.created_at)} · {e.actor ?? "sistema"}{!e.visible_to_customer && " · interno"}</span>
                  <p>{e.message}</p>
                </li>
              ))}
            </ol>
            <form action={noteAction} className="mt-5 grid gap-2 border-t border-line pt-4">
              <input type="hidden" name="orderId" value={order.id} />
              <label htmlFor="note" className="admin-label">Agregar nota</label>
              <textarea id="note" name="note" rows={2} maxLength={600} className="admin-input" required />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="visible" className="check" />Visible para el cliente en el seguimiento</label>
                <SubmitButton className="btn-secondary">Guardar nota</SubmitButton>
              </div>
            </form>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card title="Cliente">
            <p className="text-[14px]">{order.first_name} {order.last_name}<br /><a href={`mailto:${order.email}`} className="link-text">{order.email}</a><br />{order.phone}</p>
            {order.document && <p className="mt-2 text-[13px] text-muted">Documento: {order.document}</p>}
            <p className="mt-2 text-[13px] text-muted">{order.customer_id ? "Cliente con cuenta" : "Compra como invitado"} · {order.marketing_opt_in ? "acepta comunicaciones" : "sin consentimiento de marketing"}</p>
            {order.customer_notes && <p className="mt-3 border-l-2 border-beige pl-3 text-[13.5px]">“{order.customer_notes}”</p>}
          </Card>
          <Card title={order.fulfillment === "pickup" ? "Retiro en tienda" : "Envío"}>
            {order.fulfillment === "pickup" ? (
              <div className="text-[14px]">
                <p>{loc?.name}</p>
                <p className="mt-2">Retira: {order.pickup_person?.name || `${order.first_name} ${order.last_name}`}{order.pickup_person?.document ? ` · CI ${order.pickup_person.document}` : ""}{order.pickup_person?.who === "other" && <Badge tone="warning">Tercero</Badge>}</p>
                {order.pickup_code && <p className="mt-2">Código: <span className="font-mono tracking-widest">{["ready_for_pickup", "picked_up"].includes(order.status) ? order.pickup_code : "se genera al marcar listo"}</span></p>}
                {order.estimated_ready && <p className="mt-2 text-muted">Estimado: {order.estimated_ready}</p>}
              </div>
            ) : (
              <div className="text-[14px]">
                <p>{order.shipping_address?.firstName} {order.shipping_address?.lastName}<br />{order.shipping_address?.street} {order.shipping_address?.number}{order.shipping_address?.apartment ? `, ap. ${order.shipping_address.apartment}` : ""}<br />{order.shipping_address?.city}, {order.shipping_address?.department} {order.shipping_address?.postalCode}</p>
                {order.shipping_address?.notes && <p className="mt-2 text-muted">{order.shipping_address.notes}</p>}
                <p className="mt-2 text-muted">{order.shipping_method === "express" ? "Envío rápido" : "Envío estándar"} · zona {order.shipping_zone}</p>
                {order.carrier && <p className="mt-2">Operador: {order.carrier}{order.tracking_number && ` · ${order.tracking_number}`}</p>}
              </div>
            )}
          </Card>
          <Card title="Facturación">
            <p className="text-[14px]">{order.billing?.type === "rut" ? <>e-Factura · {order.billing.businessName}<br />RUT {order.billing.rut}<br />{order.billing.address}</> : "e-Ticket · Consumidor final"}</p>
            <p className="mt-2 text-[12.5px] text-muted">Emisión de CFE pendiente de integración con proveedor habilitado por DGI.</p>
          </Card>
          <Card title="Pagos">
            <ul className="space-y-3 text-[13.5px]">
              {payments.map((p) => (
                <li key={p.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
                  <div className="flex justify-between gap-2"><span>{methodLabel(p.method)}{p.installments > 1 && ` · ${p.installments} cuotas`}</span><Badge tone={p.status === "approved" ? "success" : p.status === "pending" ? "warning" : "neutral"}>{PAYMENT_STATUS_LABEL[p.status]}</Badge></div>
                  <p className="text-[12px] text-muted">{formatDateTime(p.created_at)} · {p.provider === "sandbox" ? "sandbox" : p.provider}{p.provider_ref && ` · ${p.provider_ref}`}</p>
                  {p.failure_reason && <p className="text-[12px] text-error">{p.failure_reason}</p>}
                  {p.voucher_code && <p className="text-[12px]">Código de cobranza: {p.voucher_code}</p>}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-muted">El sistema nunca recibe ni guarda datos de tarjetas: el pago se completa en la pasarela.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
