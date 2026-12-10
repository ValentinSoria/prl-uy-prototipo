import { checkoutSchema, createOrder } from "@/lib/server/services/orders";
import { currentCustomer } from "@/lib/server/services/auth";
import { error, guard, json, zodFieldErrors } from "@/lib/server/security/request";

export async function POST(req: Request) {
  const g = await guard(req, { name: "checkout", limit: 12 });
  if (g.res) return g.res;
  const parsed = checkoutSchema.safeParse(g.body);
  if (!parsed.success) return error(422, "Revisá los datos marcados.", { fields: zodFieldErrors(parsed.error) });
  const customer = await currentCustomer();
  try {
    const r = await createOrder(parsed.data, { customerId: customer?.id ?? null });
    if (!r.ok) return json(r, r.status);
    return json(r);
  } catch (e) {
    console.error("[checkout]", e);
    return error(500, "No pudimos crear el pedido. No se realizó ningún cobro. Intentá de nuevo en unos minutos.");
  }
}
