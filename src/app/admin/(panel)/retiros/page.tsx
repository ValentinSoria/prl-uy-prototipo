import type { Metadata } from "next";
import Link from "next/link";
import { q } from "@/lib/server/db/client";
import { requireAdmin } from "@/lib/server/admin";
import { getSettings } from "@/lib/server/repositories/settings";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { formatDateTime } from "@/lib/utils";
import { transitionAction } from "../pedidos/actions";

export const metadata: Metadata = { title: "Retiros en tienda" };

interface Row { id: string; number: string; first_name: string; last_name: string; status: string; pickup_code: string | null; pickup_person: { name?: string; document?: string; who?: string } | null; updated_at: string; paid_at: string | null; items: number; estimated_ready: string | null; from_store: boolean }

export default async function Page(props: PageProps<"/admin/retiros">) {
  await requireAdmin("pickups", "/admin/retiros");
  const sp = await props.searchParams;
  const settings = await getSettings();
  const code = typeof sp.codigo === "string" ? sp.codigo.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) : "";
  const base = `select o.id, o.number, o.first_name, o.last_name, o.status, o.pickup_code, o.pickup_person, o.updated_at, o.paid_at, o.estimated_ready,
    (select coalesce(sum(qty),0)::int from order_items i where i.order_id = o.id) as items,
    not exists (select 1 from order_items i where i.order_id = o.id and i.location_id <> o.pickup_location_id) as from_store
    from orders o where o.fulfillment = 'pickup'`;
  const [toPrepare, ready, match] = await Promise.all([
    q<Row>(`${base} and o.status in ('paid','preparing') order by o.paid_at asc`),
    q<Row>(`${base} and o.status = 'ready_for_pickup' order by o.updated_at asc`),
    code ? q<Row>(`${base} and o.status = 'ready_for_pickup' and upper(o.pickup_code) = $1`, [code]) : Promise.resolve([] as Row[]),
  ]);
  const holdMs = settings.pickup.holdDays * 86_400_000;
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Retiros en tienda" description={`Pedidos para retirar en Boulevard Punta Carretas. Se guardan ${settings.pickup.holdDays} días desde que están listos.`} />

      <Card title="Entregar un pedido" className="mb-6">
        <form className="flex flex-wrap items-end gap-3" role="search">
          <div><label htmlFor="codigo" className="admin-label">Código de retiro</label><input id="codigo" name="codigo" defaultValue={code} className="admin-input w-48 font-mono uppercase tracking-widest" autoComplete="off" autoFocus /></div>
          <button type="submit" className="btn btn-primary btn-sm">Buscar</button>
        </form>
        {code && (match.length ? match.map((o) => (
          <form key={o.id} action={transitionAction} className="mt-5 grid gap-3 border border-success/30 bg-success-bg p-4 text-[14px]">
            <input type="hidden" name="orderId" value={o.id} />
            <input type="hidden" name="to" value="picked_up" />
            <input type="hidden" name="pickupCode" value={code} />
            <input type="hidden" name="back" value="/admin/retiros" />
            <p><strong>{o.number}</strong> · {o.items} producto(s) · <Link href={`/admin/pedidos/${o.id}`} className="link-text">ver detalle</Link></p>
            <p>Retira: <strong>{o.pickup_person?.name || `${o.first_name} ${o.last_name}`}</strong>{o.pickup_person?.document && <> · documento {o.pickup_person.document}</>}{o.pickup_person?.who === "other" && <> <Badge tone="warning">Tercero autorizado</Badge></>}</p>
            <label className="flex items-center gap-2"><input type="checkbox" name="documentChecked" className="check" required />Verifiqué el documento de identidad</label>
            <div><SubmitButton pendingText="Registrando…">Confirmar entrega</SubmitButton></div>
          </form>
        )) : <p className="mt-4 text-[14px] text-error" role="alert">No hay un pedido listo para retirar con el código {code}.</p>)}
      </Card>

      <div className="grid gap-6">
        <Card title={`A preparar (${toPrepare.length})`}>
          {toPrepare.length ? (
            <Table>
              <thead><tr><th>Pedido</th><th>Pagado</th><th>Origen</th><th /></tr></thead>
              <tbody>{toPrepare.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/admin/pedidos/${o.id}`} className="link-text font-medium">{o.number}</Link><span className="block text-[12px] text-muted">{o.first_name} {o.last_name} · {o.items} u.</span></td>
                  <td className="whitespace-nowrap text-[12.5px]">{o.paid_at ? formatDateTime(o.paid_at) : "—"}</td>
                  <td>{o.from_store ? <Badge tone="success">En tienda</Badge> : <Badge tone="warning">Desde depósito</Badge>}</td>
                  <td className="text-right">
                    <form action={transitionAction}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <input type="hidden" name="back" value="/admin/retiros" />
                      <input type="hidden" name="to" value={o.status === "paid" ? "preparing" : "ready_for_pickup"} />
                      <SubmitButton className="btn-secondary">{o.status === "paid" ? "Empezar a preparar" : "Listo para retirar"}</SubmitButton>
                    </form>
                  </td>
                </tr>
              ))}</tbody>
            </Table>
          ) : <Empty>No hay pedidos por preparar.</Empty>}
          <p className="mt-3 text-[12px] text-muted">Al marcar «Listo para retirar» se genera el código y se avisa al cliente por correo.</p>
        </Card>
        <Card title={`Esperando retiro (${ready.length})`}>
          {ready.length ? (
            <Table>
              <thead><tr><th>Pedido</th><th>Listo desde</th><th>Retira</th></tr></thead>
              <tbody>{ready.map((o) => {
                const overdue = Date.now() - new Date(o.updated_at).getTime() > holdMs;
                return (
                  <tr key={o.id}>
                    <td><Link href={`/admin/pedidos/${o.id}`} className="link-text font-medium">{o.number}</Link><span className="block text-[12px] text-muted">{o.items} u.</span></td>
                    <td className="whitespace-nowrap text-[12.5px]">{formatDateTime(o.updated_at)} {overdue && <Badge tone="error">Plazo vencido</Badge>}</td>
                    <td>{o.pickup_person?.name || `${o.first_name} ${o.last_name}`}{o.pickup_person?.who === "other" && <span className="block text-[12px] text-muted">tercero</span>}</td>
                  </tr>
                );
              })}</tbody>
            </Table>
          ) : <Empty>No hay pedidos esperando retiro.</Empty>}
        </Card>
      </div>
    </div>
  );
}
