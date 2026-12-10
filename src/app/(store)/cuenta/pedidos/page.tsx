import type { Metadata } from "next";
import Link from "next/link";
import { q } from "@/lib/server/db/client";
import { AccountShell, requireCustomer } from "@/components/account/AccountShell";
import { ORDER_SUMMARY_SQL, OrderList, type OrderSummary } from "@/components/account/OrderList";

export const metadata: Metadata = { title: "Mis pedidos", robots: { index: false } };

export default async function Page() {
  const c = await requireCustomer("/cuenta/pedidos");
  const orders = await q<OrderSummary>(`${ORDER_SUMMARY_SQL} limit 100`, [c.id]);
  return (
    <AccountShell active="/cuenta/pedidos" title="Mis pedidos" crumb="Pedidos">
      <div className="mt-8">
        {orders.length ? <OrderList orders={orders} /> : <div className="border border-line bg-paper p-6 text-[14px] text-ink-soft">Todavía no hiciste pedidos con esta cuenta.</div>}
      </div>
      <p className="mt-6 text-[13px] text-muted">¿Compraste como invitado? Esos pedidos no se asocian a la cuenta automáticamente. Podés consultarlos en <Link href="/pedidos/seguimiento" className="link-text">Seguimiento de pedido</Link>.</p>
    </AccountShell>
  );
}
