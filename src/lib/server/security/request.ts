import "server-only";
import { NextResponse } from "next/server";
import type { ZodError } from "zod";

/**
 * Rate limiting en memoria (ventana deslizante). Suficiente para una instancia;
 * en producción multi-instancia reemplazar por Redis/Upstash (docs/05-seguridad.md).
 */
const buckets = (globalThis as unknown as { __rl?: Map<string, number[]> }).__rl ?? new Map<string, number[]>();
(globalThis as unknown as { __rl?: Map<string, number[]> }).__rl = buckets;

export function rateLimit(name: string, key: string, limit: number, windowMs: number) {
  const k = `${name}:${key}`;
  const now = Date.now();
  const hits = (buckets.get(k) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(k, hits);
    return { ok: false as const, retryAfter: Math.ceil((windowMs - (now - hits[0])) / 1000) };
  }
  hits.push(now);
  buckets.set(k, hits);
  if (buckets.size > 5000) for (const [kk, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(kk);
  return { ok: true as const };
}

export function clientIp(req: Request) {
  const xf = req.headers.get("x-forwarded-for");
  return (xf?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}

/** Protección CSRF para endpoints JSON: el Origin debe coincidir con el host. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function error(status: number, message: string, extra: Record<string, unknown> = {}) {
  return json({ ok: false, error: message, ...extra }, status);
}

export function zodFieldErrors(e: ZodError) {
  const out: Record<string, string> = {};
  for (const issue of e.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Envoltorio estándar: origen, rate limit y JSON válido. */
export async function guard(req: Request, opts: { name: string; limit: number; windowMs?: number; checkOrigin?: boolean }) {
  if (opts.checkOrigin !== false && !sameOrigin(req)) return { res: error(403, "Origen no permitido.") };
  const rl = rateLimit(opts.name, clientIp(req), opts.limit, opts.windowMs ?? 60_000);
  if (!rl.ok) return { res: error(429, "Demasiados intentos. Probá de nuevo en unos minutos.", { retryAfter: rl.retryAfter }) };
  let body: unknown = null;
  if (req.method !== "GET") {
    try {
      body = await req.json();
    } catch {
      return { res: error(400, "Solicitud inválida.") };
    }
  }
  return { body };
}
