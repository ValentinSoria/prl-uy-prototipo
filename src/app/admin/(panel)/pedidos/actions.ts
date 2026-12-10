"use server";

import { revalidatePath } from "next/cache";
import { q, q1 } from "@/lib/server/db/client";
import { actorOf, adminFor, bool, done, str } from "@/lib/server/admin";
import { approveManualPayment, transitionOrder } from "@/lib/server/services/orders";
import { audit } from "@/lib/server/repositories/settings";
import type { OrderStatus } from "@/lib/commerce/types";

const STATUSES: OrderStatus[] = ["paid", "preparing", "ready_for_pickup", "shipped", "delivered", "picked_up", "cancelled", "refunded"];

export async function transitionAction(fd: FormData) {
  const to = str(fd, "to") as OrderStatus;
  const id = str(fd, "orderId");
  const back = str(fd, "back") || `/admin/pedidos/${id}`;
  const admin = await adminFor(to === "picked_up" || to === "ready_for_pickup" ? "pickups" : "orders");
  if (!STATUSES.includes(to)) done(back, { error: "Estado inválido." });
  if ((to === "refunded" || to === "cancelled") && admin.role === "store") done(back, { error: "Las cancelaciones y reembolsos los hace Gerencia o Administración." });
  const r = await transitionOrder(id, to, actorOf(admin), {
    carrier: str(fd, "carrier"), trackingNumber: str(fd, "trackingNumber"), pickupCode: str(fd, "pickupCode"),
    documentChecked: bool(fd, "documentChecked"), reason: str(fd, "reason"),
  });
  await audit(actorOf(admin), `order_${to}`, "order", id, r.ok ? {} : { error: r.error });
  revalidatePath("/admin", "layout");
  done(back, r.ok ? { ok: "Pedido actualizado." } : { error: r.error });
}

export async function approvePaymentAction(fd: FormData) {
  const admin = await adminFor("orders");
  const id = str(fd, "orderId");
  if (admin.role === "store") done(`/admin/pedidos/${id}`, { error: "La confirmación manual de pagos la hace Gerencia o Administración." });
  const r = await approveManualPayment(id, actorOf(admin));
  await audit(actorOf(admin), "payment_manual_approve", "order", id, r.ok ? {} : { error: r.error });
  done(`/admin/pedidos/${id}`, r.ok ? { ok: "Pago confirmado manualmente." } : { error: r.error });
}

export async function noteAction(fd: FormData) {
  const admin = await adminFor("orders");
  const id = str(fd, "orderId");
  const note = str(fd, "note").slice(0, 600);
  const visible = bool(fd, "visible");
  if (!note) done(`/admin/pedidos/${id}`, { error: "Escribí la nota." });
  const o = await q1("select 1 from orders where id = $1", [id]);
  if (!o) done("/admin/pedidos", { error: "Pedido inexistente." });
  await q("insert into order_events (order_id, type, message, actor, visible_to_customer) values ($1,'note',$2,$3,$4)", [id, note, actorOf(admin), visible]);
  done(`/admin/pedidos/${id}`, { ok: visible ? "Nota agregada (visible para el cliente)." : "Nota interna agregada." });
}

export async function resendAction(fd: FormData) {
  const admin = await adminFor("orders");
  const id = str(fd, "orderId");
  const o = await q1<{ number: string; email: string; first_name: string; access_token: string }>("select number, email, first_name, access_token from orders where id = $1", [id]);
  if (!o) done("/admin/pedidos", { error: "Pedido inexistente." });
  const { sendEmail } = await import("@/lib/server/services/notifications");
  await sendEmail(o.email, `Tu pedido ${o.number}`, "order_confirmed", [`Hola, ${o.first_name}:`, "", `Podés ver el estado de tu pedido ${o.number} en este enlace:`, `${process.env.SITE_URL ?? "http://localhost:3000"}/pedidos/${o.access_token}`], { orderNumber: o.number, resent: true });
  await audit(actorOf(admin), "order_resend_link", "order", id);
  done(`/admin/pedidos/${id}`, { ok: "Reenviamos el enlace de seguimiento al cliente." });
}
