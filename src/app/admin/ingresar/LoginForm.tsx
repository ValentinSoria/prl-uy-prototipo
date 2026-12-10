"use client";

import { useActionState } from "react";
import { adminLoginAction, type AdminLoginState } from "../actions";

export function AdminLoginForm({ volver }: { volver: string }) {
  const [state, action, pending] = useActionState(adminLoginAction, {} as AdminLoginState);
  return (
    <form action={action} className="mt-8 grid gap-4" noValidate>
      <input type="hidden" name="volver" value={volver} />
      {state.error && <p role="alert" className="border border-error/30 bg-error-bg p-3 text-[14px] text-error">{state.error}</p>}
      <div><label htmlFor="a-email" className="field-label">Correo</label><input id="a-email" name="email" type="email" autoComplete="username" defaultValue={state.email} className="field-input" required /></div>
      <div><label htmlFor="a-pw" className="field-label">Contraseña</label><input id="a-pw" name="password" type="password" autoComplete="current-password" className="field-input" required /></div>
      <button type="submit" className="btn btn-primary mt-2" disabled={pending}>{pending ? "Ingresando…" : "Ingresar al panel"}</button>
    </form>
  );
}
