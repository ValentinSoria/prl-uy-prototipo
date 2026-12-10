import { q } from "@/lib/server/db/client";
import { can, currentAdmin } from "@/lib/server/services/auth";
import { audit } from "@/lib/server/repositories/settings";
import { toCsv } from "@/lib/server/csv";

/** Exportaciones CSV del panel. Requieren sesión y permiso; quedan en auditoría. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/exportar/[tipo]">) {
  const { tipo } = await ctx.params;
  const admin = await currentAdmin();
  if (!admin) return new Response("No autorizado", { status: 401 });
  const perm = tipo === "pedidos" ? "orders" : tipo === "inventario" ? "inventory" : "import";
  if (!can(admin, perm) || !["pedidos", "inventario", "productos"].includes(tipo)) return new Response("Sin permiso", { status: 403 });

  let csv = "";
  if (tipo === "productos") {
    const rows = await q<Record<string, unknown>>(`select p.id, p.slug, p.name, p.fit, p.department, c.name as category, p.garment, p.price, p.compare_at_price, p.status, p.material, p.composition, p.is_new, p.is_demo,
      v.sku, pc.name as color, v.size, coalesce(v.price_override, p.price) as variant_price, v.active
      from products p join categories c on c.id = p.category_id join variants v on v.product_id = p.id join product_colors pc on pc.id = v.color_id order by p.name, pc.sort, v.size_sort`);
    const cols = ["id", "slug", "name", "fit", "department", "category", "garment", "price", "compare_at_price", "status", "material", "composition", "is_new", "is_demo", "sku", "color", "size", "variant_price", "active"];
    csv = toCsv(cols, rows.map((r) => cols.map((k) => r[k])));
  } else if (tipo === "inventario") {
    const rows = await q<Record<string, unknown>>(`select v.sku, p.name, pc.name as color, v.size, i.location_id, i.on_hand, i.reserved, greatest(i.on_hand - i.reserved, 0) as available, i.low_stock_threshold
      from inventory i join variants v on v.id = i.variant_id join products p on p.id = v.product_id join product_colors pc on pc.id = v.color_id order by p.name, pc.sort, v.size_sort, i.location_id`);
    const cols = ["sku", "name", "color", "size", "location_id", "on_hand", "reserved", "available", "low_stock_threshold"];
    csv = toCsv(cols, rows.map((r) => cols.map((k) => r[k])));
  } else {
    const rows = await q<Record<string, unknown>>(`select o.number, to_char(o.created_at at time zone 'America/Montevideo', 'YYYY-MM-DD HH24:MI') as created, o.status, o.payment_status, o.payment_method, o.installments,
      o.fulfillment, o.first_name, o.last_name, o.email, o.phone, o.subtotal, o.discount, o.shipping_cost, o.total, o.promo_code, o.billing->>'type' as billing_type, o.billing->>'rut' as rut, o.is_demo,
      (select string_agg(i.sku || ' x' || i.qty, ' | ') from order_items i where i.order_id = o.id) as items
      from orders o order by o.created_at desc limit 5000`);
    const cols = ["number", "created", "status", "payment_status", "payment_method", "installments", "fulfillment", "first_name", "last_name", "email", "phone", "subtotal", "discount", "shipping_cost", "total", "promo_code", "billing_type", "rut", "is_demo", "items"];
    csv = toCsv(cols, rows.map((r) => cols.map((k) => r[k])));
  }
  await audit(admin.email, "export", tipo, null);
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${tipo}-${date}.csv"`, "Cache-Control": "no-store" },
  });
}
