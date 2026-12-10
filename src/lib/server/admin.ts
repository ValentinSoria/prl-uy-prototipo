import "server-only";
import { redirect } from "next/navigation";
import { can, currentAdmin, type AdminUser, type Permission } from "./services/auth";

/** Para páginas del panel: exige sesión y permiso. */
export async function requireAdmin(perm: Permission, path = "/admin"): Promise<AdminUser> {
  const a = await currentAdmin();
  if (!a) redirect(`/admin/ingresar?volver=${encodeURIComponent(path)}`);
  if (!can(a, perm)) redirect(`/admin?error=${encodeURIComponent("Tu rol no tiene acceso a esa sección.")}`);
  return a;
}

/** Para acciones del servidor: misma verificación; nunca confiar en que la UI ocultó el botón. */
export async function adminFor(perm: Permission): Promise<AdminUser> {
  const a = await currentAdmin();
  if (!a) redirect("/admin/ingresar");
  if (!can(a, perm)) redirect(`/admin?error=${encodeURIComponent("Acción no permitida para tu rol.")}`);
  return a;
}

export const actorOf = (a: AdminUser) => a.email;

/** Redirección con mensaje (patrón POST → redirect → GET). */
export function done(path: string, msg: { ok?: string; error?: string }, extra: Record<string, string> = {}): never {
  const u = new URLSearchParams(extra);
  if (msg.ok) u.set("ok", msg.ok);
  if (msg.error) u.set("error", msg.error);
  const qs = u.toString();
  redirect(`${path}${qs ? (path.includes("?") ? "&" : "?") + qs : ""}`);
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const int = (fd: FormData, k: string, fallback = 0) => {
  const n = Number(String(fd.get(k) ?? "").replace(/[^\d-]/g, ""));
  return Number.isFinite(n) && String(fd.get(k) ?? "").trim() !== "" ? Math.trunc(n) : fallback;
};
export const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
