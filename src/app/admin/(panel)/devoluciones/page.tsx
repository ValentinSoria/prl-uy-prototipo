import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { q } from "@/lib/server/db/client";
import { actorOf, adminFor, done, requireAdmin, str } from "@/lib/server/admin";
import { listLocations, audit } from "@/lib/server/repositories/settings";
import { updateReturnRequest, type ReturnStatus } from "@/lib/server/services/orders";
import { Badge, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Cambios y devoluciones" };

const KIND: Record<string, string> = { exchange: "Cambio", return: "Devolución", withdrawal: "Arrepentimiento" };
const STATUS: Record<string, { label: string; tone: "warning" | "info" | "success" | "neutral" }> = {
  requested: { label: "Recibida", tone: "warning" }, approved: { label: "Aprobada", tone: "info" }, received: { label: "Producto recibido", tone: "info" },
  completed: { label: "Finalizada", tone: "success" }, rejected: { label: "Rechazada", tone: "neutral" },
};
const NEXT: Record<string, { to: ReturnStatus; label: string }[]> = {
  requested: [{ to: "approved", label: "Aprobar" }, { to: "rejected", label: "Rechazar" }],
  approved: [{ to: "received", label: "Registrar producto recibido" }, { to: "rejected", label: "Rechazar" }],
  received: [{ to: "completed", label: "Finalizar" }],
};

async function updateAction(fd: FormData) {
  "use server";
  const admin = await adminFor("returns");
  const to = str(fd, "to") as ReturnStatus;
  if (to === "completed" && admin.role === "store") done("/admin/devoluciones", { error: "La finalización con reembolso la hace Gerencia o Administración." });
  const r = await updateReturnRequest(str(fd, "id"), to, actorOf(admin), { resolution: str(fd, "resolution") || undefined, restockLocationId: str(fd, "location") || undefined });
  await audit(actorOf(admin), `return_${to}`, "return_request", str(fd, "id"), r.ok ? {} : { error: r.error });
  revalidatePath("/admin", "layout");
  done("/admin/devoluciones", r.ok ? { ok: "Solicitud actualizada." } : { error: r.error });
}

export default async function Page(props: PageProps<"/admin/devoluciones">) {
  await requireAdmin("returns", "/admin/devoluciones");
  const sp = await props.searchParams;
  const all = sp.ver === "todas";
  const [rows, locations] = await Promise.all([
    q<{ id: string; number: string; order_id: string | null; order_number: string; kind: string; status: string; items: { name?: string; sku?: string; qty: number; exchangeFor?: string }[]; reason: string | null; resolution: string | null; contact_email: string; created_at: string }>(
      `select * from return_requests ${all ? "" : "where status in ('requested','approved','received')"} order by created_at desc limit 200`),
    listLocations(true),
  ]);
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Cambios y devoluciones" description="Solicitudes iniciadas por clientes desde la web (cambio, devolución o botón de arrepentimiento)."
        actions={<Link href={all ? "/admin/devoluciones" : "/admin/devoluciones?ver=todas"} className="btn btn-secondary btn-sm">{all ? "Ver solo abiertas" : "Ver todas"}</Link>} />
      {rows.length ? (
        <Table>
          <thead><tr><th>Solicitud</th><th>Tipo</th><th>Productos</th><th>Estado</th><th>Acción</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap"><span className="font-medium">{r.number}</span><span className="block text-[12px] text-muted">{formatDateTime(r.created_at)}</span>
                {r.order_id ? <Link href={`/admin/pedidos/${r.order_id}`} className="link-text text-[12.5px]">{r.order_number}</Link> : r.order_number}
                <span className="block text-[12px] text-muted">{r.contact_email}</span></td>
              <td>{r.kind === "withdrawal" ? <Badge tone="warning">{KIND[r.kind]}</Badge> : KIND[r.kind]}</td>
              <td className="text-[13px]">
                <ul>{r.items.map((i, n) => <li key={n}>{i.qty} × {i.name ?? i.sku}{i.exchangeFor && <span className="text-muted"> → {i.exchangeFor}</span>}</li>)}</ul>
                {r.reason && <p className="mt-1 text-[12.5px] text-muted">“{r.reason}”</p>}
                {r.resolution && <p className="mt-1 text-[12.5px]">Resolución: {r.resolution}</p>}
              </td>
              <td><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></td>
              <td className="min-w-64">
                {(NEXT[r.status] ?? []).map((n) => (
                  <form key={n.to} action={updateAction} className="mb-2 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="to" value={n.to} />
                    {n.to === "received" && (
                      <select name="location" aria-label="Reingresar stock en" className="admin-input w-auto" defaultValue={locations[0]?.id}>
                        {locations.map((l) => <option key={l.id} value={l.id}>Reingresar en {l.name}</option>)}
                        <option value="">No reingresar (producto dañado)</option>
                      </select>
                    )}
                    {(n.to === "rejected" || n.to === "completed") && <input name="resolution" aria-label="Resolución" placeholder={n.to === "rejected" ? "Motivo del rechazo" : "Resolución (opcional)"} className="admin-input w-48" required={n.to === "rejected"} maxLength={300} />}
                    <SubmitButton className={n.to === "rejected" ? "btn-danger" : "btn-secondary"} confirm={n.to === "completed" && r.kind !== "exchange" ? "Al finalizar se registra el reembolso del pedido. ¿Continuar?" : undefined}>{n.label}</SubmitButton>
                  </form>
                ))}
              </td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty>No hay solicitudes {all ? "" : "abiertas"}.</Empty>}
      <p className="mt-4 text-[12.5px] text-muted">El reembolso se registra en el sistema. La devolución efectiva del dinero se gestiona en la pasarela o el banco (integración pendiente).</p>
    </div>
  );
}
