import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { q } from "@/lib/server/db/client";
import { actorOf, adminFor, done, int, requireAdmin, str } from "@/lib/server/admin";
import { audit } from "@/lib/server/repositories/settings";
import { Badge, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Consultas" };

const TOPIC: Record<string, string> = { pedido: "Pedido", producto: "Producto o talle", cambios: "Cambios", tienda: "Tienda", datos: "Datos personales", otro: "Otro" };

async function statusAction(fd: FormData) {
  "use server";
  const admin = await adminFor("orders");
  const status = str(fd, "status");
  if (!["new", "answered", "closed"].includes(status)) done("/admin/consultas", { error: "Estado inválido." });
  await q("update contact_messages set status = $2 where id = $1", [int(fd, "id"), status]);
  await audit(actorOf(admin), "contact_status", "contact_message", String(int(fd, "id")), { status });
  revalidatePath("/admin", "layout");
  done("/admin/consultas", { ok: "Consulta actualizada." });
}

export default async function Page(props: PageProps<"/admin/consultas">) {
  await requireAdmin("orders", "/admin/consultas");
  const sp = await props.searchParams;
  const all = sp.ver === "todas";
  const rows = await q<{ id: number; name: string; email: string; phone: string | null; topic: string; order_number: string | null; message: string; status: string; created_at: string }>(
    `select * from contact_messages ${all ? "" : "where status = 'new'"} order by created_at desc limit 200`);
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Consultas" description="Mensajes enviados desde el formulario de contacto. Respondé desde tu correo y marcá la consulta como respondida."
        actions={<Link href={all ? "/admin/consultas" : "/admin/consultas?ver=todas"} className="btn btn-secondary btn-sm">{all ? "Ver solo nuevas" : "Ver todas"}</Link>} />
      {rows.length ? (
        <Table>
          <thead><tr><th>#</th><th>Cliente</th><th>Motivo</th><th>Mensaje</th><th>Estado</th></tr></thead>
          <tbody>{rows.map((m) => (
            <tr key={m.id}>
              <td className="whitespace-nowrap">{m.id}<span className="block text-[12px] text-muted">{formatDateTime(m.created_at)}</span></td>
              <td>{m.name}<a href={`mailto:${m.email}?subject=${encodeURIComponent(`Tu consulta #${m.id}`)}`} className="link-text block text-[12.5px]">{m.email}</a>{m.phone && <span className="block text-[12px] text-muted">{m.phone}</span>}</td>
              <td>{m.topic === "datos" ? <Badge tone="warning">{TOPIC[m.topic]}</Badge> : TOPIC[m.topic] ?? m.topic}{m.order_number && <span className="block text-[12px] text-muted">{m.order_number}</span>}</td>
              <td className="max-w-md whitespace-pre-line text-[13px]">{m.message}</td>
              <td>
                <form action={statusAction} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={m.id} />
                  <select name="status" defaultValue={m.status} aria-label="Estado" className="admin-input w-auto"><option value="new">Nueva</option><option value="answered">Respondida</option><option value="closed">Cerrada</option></select>
                  <SubmitButton className="btn-secondary">Guardar</SubmitButton>
                </form>
              </td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty>No hay consultas {all ? "" : "nuevas"}.</Empty>}
      <p className="mt-4 text-[12.5px] text-muted">Las solicitudes sobre datos personales (Ley 18.331) deben responderse dentro del plazo legal. Procedimiento a definir con asesoría legal.</p>
    </div>
  );
}
