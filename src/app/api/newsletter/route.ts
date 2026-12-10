import { z } from "zod";
import { q } from "@/lib/server/db/client";
import { isValidEmail } from "@/lib/commerce/validation";
import { sendEmail } from "@/lib/server/services/notifications";
import { error, guard, json } from "@/lib/server/security/request";

const schema = z.object({
  email: z.string().trim().toLowerCase().max(120).refine(isValidEmail, "Ingresá un correo válido."),
  consent: z.literal(true, { error: "Necesitamos tu consentimiento para enviarte novedades." }),
  source: z.string().max(30).optional(),
});

export async function POST(req: Request) {
  const g = await guard(req, { name: "newsletter", limit: 5 });
  if (g.res) return g.res;
  const parsed = schema.safeParse(g.body);
  if (!parsed.success) return error(422, parsed.error.issues[0]?.message ?? "Revisá el correo.");
  const ins = await q("insert into newsletter_subscribers (email, source) values ($1,$2) on conflict (email) do nothing returning email", [parsed.data.email, parsed.data.source ?? "footer"]);
  if (ins.length) await sendEmail(parsed.data.email, "Te suscribiste a las novedades", "newsletter_welcome", ["Hola:", "", "Gracias por suscribirte. Vas a recibir novedades de colecciones y de la tienda de Boulevard Punta Carretas.", "Podés darte de baja en cualquier momento desde el enlace al pie de cada correo."]);
  return json({ ok: true });
}
