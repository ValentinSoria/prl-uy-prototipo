import type { Metadata } from "next";
import Link from "next/link";
import { q, q1 } from "@/lib/server/db/client";
import { requireAdmin } from "@/lib/server/admin";
import { getSettings } from "@/lib/server/repositories/settings";
import { Badge, Card, Flash, PageHeader, Stat, Table } from "@/components/admin/ui";
import { DailySalesChart } from "@/components/admin/DailySalesChart";
import { ORDER_STATUS_LABEL } from "@/lib/commerce/rules";
import type { OrderStatus } from "@/lib/commerce/types";
import { cx, formatPrice, formatShortDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Resumen" };

const PERIODS = [7, 30, 90] as const;

export default async function Dashboard(props: PageProps<"/admin">) {
  await requireAdmin("dashboard");
  const sp = await props.searchParams;
  const days = PERIODS.includes(Number(sp.dias) as 7) ? Number(sp.dias) : 30;
  const includeDemo = sp.demo !== "0";
  const demoSql = includeDemo ? "" : "and not is_demo";
  const [sales, ops, byMethod, byFulfillment, top, daily, stock, misc, demoCount, settings] = await Promise.all([
    q1<{ revenue: number; orders: number; units: number }>(`select coalesce(sum(total),0)::int as revenue, count(*)::int as orders,
      coalesce((select sum(qty) from order_items i join orders o2 on o2.id = i.order_id where o2.paid_at >= now() - make_interval(days => $1) and o2.status not in ('cancelled','refunded','pending_payment') ${demoSql.replace("is_demo", "o2.is_demo")}),0)::int as units
      from orders where paid_at >= now() - make_interval(days => $1) and status not in ('cancelled','refunded','pending_payment') ${demoSql}`, [days]),
    q1<{ pending: number; toprep: number; ready: number; shipped: number; cancelled: number }>(`select
      count(*) filter (where status = 'pending_payment')::int as pending,
      count(*) filter (where status in ('paid','preparing'))::int as toprep,
      count(*) filter (where status = 'ready_for_pickup')::int as ready,
      count(*) filter (where status = 'shipped')::int as shipped,
      count(*) filter (where status = 'cancelled' and created_at >= now() - make_interval(days => $1))::int as cancelled
      from orders where true ${demoSql}`, [days]),
    q<{ method: string; n: number; total: number }>(`select payment_method as method, count(*)::int as n, sum(total)::int as total from orders
      where paid_at >= now() - make_interval(days => $1) and status not in ('cancelled','refunded','pending_payment') ${demoSql} group by 1 order by 2 desc`, [days]),
    q<{ fulfillment: string; n: number }>(`select fulfillment, count(*)::int as n from orders where paid_at >= now() - make_interval(days => $1) and status not in ('cancelled','refunded','pending_payment') ${demoSql} group by 1`, [days]),
    q<{ name: string; product_id: string; dept: string | null; units: number; total: number }>(`select i.name, i.product_id, (select department from products where id = i.product_id) as dept, sum(i.qty)::int as units, sum(i.line_total)::int as total from order_items i join orders o on o.id = i.order_id
      where o.paid_at >= now() - make_interval(days => $1) and o.status not in ('cancelled','refunded','pending_payment') ${demoSql.replace("is_demo", "o.is_demo")} group by 1,2 order by 4 desc, 5 desc limit 5`, [days]),
    q<{ d: string; total: number; orders: number }>(`select to_char(g.d, 'YYYY-MM-DD') as d, coalesce(sum(o.total),0)::int as total, count(o.id)::int as orders
      from generate_series((now() at time zone 'America/Montevideo')::date - ($1::int - 1), (now() at time zone 'America/Montevideo')::date, interval '1 day') g(d)
      left join orders o on (o.paid_at at time zone 'America/Montevideo')::date = g.d::date and o.status not in ('cancelled','refunded','pending_payment') ${demoSql.replace("is_demo", "o.is_demo")}
      group by g.d order by g.d`, [Math.min(days, 30)]),
    q1<{ low: number; out: number }>(`with a as (select v.id, coalesce(sum(greatest(i.on_hand - i.reserved,0)),0) as av, min(i.low_stock_threshold) as th
      from variants v join products p on p.id = v.product_id and p.status = 'active' left join inventory i on i.variant_id = v.id where v.active group by v.id)
      select count(*) filter (where av > 0 and av <= th)::int as low, count(*) filter (where av = 0)::int as out from a`),
    q1<{ returns: number; restock: number; subscribers: number; messages: number }>(`select
      (select count(*)::int from return_requests where status in ('requested','approved','received')) as returns,
      (select count(*)::int from restock_requests where notified_at is null) as restock,
      (select count(*)::int from newsletter_subscribers) as subscribers,
      (select count(*)::int from contact_messages where status = 'new') as messages`),
    q1<{ n: number }>("select count(*)::int as n from orders where is_demo"),
    getSettings(),
  ]);
  const aov = sales && sales.orders ? Math.round(sales.revenue / sales.orders) : 0;
  const totalF = byFulfillment.reduce((a, b) => a + b.n, 0);
  const pickupShare = totalF ? Math.round(((byFulfillment.find((f) => f.fulfillment === "pickup")?.n ?? 0) / totalF) * 100) : 0;
  const methodLabel = (id: string) => settings.payments.methods.find((m) => m.id === id)?.label ?? id;
  const link = (p: Record<string, string>) => `/admin?${new URLSearchParams({ dias: String(days), demo: includeDemo ? "1" : "0", ...p })}`;

  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Resumen" description="Métricas calculadas en tiempo real a partir de los pedidos registrados en el sistema."
        actions={<>
          <div className="flex border border-line" role="group" aria-label="Período">
            {PERIODS.map((p) => <Link key={p} href={link({ dias: String(p) })} aria-current={p === days ? "true" : undefined} className={cx("px-3 py-1.5 text-[13px]", p === days ? "bg-navy-900 text-ivory" : "hover:bg-cream")}>{p} días</Link>)}
          </div>
          <Link href={link({ demo: includeDemo ? "0" : "1" })} className="btn btn-secondary btn-sm">{includeDemo ? "Excluir pedidos de demostración" : "Incluir pedidos de demostración"}</Link>
        </>} />
      {includeDemo && (demoCount?.n ?? 0) > 0 && (
        <p className="mb-6 border border-warning/30 bg-warning-bg p-3 text-[13px] text-warning">Las cifras incluyen {demoCount!.n} pedidos de demostración generados para el prototipo. No son ventas reales.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={`Ventas pagadas · ${days} días`} value={formatPrice(sales?.revenue ?? 0)} hint="IVA incluido · sin cancelados ni reembolsados" />
        <Stat label="Pedidos pagados" value={sales?.orders ?? 0} hint={`${sales?.units ?? 0} unidades`} />
        <Stat label="Ticket promedio" value={formatPrice(aov)} />
        <Stat label="Retiro en tienda" value={`${pickupShare} %`} hint="de los pedidos pagados" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="A preparar" value={ops?.toprep ?? 0} href="/admin/pedidos?estado=preparar" />
        <Stat label="Listos para retirar" value={ops?.ready ?? 0} href="/admin/retiros" />
        <Stat label="En camino" value={ops?.shipped ?? 0} href="/admin/pedidos?estado=shipped" />
        <Stat label="Esperando pago" value={ops?.pending ?? 0} href="/admin/pedidos?estado=pending_payment" />
        <Stat label="Cambios abiertos" value={misc?.returns ?? 0} href="/admin/devoluciones" />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        <Card title={`Ventas pagadas por día · últimos ${Math.min(days, 30)} días (UYU)`} className="xl:col-span-2">
          <DailySalesChart days={daily.map((d) => ({ date: d.d, label: formatShortDate(`${d.d}T12:00:00`), total: d.total, orders: d.orders }))} />
          {includeDemo && <p className="mt-2 text-[12px] text-muted">Incluye pedidos de demostración.</p>}
        </Card>
        <Card title="Alertas">
          <ul className="space-y-3 text-[14px]">
            <li className="flex justify-between gap-3"><Link href="/admin/inventario?filtro=bajo" className="link-text">Variantes con stock bajo</Link><Badge tone={stock?.low ? "warning" : "neutral"}>{stock?.low ?? 0}</Badge></li>
            <li className="flex justify-between gap-3"><Link href="/admin/inventario?filtro=sin" className="link-text">Variantes sin stock</Link><Badge tone={stock?.out ? "error" : "neutral"}>{stock?.out ?? 0}</Badge></li>
            <li className="flex justify-between gap-3"><Link href="/admin/inventario?filtro=avisos" className="link-text">Avisos de reposición pendientes</Link><Badge>{misc?.restock ?? 0}</Badge></li>
            <li className="flex justify-between gap-3"><Link href="/admin/consultas" className="link-text">Consultas sin responder</Link><Badge tone={misc?.messages ? "warning" : "neutral"}>{misc?.messages ?? 0}</Badge></li>
            <li className="flex justify-between gap-3"><span>Cancelados en el período</span><Badge>{ops?.cancelled ?? 0}</Badge></li>
            <li className="flex justify-between gap-3"><span>Suscriptores al newsletter</span><Badge>{misc?.subscribers ?? 0}</Badge></li>
          </ul>
          <p className="mt-5 border-t border-line pt-3 text-[12px] text-muted">La tasa de conversión y el tráfico requieren analítica web (GA4) con consentimiento: no se calculan en el prototipo.</p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Productos más vendidos">
          {top.length ? (
            <Table>
              <thead><tr><th>Producto</th><th className="text-right">Unidades</th><th className="text-right">Ventas</th></tr></thead>
              <tbody>{top.map((t) => <tr key={t.product_id + t.name}><td><Link href={`/admin/productos/${t.product_id}`} className="link-text">{t.name}</Link>{t.dept && <span className="text-[12px] text-muted"> · {t.dept === "hombre" ? "Hombre" : t.dept === "mujer" ? "Mujer" : "Accesorios"}</span>}</td><td className="text-right tabular">{t.units}</td><td className="text-right tabular">{formatPrice(t.total)}</td></tr>)}</tbody>
            </Table>
          ) : <p className="text-[14px] text-muted">Sin ventas en el período.</p>}
        </Card>
        <Card title="Medios de pago">
          {byMethod.length ? (
            <Table>
              <thead><tr><th>Medio</th><th className="text-right">Pedidos</th><th className="text-right">Monto</th></tr></thead>
              <tbody>{byMethod.map((m) => <tr key={m.method}><td>{methodLabel(m.method)}</td><td className="text-right tabular">{m.n}</td><td className="text-right tabular">{formatPrice(m.total)}</td></tr>)}</tbody>
            </Table>
          ) : <p className="text-[14px] text-muted">Sin pagos en el período.</p>}
        </Card>
      </div>
      <RecentOrders demoSql={demoSql} />
    </div>
  );
}

async function RecentOrders({ demoSql }: { demoSql: string }) {
  const rows = await q<{ id: string; number: string; first_name: string; last_name: string; status: OrderStatus; total: number; fulfillment: string; created_at: string; is_demo: boolean }>(
    `select id, number, first_name, last_name, status, total, fulfillment, created_at, is_demo from orders where true ${demoSql} order by created_at desc limit 8`);
  return (
    <Card title="Últimos pedidos" className="mt-6" actions={<Link href="/admin/pedidos" className="link-text text-[13px]">Ver todos</Link>}>
      <Table>
        <thead><tr><th>Pedido</th><th>Cliente</th><th>Entrega</th><th>Estado</th><th className="text-right">Total</th></tr></thead>
        <tbody>{rows.map((o) => (
          <tr key={o.id}>
            <td><Link href={`/admin/pedidos/${o.id}`} className="link-text font-medium">{o.number}</Link>{o.is_demo && <span className="ml-2 text-[11px] text-muted">demo</span>}<span className="block text-[12px] text-muted">{formatShortDate(o.created_at)}</span></td>
            <td>{o.first_name} {o.last_name}</td>
            <td>{o.fulfillment === "pickup" ? "Retiro" : "Envío"}</td>
            <td><Badge tone={o.status === "pending_payment" ? "warning" : ["delivered", "picked_up"].includes(o.status) ? "success" : ["cancelled", "refunded"].includes(o.status) ? "neutral" : "info"}>{ORDER_STATUS_LABEL[o.status]}</Badge></td>
            <td className="text-right tabular">{formatPrice(o.total)}</td>
          </tr>
        ))}</tbody>
      </Table>
    </Card>
  );
}
