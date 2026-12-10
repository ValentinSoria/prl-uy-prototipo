import "server-only";
import { createHash, createHmac, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number, opts: object) => Promise<Buffer>;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** Hash de contraseña con scrypt (sal aleatoria). Formato: scrypt$N$r$p$salt$hash */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined) {
  if (!stored) {
    // Mitiga enumeración de usuarios por tiempo de respuesta
    await scrypt(password, randomBytes(16), 64, SCRYPT);
    return false;
  }
  const [alg, N, r, p, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt") return false;
  const expected = Buffer.from(hashB64, "base64url");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64url"), expected.length, { N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem });
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(s: string) {
  return createHash("sha256").update(s).digest("hex");
}

export function hmac(secret: string, payload: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Código corto legible (sin caracteres ambiguos) para retiro en tienda */
export function humanCode(len = 6) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

export function sessionSecret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  // En cualquier build de producción (incluida una demo desplegada) el secreto es obligatorio:
  // un secreto derivado sería predecible y permitiría falsificar sesiones del panel.
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET debe definirse (mínimo 32 caracteres) en producción.");
  }
  // Solo desarrollo local (next dev): secreto derivado estable por instalación.
  const g = globalThis as unknown as { __devSecret?: string };
  if (!g.__devSecret) g.__devSecret = sha256(`polo-uy-dev-${process.cwd()}`);
  return g.__devSecret;
}

export function webhookSecret() {
  return process.env.PAYMENTS_SANDBOX_WEBHOOK_SECRET && process.env.PAYMENTS_SANDBOX_WEBHOOK_SECRET.length >= 16
    ? process.env.PAYMENTS_SANDBOX_WEBHOOK_SECRET
    : sha256(`${sessionSecret()}:sandbox-webhook`);
}
