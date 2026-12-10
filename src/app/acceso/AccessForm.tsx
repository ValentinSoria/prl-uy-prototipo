"use client";

import { useActionState } from "react";
import { accessAction, type AccessState } from "./actions";

export function AccessForm({ volver }: { volver: string }) {
  const [state, action, pending] = useActionState(accessAction, {} as AccessState);
  return (
    <form action={action} className="mt-8 grid gap-4" noValidate>
      <input type="hidden" name="volver" value={volver} />
      {state.error && <p id="acceso-error" role="alert" className="border border-error/30 bg-error-bg p-3 text-[14px] text-error">{state.error}</p>}
      <div>
        <label htmlFor="acceso-pw" className="field-label">Contraseña de acceso</label>
        <input id="acceso-pw" name="password" type="password" autoComplete="current-password" className="field-input" required aria-describedby={state.error ? "acceso-error" : undefined} />
      </div>
      <button type="submit" className="btn btn-primary mt-2" disabled={pending}>{pending ? "Verificando…" : "Entrar"}</button>
    </form>
  );
}
