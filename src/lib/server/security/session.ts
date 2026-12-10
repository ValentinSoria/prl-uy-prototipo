import "server-only";
import { cookies } from "next/headers";
import { hmac, safeEqual, sessionSecret } from "./crypto";

/**
 * Sesiones sin estado: cookie httpOnly con payload firmado (HMAC-SHA256).
 * Para administración se vuelve a validar el usuario contra la base en cada
 * request (rol y estado activo), de modo que desactivar un usuario corta su acceso.
 */
export const CUSTOMER_COOKIE = "prl_session";
export const ADMIN_COOKIE = "prl_admin";

interface Payload { sub: string; exp: number; kind: "customer" | "admin"; v: 1 }

export function signSession(p: Omit<Payload, "v">) {
  const body = Buffer.from(JSON.stringify({ ...p, v: 1 })).toString("base64url");
  return `${body}.${hmac(sessionSecret(), body)}`;
}

export function verifySession(token: string | undefined, kind: Payload["kind"]): Payload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(sig, hmac(sessionSecret(), body))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as Payload;
    if (p.kind !== kind || p.exp < Date.now()) return null;
    return p;
  } catch {
    return null;
  }
}

const secure = process.env.NODE_ENV === "production" && (process.env.SITE_URL ?? "").startsWith("https");

export async function setSessionCookie(name: string, sub: string, kind: Payload["kind"], maxAgeSec: number) {
  const jar = await cookies();
  jar.set(name, signSession({ sub, kind, exp: Date.now() + maxAgeSec * 1000 }), {
    httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: maxAgeSec,
  });
}

export async function clearCookie(name: string) {
  const jar = await cookies();
  jar.set(name, "", { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 0 });
}

export async function readSession(name: string, kind: Payload["kind"]) {
  const jar = await cookies();
  return verifySession(jar.get(name)?.value, kind);
}
