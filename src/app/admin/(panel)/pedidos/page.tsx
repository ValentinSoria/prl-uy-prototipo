import type { Metadata } from "next";
import Link from "next/link";
import { q, q1 } from "@/lib/server/db/client";
import { requireAdmin } from "@/lib/server/admin";
import { Badge, Empty, Flash, ORDER_TONE, PageHeader, Pager, Table } from "@/components/admin/ui";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/commerce/rules";
import type { OrderStatus, PaymentStatus } from "@/lib/commerce/types";
import { cx, formatDateTime, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Pedidos" };

const FILTERS: { id: string; label: string; sql: string }[] = [
  { id: "", label: "Todos", sql: "true" },
  { id: "preparar", label: "A preparar", sql: "status in ('paid','preparing')" },
  { id: "pending_payment", label: "Esperando pago", sql: "status = 'pending_payment'" },
  { id: "ready_for_pickup", label: "Listos para retirar", sql: "status = 'ready_for_pickup'" },
  { id: "shipped", label: "En camino", sql: "status = 'shipped'" },
  { id: "completados", label: "Completados", sql: "status in ('delivered','picked_up')" },
  { id: "cancelados", label: "Cancelados y reembolsados", sql: "status in ('cancelled','refunded')" },
];
const PER = 25;

function qs(p: Record<string, string>) {
  const clean = Object.fromEntries(Object.entries(p).filter(([, v]) => v));
  const s = new URLSearchParams(clean).toString();
  return s ? `?${s}` : "";
}

export default async function Page(props: PageProps<"/admin/pedidos">) {
  await requireAdmin("orders", "/admin/pedidos");
  const sp = await props.searchParams;
  const estado = typeof sp.estado === "string" ? sp.estado : "";
  const f = FILTERS.find((x) => x.id === estado) ?? FILTERS[0];
  const entrega = sp.entrega === "pickup" || sp.entrega === "shipping" ? sp.entrega : "";
  const term = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const page = Math.max(1, Math.min(200, Number(sp.pagina) || 1));
  const where = [f.sql];
  const params: unknown[] = [];
  if (entrega) {
    params.push(entrega);
    where.push("fulfillment = $" + params.length);
  }
  if (term) {
    params.push("%" + term.toLowerCase() + "%");
    const n = "$" + params.length;
    where.push(`(lower(number) like ${n} or lower(email) like ${n} or lower(first_name || ' ' || last_name) like ${n})`);
  }
  const w = where.join(" and ");
  const [rows, count] = await Promise.all([
    q<{ id: string; number: string; first_name: string; last_name: string; email: string; status: OrderStatus; payment_status: PaymentStatus; payment_method: string | null; total: number; fulfillment: string; created_at: string; is_demo: boolean; items: number }>(
      `select o.id, o.number, o.first_name, o.last_name, o.email, o.status, o.payment_status, o.payment_method, o.total, o.fulfillment, o.created_at, o.is_demo,
        (select coalesce(sum(qty),0)::int from order_items i where i.order_id = o.id) as items
       from orders o where ${w} order by o.created_at desc limit ${PER} offset ${(page - 1) * PER}`, params),
    q1<{ n: number }>(`select count(*)::int as n from orders where ${w}`, params),
  ]);
  const base = "/admin/pedidos" + qs({ estado, entrega, q: term });
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Pedidos" description={`${count?.n ?? 0} pedido(s) en esta vista.`}
        actions={<a href="/admin/exportar/pedidos" className="btn btn-secondary btn-sm">Exportar CSV</a>} />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
        {FILTERS.map((x) => (
          <Link key={x.id} href={"/admin/pedidos" + qs({ estado: x.id, entrega, q: term })}
            aria-current={x.id === f.id ? "true" : undefined}
            className={cx("border px-3 py-1.5 text-[13px]", x.id === f.id ? "border-navy-900 bg-navy-900 text-ivory" : "border-line hover:border-ink")}>{x.label}</Link>
        ))}
      </div>
      <form className="mb-6 flex flex-wrap items-end gap-3" role="search">
        {estado && <input type="hidden" name="estado" value={estado} />}
        <div className="w-72"><label htmlFor="q" className="admin-label">Buscar</label><input id="q" name="q" defaultValue={term} placeholder="Número, correo o nombre" className="admin-input" /></div>
        <div>
          <label htmlFor="entrega" className="admin-label">Entrega</label>
          <select id="entrega" name="entrega" defaultValue={entrega} className="admin-input"><option value="">Todas</option><option value="pickup">Retiro en tienda</option><option value="shipping">Envío</option></select>
        </div>
        <button type="submit" className="btn btn-secondary btn-sm">Aplicar</button>
        {(term || entrega) && <Link href={"/admin/pedidos" + qs({ estado })} className="link-text text-[13px]">Limpiar</Link>}
      </form>
      {rows.length ? (
        <Table>
          <thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Entrega</th><th>Estado</th><th>Pago</th><th className="text-right">Total</th></tr></thead>
          <tbody>{rows.map((o) => (
            <tr key={o.id}>
              <td><Link href={`/admin/pedidos/${o.id}`} className="link-text font-medium">{o.number}</Link>{o.is_demo && <span className="ml-2 text-[11px] text-muted">demo</span>}</td>
              <td className="whitespace-nowrap text-muted">{formatDateTime(o.created_at)}</td>
              <td>{o.first_name} {o.last_name}<span className="block text-[12px] text-muted">{o.email}</span></td>
              <td>{o.fulfillment === "pickup" ? "Retiro" : "Envío"} · {o.items} u.</td>
              <td><Badge tone={ORDER_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge></td>
              <td className="text-[12.5px]">{PAYMENT_STATUS_LABEL[o.payment_status]}<span className="block text-muted">{o.payment_method}</span></td>
              <td className="text-right tabular">{formatPrice(o.total)}</td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty>No hay pedidos con esos filtros.</Empty>}
      <Pager page={page} pages={Math.ceil((count?.n ?? 0) / PER)} base={base} />
    </div>
  );
}
