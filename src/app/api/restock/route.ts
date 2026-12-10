import { z } from "zod";
import { q, q1 } from "@/lib/server/db/client";
import { isValidEmail } from "@/lib/commerce/validation";
import { error, guard, json } from "@/lib/server/security/request";

const schema = z.object({ variantId: z.string().min(1).max(80), email: z.string().trim().toLowerCase().max(120).refine(isValidEmail, "Ingresá un correo válido.") });

/** "Avisame cuando vuelva": se notifica por correo cuando el stock pasa de 0 a disponible. */
export async function POST(req: Request) {
  const g = await guard(req, { name: "restock", limit: 10 });
  if (g.res) return g.res;
  const parsed = schema.safeParse(g.body);
  if (!parsed.success) return error(422, parsed.error.issues[0]?.message ?? "Revisá los datos.");
  const v = await q1("select 1 from variants where id = $1 and active", [parsed.data.variantId]);
  if (!v) return error(404, "Variante inexistente.");
  await q("insert into restock_requests (variant_id, email) values ($1,$2) on conflict (variant_id, email) do update set notified_at = null", [parsed.data.variantId, parsed.data.email]);
  return json({ ok: true });
}
