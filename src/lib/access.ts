/**
 * Contraseña de acceso a toda la demo (DEMO_ACCESS_PASSWORD).
 * Sirve para publicar el prototipo en una URL de hosting sin que quede abierto:
 * quien no tenga la contraseña solo ve la pantalla de ingreso.
 * Sin la variable, el sitio no pide contraseña (uso local).
 * Usa Web Crypto para funcionar igual en el proxy y en el servidor.
 */
export const ACCESS_COOKIE = "prl_acceso";
export const ACCESS_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

export function accessPassword(): string | null {
  const p = process.env.DEMO_ACCESS_PASSWORD;
  return p ? p : null;
}

/** Token de la cookie: HMAC del secreto de sesión sobre la contraseña vigente (cambiarla invalida los accesos). */
export async function accessToken(password: string, secret = process.env.SESSION_SECRET || "solo-desarrollo-local") {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`acceso:v1:${password}`));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Comparación en tiempo constante (para cadenas de igual longitud). */
export function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hasAccess(cookie: string | undefined, password: string) {
  return !!cookie && sameText(cookie, await accessToken(password));
}

/** Solo rutas internas como destino de regreso (evita redirecciones abiertas). */
export function safeReturn(path: string | null | undefined) {
  return path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") && !path.startsWith("/acceso") ? path : "/";
}
