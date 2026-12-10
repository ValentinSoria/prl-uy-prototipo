import { z } from "zod";
import { q, tx } from "@/lib/server/db/client";
import { currentCustomer } from "@/lib/server/services/auth";
import { error, guard, json } from "@/lib/server/security/request";

const schema = z.object({ ids: z.array(z.string().max(80)).max(200), mode: z.enum(["merge", "replace"]) });

export async function POST(req: Request) {
  const g = await guard(req, { name: "favorites", limit: 60 });
  if (g.res) return g.res;
  const c = await currentCustomer();
  if (!c) return error(401, "Ingresá a tu cuenta.");
  const parsed = schema.safeParse(g.body);
  if (!parsed.success) return error(400, "Solicitud inválida.");
  const valid = (await q<{ id: string }>("select id from products where id = any($1)", [parsed.data.ids])).map((r) => r.id);
  await tx(async (t) => {
    if (parsed.data.mode === "replace") await t.query("delete from customer_favorites where customer_id = $1", [c.id]);
    for (const id of valid) await t.query("insert into customer_favorites (customer_id, product_id) values ($1,$2) on conflict do nothing", [c.id, id]);
  });
  const rows = await q<{ product_id: string }>("select product_id from customer_favorites where customer_id = $1 order by created_at desc", [c.id]);
  return json({ ok: true, ids: rows.map((r) => r.product_id) });
}
