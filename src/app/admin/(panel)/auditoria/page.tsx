import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/admin";
import { q, q1 } from "@/lib/server/db/client";
import { Empty, PageHeader, Pager, Table } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Auditoría" };
const PER = 50;

const ACTION: Record<string, string> = {
  login: "Ingreso al panel", login_failed: "Ingreso fallido",
  order_preparing: "Pedido en preparación", order_ready_for_pickup: "Pedido listo para retirar", order_shipped: "Pedido enviado", order_delivered: "Pedido entregado",
  order_picked_up: "Pedido retirado", order_cancelled: "Pedido cancelado", order_refunded: "Pedido reembolsado", order_note: "Nota en pedido", order_resend_link: "Reenvío de correo",
  payment_manual_approve: "Aprobación manual de pago", contact_status: "Estado de consulta",
  return_approved: "Devolución aprobada", return_rejected: "Devolución rechazada", return_received: "Devolución recibida", return_completed: "Devolución completada",
  stock_adjust: "Ajuste de inventario", stock_threshold: "Umbral de stock", import_stock: "Importación de stock", import_prices: "Importación de precios", export: "Exportación",
  product_create: "Alta de producto", product_update: "Edición de producto", product_archive: "Archivo de producto", product_delete: "Baja de producto",
  color_create: "Alta de color", color_update: "Edición de color", color_deactivate: "Desactivación de color", color_delete: "Baja de color",
  photo_upload: "Foto subida", photo_main: "Foto principal", photo_remove: "Foto quitada", size_add: "Alta de talle", variant_update: "Edición de variante",
  content_update: "Edición de contenido", content_reset: "Restauración de contenido", page_update: "Edición de página", page_restore: "Restauración de página",
  settings_update: "Cambio de configuración", promotion_create: "Alta de código", promotion_update: "Edición de código", promotion_delete: "Baja de código",
  promotion_deactivate: "Desactivación de código", location_update: "Edición de ubicación", location_create: "Alta de ubicación",
  admin_user_create: "Alta de usuario", admin_user_update: "Cambio de rol o estado", admin_user_password_reset: "Restablecimiento de contraseña", admin_password_change: "Cambio de contraseña propia",
};

export default async function Page({ searchParams }: PageProps<"/admin/auditoria">) {
  await requireAdmin("users", "/admin/auditoria");
  const sp = await searchParams;
  const actor = typeof sp.actor === "string" ? sp.actor.trim().toLowerCase().slice(0, 120) : "";
  const action = typeof sp.accion === "string" ? sp.accion : "";
  const page = Math.max(1, Math.min(1000, Number(sp.pagina) || 1));
  const where: string[] = [], params: unknown[] = [];
  if (actor) { params.push(`%${actor}%`); where.push(`lower(actor) like $${params.length}`); }
  if (action) { params.push(action); where.push(`action = $${params.length}`); }
  const w = where.length ? `where ${where.join(" and ")}` : "";
  const [rows, total, actions] = await Promise.all([
    q<{ id: number; actor: string; action: string; entity: string; entity_id: string | null; details: unknown; created_at: string }>(
      `select * from audit_log ${w} order by id desc limit ${PER} offset ${(page - 1) * PER}`, params),
    q1<{ n: number }>(`select count(*)::int as n from audit_log ${w}`, params),
    q<{ action: string }>("select distinct action from audit_log order by action"),
  ]);
  const pages = Math.max(1, Math.ceil((total?.n ?? 0) / PER));
  const base = `/admin/auditoria?${new URLSearchParams({ ...(actor ? { actor } : {}), ...(action ? { accion: action } : {}) })}`;
  return (
    <div className="max-w-6xl">
      <PageHeader title="Auditoría" description="Registro de las acciones hechas en el panel: quién, qué y cuándo. No se puede editar ni borrar desde aquí." />
      <form className="mb-4 flex flex-wrap items-end gap-3" action="/admin/auditoria">
        <div><label htmlFor="actor" className="admin-label">Usuario</label><input id="actor" name="actor" defaultValue={actor} placeholder="Correo" className="admin-input w-64" /></div>
        <div><label htmlFor="accion" className="admin-label">Acción</label>
          <select id="accion" name="accion" defaultValue={action} className="admin-input w-72"><option value="">Todas</option>{actions.map((a) => <option key={a.action} value={a.action}>{ACTION[a.action] ?? a.action}</option>)}</select></div>
        <button type="submit" className="btn btn-secondary btn-sm">Filtrar</button>
      </form>
      {!rows.length ? <Empty>No hay registros con esos filtros.</Empty> : (
        <Table>
          <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Sobre</th><th>Detalle</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const details = JSON.stringify(r.details, null, 2);
              return (
                <tr key={r.id} className="align-top">
                  <td className="whitespace-nowrap text-[13px] text-muted">{formatDateTime(r.created_at)}</td>
                  <td className="text-[13px]">{r.actor}</td>
                  <td>{ACTION[r.action] ?? r.action}</td>
                  <td className="text-[13px]">{r.entity}{r.entity_id ? ` · ${r.entity_id}` : ""}</td>
                  <td className="max-w-md">{details && details !== "{}" ? (
                    <details><summary className="cursor-pointer text-[13px] link-text">Ver</summary><pre className="mt-2 max-h-72 overflow-auto bg-cream p-2 text-[11.5px]">{details}</pre></details>
                  ) : <span className="text-muted">—</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <Pager page={page} pages={pages} base={base} />
    </div>
  );
}
