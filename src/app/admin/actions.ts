"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rateLimit } from "@/lib/server/security/request";
import { loginAdmin, logoutAdmin } from "@/lib/server/services/auth";
import { audit } from "@/lib/server/repositories/settings";

export interface AdminLoginState { error?: string; email?: string }

export async function adminLoginAction(_: AdminLoginState, fd: FormData): Promise<AdminLoginState> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? "local").trim();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!rateLimit("admin-login-ip", ip, 10, 15 * 60_000).ok || !rateLimit("admin-login-mail", email, 5, 15 * 60_000).ok)
    return { error: "Demasiados intentos. Esperá 15 minutos.", email };
  const r = await loginAdmin(email, String(fd.get("password") ?? ""));
  if (!r.ok) {
    await audit(email || "desconocido", "login_failed", "admin_session", null, { ip });
    return { error: r.error, email };
  }
  await audit(email, "login", "admin_session", null, { ip });
  const v = String(fd.get("volver") ?? "");
  redirect(v.startsWith("/admin") && !v.startsWith("//") ? v : "/admin");
}

export async function adminLogoutAction() {
  await logoutAdmin();
  redirect("/admin/ingresar");
}
