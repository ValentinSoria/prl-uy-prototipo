import { expireReservations } from "@/lib/server/services/orders";
import { safeEqual } from "@/lib/server/security/crypto";

/** Vencimiento de reservas (para un cron externo, p. ej. Vercel Cron). Requiere CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response("unauthorized", { status: 401 });
  const n = await expireReservations(true);
  return Response.json({ ok: true, expired: n });
}
