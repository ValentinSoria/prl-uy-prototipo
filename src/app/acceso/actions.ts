"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, accessPassword, accessToken, safeReturn, sameText } from "@/lib/access";
import { rateLimit } from "@/lib/server/security/request";

export type AccessState = { error?: string };

export async function accessAction(_: AccessState, fd: FormData): Promise<AccessState> {
  const password = accessPassword();
  const volver = safeReturn(String(fd.get("volver") ?? ""));
  if (!password) redirect(volver);
  const ip = ((await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local").trim();
  if (!rateLimit("demo-access", ip, 8, 15 * 60_000).ok) return { error: "Demasiados intentos. Esperá 15 minutos." };
  const given = String(fd.get("password") ?? "");
  // Se comparan los HMAC (misma longitud) para no filtrar información por tiempo.
  if (!sameText(await accessToken(given), await accessToken(password))) return { error: "La contraseña no es correcta." };
  (await cookies()).set(ACCESS_COOKIE, await accessToken(password), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: ACCESS_MAX_AGE,
    secure: process.env.NODE_ENV === "production" && (process.env.SITE_URL ?? "").startsWith("https"),
  });
  redirect(volver);
}
