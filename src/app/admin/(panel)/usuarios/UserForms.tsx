"use client";

import { useActionState } from "react";
import { createUserAction, resetUserPasswordAction, type UserFormState } from "./actions";

function Result({ s }: { s: UserFormState }) {
  if (s.error) return <p role="alert" className="mt-3 text-[13.5px] text-error">{s.error}</p>;
  if (!s.password) return null;
  return (
    <div role="status" className="mt-4 border border-success/30 bg-success-bg p-4 text-[13.5px]">
      <p className="font-semibold text-success">{s.ok}</p>
      <p className="mt-2">Contraseña temporal para <strong>{s.email}</strong>:</p>
      <p className="mt-1 select-all font-mono text-[16px] tracking-wide">{s.password}</p>
      <p className="mt-2 text-[12.5px] text-ink-soft">Se muestra una sola vez. Entregala por un canal distinto del correo y pedí que la cambien al ingresar.</p>
    </div>
  );
}

export function CreateUserForm() {
  const [s, action, pending] = useActionState(createUserAction, {} as UserFormState);
  return (
    <form action={action}>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_200px_auto] sm:items-end">
        <div><label htmlFor="u-name" className="admin-label">Nombre</label><input id="u-name" name="name" required autoComplete="off" className="admin-input" /></div>
        <div><label htmlFor="u-email" className="admin-label">Correo</label><input id="u-email" name="email" type="email" required autoComplete="off" className="admin-input" /></div>
        <div><label htmlFor="u-role" className="admin-label">Rol</label>
          <select id="u-role" name="role" defaultValue="store" className="admin-input"><option value="store">Equipo de tienda</option><option value="manager">Gerencia comercial</option><option value="owner">Administración</option></select></div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Creando…" : "Crear usuario"}</button>
      </div>
      <Result s={s} />
    </form>
  );
}

export function ResetPasswordForm({ id, email }: { id: string; email: string }) {
  const [s, action, pending] = useActionState(resetUserPasswordAction, {} as UserFormState);
  return (
    <form action={action} onSubmit={(e) => { if (!window.confirm(`¿Generar una nueva contraseña para ${email}? La actual dejará de funcionar.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="link-text text-[13px]" disabled={pending}>{pending ? "Generando…" : "Restablecer contraseña"}</button>
      <Result s={s} />
    </form>
  );
}
