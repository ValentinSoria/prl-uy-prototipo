import type { Metadata } from "next";
import Link from "next/link";
import { q } from "@/lib/server/db/client";
import { requireAdmin } from "@/lib/server/admin";
import { Badge, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { cx, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Productos" };

const STATUS: Record<string, { label: string; tone: "success" | "warning" | "neutral" }> = {
  active: { label: "Publicado", tone: "success" }, draft: { label: "Borrador", tone: "warning" }, archived: { label: "Archivado", tone: "neutral" },
};
const DEPTS = [{ id: "", label: "Todos" }, { id: "hombre", label: "Hombre" }, { id: "mujer", label: "Mujer" }, { id: "accesorios", label: "Accesorios" }];

export default async function Page(props: PageProps<"/admin/productos">) {
  await requireAdmin("products", "/admin/productos");
  const sp = await props.searchParams;
  const term = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const dept = typeof sp.depto === "string" && DEPTS.some((d) => d.id === sp.depto) ? sp.depto : "";
  const status = typeof sp.estado === "string" && sp.estado in STATUS ? sp.estado : "";
  const params: unknown[] = [];
  const where = ["true"];
  if (term) { params.push("%" + term.toLowerCase() + "%"); where.push(`(lower(p.name) like $${params.length} or p.id like $${params.length} or exists (select 1 from variants v where v.product_id = p.id and lower(v.sku) like $${params.length}))`); }
  if (dept) { params.push(dept); where.push(`p.department = $${params.length}`); }
  if (status) { params.push(status); where.push(`p.status = $${params.length}`); }
  const rows = await q<{ id: string; slug: string; name: string; fit: string | null; category: string; department: string; price: number; compare_at_price: number | null; status: string; is_demo: boolean; colors: number; variants: number; stock: number; image: string | null }>(
    `select p.id, p.slug, p.name, p.fit, c.name as category, p.department, p.price, p.compare_at_price, p.status, p.is_demo,
      (select count(*)::int from product_colors pc where pc.product_id = p.id) as colors,
      (select count(*)::int from variants v where v.product_id = p.id and v.active) as variants,
      (select coalesce(sum(greatest(i.on_hand - i.reserved,0)),0)::int from inventory i join variants v on v.id = i.variant_id where v.product_id = p.id and v.active) as stock,
      (select pc.images->0->>'url' from product_colors pc where pc.product_id = p.id order by pc.sort limit 1) as image
     from products p join categories c on c.id = p.category_id where ${where.join(" and ")} order by p.department, c.sort, p.sort_order, p.name`, params);
  const link = (p: Record<string, string>) => { const s = new URLSearchParams(Object.fromEntries(Object.entries({ q: term, depto: dept, estado: status, ...p }).filter(([, v]) => v))).toString(); return `/admin/productos${s ? `?${s}` : ""}`; };
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Productos" description={`${rows.length} producto(s). Los productos de demostración están marcados y deben reemplazarse por el catálogo real.`}
        actions={<><a href="/admin/exportar/productos" className="btn btn-secondary btn-sm">Exportar CSV</a><Link href="/admin/productos/nuevo" className="btn btn-primary btn-sm">Nuevo producto</Link></>} />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {DEPTS.map((d) => <Link key={d.id} href={link({ depto: d.id })} aria-current={d.id === dept ? "true" : undefined} className={cx("border px-3 py-1.5 text-[13px]", d.id === dept ? "border-navy-900 bg-navy-900 text-ivory" : "border-line hover:border-ink")}>{d.label}</Link>)}
        </div>
        <form className="flex flex-wrap items-end gap-2" role="search">
          {dept && <input type="hidden" name="depto" value={dept} />}
          <div className="w-60"><label htmlFor="q" className="admin-label">Nombre o SKU</label><input id="q" name="q" defaultValue={term} className="admin-input" /></div>
          <div><label htmlFor="estado" className="admin-label">Estado</label><select id="estado" name="estado" defaultValue={status} className="admin-input"><option value="">Todos</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
          <button type="submit" className="btn btn-secondary btn-sm">Filtrar</button>
        </form>
      </div>
      {rows.length ? (
        <Table>
          <thead><tr><th /><th>Producto</th><th>Categoría</th><th className="text-right">Precio</th><th>Colores · talles</th><th className="text-right">Disponible</th><th>Estado</th></tr></thead>
          <tbody>{rows.map((p) => (
            <tr key={p.id}>
              <td className="w-14">{p.image && <img src={p.image} alt="" className="aspect-[4/5] w-11 bg-cream object-contain" loading="lazy" />}</td>
              <td><Link href={`/admin/productos/${p.id}`} className="link-text font-medium">{p.name}</Link>{p.fit && <span className="text-muted"> · {p.fit}</span>}{p.is_demo && <span className="ml-2 text-[11px] text-muted">demo</span>}<span className="block text-[12px] text-muted">/producto/{p.slug}</span></td>
              <td className="capitalize">{p.department} · {p.category}</td>
              <td className="text-right tabular">{formatPrice(p.price)}{p.compare_at_price && <span className="block text-[12px] text-muted line-through">{formatPrice(p.compare_at_price)}</span>}</td>
              <td className="tabular">{p.colors} · {p.variants}</td>
              <td className="text-right tabular">{p.stock === 0 ? <Badge tone="error">0</Badge> : p.stock}</td>
              <td><Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge></td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty>No hay productos con esos filtros.</Empty>}
    </div>
  );
}
