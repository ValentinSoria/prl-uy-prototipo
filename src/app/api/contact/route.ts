import { z } from "zod";
import { q } from "@/lib/server/db/client";
import { isValidEmail, isValidUYPhone } from "@/lib/commerce/validation";
import { sendEmail } from "@/lib/server/services/notifications";
import { error, guard, json, zodFieldErrors } from "@/lib/server/security/request";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Ingresá tu nombre.").max(80),
  email: z.string().trim().toLowerCase().max(120).refine(isValidEmail, "Ingresá un correo válido."),
  phone: z.string().trim().max(20).refine((v) => !v || isValidUYPhone(v), "Teléfono no válido.").optional().default(""),
  topic: z.enum(["pedido", "producto", "cambios", "tienda", "datos", "otro"], { error: "Elegí un motivo." }),
  orderNumber: z.string().trim().max(20).optional().default(""),
  message: z.string().trim().min(10, "Contanos un poco más (mínimo 10 caracteres).").max(2000),
  website: z.string().max(0).optional(), // trampa anti-spam (campo oculto)
});

export async function POST(req: Request) {
  const g = await guard(req, { name: "contact", limit: 4, windowMs: 10 * 60_000 });
  if (g.res) return g.res;
  const parsed = contactSchema.safeParse(g.body);
  if (!parsed.success) return error(422, "Revisá los datos marcados.", { fields: zodFieldErrors(parsed.error) });
  const d = parsed.data;
  const [row] = await q<{ id: number }>("insert into contact_messages (name, email, phone, topic, order_number, message) values ($1,$2,$3,$4,$5,$6) returning id",
    [d.name, d.email, d.phone || null, d.topic, d.orderNumber || null, d.message]);
  await sendEmail(d.email, `Recibimos tu consulta (#${row.id})`, "contact_received", [`Hola, ${d.name}:`, "", `Recibimos tu consulta #${row.id}. Te respondemos por este medio.`]);
  return json({ ok: true, id: row.id });
}
