import type { Metadata } from "next";
import Link from "next/link";
import { q } from "@/lib/server/db/client";
import { AccountShell, requireCustomer } from "@/components/account/AccountShell";
import { ORDER_SUMMARY_SQL, OrderList, type OrderSummary } from "@/components/account/OrderList";
import { IconCheck } from "@/components/ui/icons";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false } };

const RETURN_STATUS: Record<string, string> = { requested: "Recibida", approved: "Aprobada", rejected: "No aprobada", received: "Producto recibido", completed: "Finalizada" };
const RETURN_KIND: Record<string, string> = { withdrawal: "Arrepentimiento", exchange: "Cambio", return: "Devolución" };

export default async function Page(props: PageProps<"/cuenta">) {
  const c = await requireCustomer("/cuenta");
  const sp = await props.searchParams;
  const [orders, addresses, returns] = await Promise.all([
    q<OrderSummary>(`${ORDER_SUMMARY_SQL} limit 3`, [c.id]),
    q<{ n: number }>("select count(*)::int as n from customer_addresses where customer_id = $1", [c.id]),
    q<{ number: string; kind: string; status: string; created_at: string; order_number: string }>(
      "select r.number, r.kind, r.status, r.created_at, o.number as order_number from return_requests r join orders o on o.id = r.order_id where o.customer_id = $1 order by r.created_at desc limit 5", [c.id]),
  ]);
  return (
    <AccountShell active="/cuenta" title={`Hola, ${c.first_name ?? ""}`}>
      {sp.restablecida && <p className="mt-6 flex gap-2 border border-success/30 bg-success-bg p-3 text-[14px] text-success" role="status"><IconCheck size={18} />Actualizamos tu contraseña.</p>}
      <p className="mt-3 text-ink-soft">Cliente desde {formatDate(c.created_at)} · {c.email}</p>

      <section className="mt-10" aria-labelledby="ultimos">
        <div className="flex items-baseline justify-between"><h2 id="ultimos" className="label-caps">Últimos pedidos</h2>{orders.length > 0 && <Link href="/cuenta/pedidos" className="link-text text-[13px]">Ver todos</Link>}</div>
        <div className="mt-4">
          {orders.length ? <OrderList orders={orders} /> : (
            <div className="border border-line bg-paper p-6 text-[14px] text-ink-soft">Todavía no hiciste pedidos con esta cuenta. <Link href="/novedades" className="link-text text-ink">Ver novedades</Link></div>
          )}
        </div>
      </section>

      {returns.length > 0 && (
        <section className="mt-10" aria-labelledby="solicitudes">
          <h2 id="solicitudes" className="label-caps">Cambios y devoluciones</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line text-[14px]">
            {returns.map((r) => <li key={r.number} className="flex flex-wrap justify-between gap-2 py-4"><span>{RETURN_KIND[r.kind]} · {r.number} · pedido {r.order_number}</span><span className="text-muted">{RETURN_STATUS[r.status] ?? r.status} · {formatDate(r.created_at)}</span></li>)}
          </ul>
        </section>
      )}

      <section className="mt-10 grid gap-4 sm:grid-cols-3" aria-label="Accesos">
        <Link href="/cuenta/direcciones" className="border border-line p-5 transition-colors hover:border-ink"><span className="label-caps">Direcciones</span><span className="mt-2 block text-[14px] text-ink-soft">{addresses[0].n ? `${addresses[0].n} guardada${addresses[0].n > 1 ? "s" : ""}` : "Agregá una dirección de envío"}</span></Link>
        <Link href="/cuenta/datos" className="border border-line p-5 transition-colors hover:border-ink"><span className="label-caps">Datos y preferencias</span><span className="mt-2 block text-[14px] text-ink-soft">Nombre, celular, contraseña y comunicaciones</span></Link>
        <Link href="/favoritos" className="border border-line p-5 transition-colors hover:border-ink"><span className="label-caps">Favoritos</span><span className="mt-2 block text-[14px] text-ink-soft">Sincronizados con tu cuenta</span></Link>
      </section>
    </AccountShell>
  );
}
