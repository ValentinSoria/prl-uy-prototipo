import type { Metadata } from "next";
import { z } from "zod";
import { actorOf, adminFor, done, requireAdmin } from "@/lib/server/admin";
import { q, q1 } from "@/lib/server/db/client";
import { audit } from "@/lib/server/repositories/settings";
import { hashPassword, verifyPassword } from "@/lib/server/security/crypto";
import { rateLimit } from "@/lib/server/security/request";
import { ROLE_LABEL } from "@/lib/server/services/auth";
import { Card, Flash, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";

export const metadata: Metadata = { title: "Mi contraseña" };
const BACK = "/admin/cuenta";

const rule = z.string().min(12, "La nueva contraseña debe tener al menos 12 caracteres.").max(128)
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Combiná letras y números.");

async function changeAction(fd: FormData) {
  "use server";
  const admin = await adminFor("dashboard");
  if (!rateLimit("admin-pw", admin.id, 5, 15 * 60_000)) done(BACK, { error: "Demasiados intentos. Probá de nuevo en unos minutos." });
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const repeat = String(fd.get("repeat") ?? "");
  const row = await q1<{ password_hash: string }>("select password_hash from admin_users where id = $1", [admin.id]);
  if (!(await verifyPassword(current, row?.password_hash))) done(BACK, { error: "La contraseña actual no es correcta." });
  const p = rule.safeParse(next);
  if (!p.success) done(BACK, { error: p.error.issues[0].message });
  if (next !== repeat) done(BACK, { error: "Las contraseñas nuevas no coinciden." });
  if (next === current) done(BACK, { error: "La nueva contraseña tiene que ser distinta de la actual." });
  await q("update admin_users set password_hash = $2 where id = $1", [admin.id, await hashPassword(next)]);
  await audit(actorOf(admin), "admin_password_change", "admin_user", admin.email, {});
  done(BACK, { ok: "Contraseña actualizada." });
}

export default async function Page({ searchParams }: PageProps<"/admin/cuenta">) {
  const admin = await requireAdmin("dashboard", BACK);
  const sp = await searchParams;
  return (
    <div className="max-w-xl">
      <PageHeader title="Mi contraseña" description={<>{admin.name} · {admin.email} · {ROLE_LABEL[admin.role]}</>} />
      <Flash sp={sp} />
      <Card>
        <form action={changeAction} className="grid gap-4">
          <div><label htmlFor="current" className="admin-label">Contraseña actual</label><input id="current" name="current" type="password" required autoComplete="current-password" className="admin-input" /></div>
          <div><label htmlFor="next" className="admin-label">Nueva contraseña</label><input id="next" name="next" type="password" required minLength={12} autoComplete="new-password" aria-describedby="pw-help" className="admin-input" />
            <span id="pw-help" className="mt-1 block text-[12px] text-muted">Al menos 12 caracteres, con letras y números.</span></div>
          <div><label htmlFor="repeat" className="admin-label">Repetí la nueva contraseña</label><input id="repeat" name="repeat" type="password" required autoComplete="new-password" className="admin-input" /></div>
          <div><SubmitButton>Cambiar contraseña</SubmitButton></div>
        </form>
      </Card>
    </div>
  );
}
