import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/admin";
import { q } from "@/lib/server/db/client";
import { ROLE_LABEL, type AdminRole } from "@/lib/server/services/auth";
import { Badge, Card, Flash, PageHeader, Table } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { formatDateTime } from "@/lib/utils";
import { updateUserAction } from "./actions";
import { CreateUserForm, ResetPasswordForm } from "./UserForms";

export const metadata: Metadata = { title: "Usuarios y roles" };

const PERMS: { role: AdminRole; can: string }[] = [
  { role: "owner", can: "Todo, incluidos usuarios, roles y auditoría." },
  { role: "manager", can: "Pedidos, retiros, devoluciones, catálogo, inventario, contenido, configuración comercial, correos e importaciones. Puede cancelar y reembolsar." },
  { role: "store", can: "Pedidos, retiros, cambios y devoluciones, e inventario. No cancela ni reembolsa pedidos, no aprueba pagos ni cierra devoluciones." },
];

export default async function Page({ searchParams }: PageProps<"/admin/usuarios">) {
  const me = await requireAdmin("users", "/admin/usuarios");
  const sp = await searchParams;
  const users = await q<{ id: string; email: string; name: string; role: AdminRole; active: boolean; created_at: string; last_login_at: string | null }>(
    "select id, email, name, role, active, created_at, last_login_at from admin_users order by active desc, role, name");
  return (
    <div className="max-w-6xl">
      <PageHeader title="Usuarios y roles" description="Cada persona del equipo con su propio usuario. Las acciones quedan registradas en Auditoría con el correo de quien las hizo." />
      <Flash sp={sp} />
      <Card title="Nuevo usuario" className="mb-6"><CreateUserForm /></Card>
      <Table>
        <thead><tr><th>Usuario</th><th>Rol y estado</th><th>Último ingreso</th><th>Contraseña</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="align-top">
              <td><span className="font-medium">{u.name}</span>{u.id === me.id && <span className="ml-2 text-[12px] text-muted">(vos)</span>}<span className="block text-[12.5px] text-muted">{u.email}</span>{!u.active && <span className="mt-1 inline-block"><Badge>Inactivo</Badge></span>}</td>
              <td>
                <form action={updateUserAction} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="id" value={u.id} />
                  <select name="role" aria-label={`Rol de ${u.name}`} defaultValue={u.role} disabled={u.id === me.id} className="admin-input w-48">
                    {(Object.keys(ROLE_LABEL) as AdminRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                  <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="active" defaultChecked={u.active} disabled={u.id === me.id} className="check" />Activo</label>
                  {u.id !== me.id && <SubmitButton className="btn-secondary">Guardar</SubmitButton>}
                </form>
              </td>
              <td className="text-[13px] text-muted">{u.last_login_at ? formatDateTime(u.last_login_at) : "Nunca"}</td>
              <td>{u.id === me.id ? <a href="/admin/cuenta" className="link-text text-[13px]">Mi contraseña</a> : <ResetPasswordForm id={u.id} email={u.email} />}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Card title="Qué puede hacer cada rol" className="mt-6">
        <dl className="grid gap-3 text-[13.5px]">
          {PERMS.map((p) => <div key={p.role} className="grid gap-1 sm:grid-cols-[200px_1fr]"><dt className="font-semibold">{ROLE_LABEL[p.role]}</dt><dd className="text-ink-soft">{p.can}</dd></div>)}
        </dl>
        <p className="mt-4 text-[12.5px] text-muted">Desactivar un usuario corta su acceso en la siguiente acción que haga. Para producción se recomienda sumar verificación en dos pasos (pendiente).</p>
      </Card>
    </div>
  );
}
