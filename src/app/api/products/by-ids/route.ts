import { getSummariesByIds } from "@/lib/server/repositories/catalog";
import { clientIp, error, json, rateLimit } from "@/lib/server/security/request";

/** Resúmenes de productos por id (favoritos, vistos recientemente). */
export async function GET(req: Request) {
  if (!rateLimit("byids", clientIp(req), 120, 60_000).ok) return error(429, "Demasiadas solicitudes.");
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9-]{1,80}$/.test(s)).slice(0, 60);
  return json({ ok: true, products: await getSummariesByIds(ids) });
}
