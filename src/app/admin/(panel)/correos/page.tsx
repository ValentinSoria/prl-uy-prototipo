import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/server/admin";
import { q, q1 } from "@/lib/server/db/client";
import { Badge, Card, Empty, PageHeader, Pager, Table } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Correos enviados" };

const TEMPLATE: Record<string, string> = {
  order_confirmed: "Pedido confirmado", payment_pending: "Pago pendiente", payment_rejected: "Pago rechazado", ready_for_pickup: "Listo para retirar",
  shipped: "Pedido enviado", delivered: "Pedido entregado", picked_up: "Pedido retirado", order_cancelled: "Pedido cancelado", refunded: "Reembolso",
  return_requested: "Solicitud de cambio o devolución", withdrawal_received: "Arrepentimiento recibido", password_reset: "Restablecer contraseña",
  restock_available: "Aviso de reposición", contact_received: "Consulta recibida", newsletter_welcome: "Alta en novedades", account_created: "Cuenta creada",
  admin_user_created: "Alta en el panel",
};
const PER = 30;

export default async function Page({ searchParams }: PageProps<"/admin/correos">) {
  await requireAdmin("emails", "/admin/correos");
  const sp = await searchParams;
  const term = typeof sp.q === "string" ? sp.q.trim().toLowerCase().slice(0, 80) : "";
  const tpl = typeof sp.tipo === "string" ? sp.tipo : "";
  const page = Math.max(1, Math.min(500, Number(sp.pagina) || 1));
  const viewId = typeof sp.ver === "string" && /^\d+$/.test(sp.ver) ? sp.ver : null;
  const where: string[] = [], params: unknown[] = [];
  if (term) { params.push(`%${term}%`); where.push(`(lower(to_email) like $${params.length} or lower(subject) like $${params.length})`); }
  if (tpl) { params.push(tpl); where.push(`template = $${params.length}`); }
  const w = where.length ? `where ${where.join(" and ")}` : "";
  const [rows, total, templates, view] = await Promise.all([
    q<{ id: number; to_email: string; subject: string; template: string; provider: string; created_at: string; sent_at: string | null }>(
      `select id, to_email, subject, template, provider, created_at, sent_at from email_outbox ${w} order by id desc limit ${PER} offset ${(page - 1) * PER}`, params),
    q1<{ n: number }>(`select count(*)::int as n from email_outbox ${w}`, params),
    q<{ template: string; n: number }>("select template, count(*)::int as n from email_outbox group by template order by template"),
    viewId ? q1<{ id: number; to_email: string; subject: string; body_text: string; created_at: string; template: string }>("select id, to_email, subject, body_text, created_at, template from email_outbox where id = $1", [viewId]) : null,
  ]);
  const pages = Math.max(1, Math.ceil((total?.n ?? 0) / PER));
  const base = `/admin/correos?${new URLSearchParams({ ...(term ? { q: term } : {}), ...(tpl ? { tipo: tpl } : {}) })}`;
  return (
    <div className="max-w-6xl">
      <PageHeader title="Correos enviados" description="Notificaciones automáticas a clientes y al equipo." />
      <p className="mb-6 border border-warning/30 bg-warning-bg p-3 text-[13.5px] text-warning">Modo demostración: los correos no salen a internet. Quedan en esta bandeja hasta conectar un proveedor de envío (pendiente de integración, nivel C).</p>
      {view && (
        <Card title={view.subject} className="mb-6" actions={<Link href={base} className="link-text text-[13px]">Cerrar</Link>}>
          <p className="text-[13px] text-muted">Para {view.to_email} · {formatDateTime(view.created_at)} · {TEMPLATE[view.template] ?? view.template}</p>
          <pre className="mt-4 whitespace-pre-wrap border-t border-line pt-4 font-sans text-[14px] leading-relaxed">{view.body_text}</pre>
        </Card>
      )}
      <form className="mb-4 flex flex-wrap items-end gap-3" action="/admin/correos">
        <div><label htmlFor="q" className="admin-label">Buscar</label><input id="q" name="q" defaultValue={term} placeholder="Correo o asunto" className="admin-input w-64" /></div>
        <div><label htmlFor="tipo" className="admin-label">Tipo</label>
          <select id="tipo" name="tipo" defaultValue={tpl} className="admin-input w-60"><option value="">Todos</option>{templates.map((t) => <option key={t.template} value={t.template}>{TEMPLATE[t.template] ?? t.template} ({t.n})</option>)}</select></div>
        <button type="submit" className="btn btn-secondary btn-sm">Filtrar</button>
      </form>
      {!rows.length ? <Empty>No hay correos con esos filtros.</Empty> : (
        <Table>
          <thead><tr><th>Fecha</th><th>Para</th><th>Asunto</th><th>Tipo</th><th>Estado</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-[13px] text-muted">{formatDateTime(r.created_at)}</td>
                <td className="text-[13px]">{r.to_email}</td>
                <td><Link href={`${base}${base.endsWith("?") ? "" : "&"}ver=${r.id}${page > 1 ? `&pagina=${page}` : ""}`} className="link-text">{r.subject}</Link></td>
                <td className="text-[13px]">{TEMPLATE[r.template] ?? r.template}</td>
                <td>{r.sent_at ? <Badge tone="success">Enviado</Badge> : <Badge tone="warning">{r.provider === "outbox" ? "En bandeja (demo)" : "Pendiente"}</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pager page={page} pages={pages} base={base} />
    </div>
  );
}
