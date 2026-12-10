import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { q, q1 } from "@/lib/server/db/client";
import { actorOf, adminFor, done, int, requireAdmin, str } from "@/lib/server/admin";
import { listLocations, audit } from "@/lib/server/repositories/settings";
import { notifyRestock, setOnHand } from "@/lib/server/services/inventory";
import { Badge, Empty, Flash, PageHeader, Pager, Table } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { cx } from "@/lib/utils";

export const metadata: Metadata = { title: "Inventario" };

const PER = 40;
const REASONS = ["Conteo físico", "Ingreso de mercadería", "Producto dañado", "Transferencia entre ubicaciones", "Corrección"];

async function adjustAction(fd: FormData) {
  "use server";
  const admin = await adminFor("inventory");
  const variantId = str(fd, "variantId");
  const back = str(fd, "back") || "/admin/inventario";
  const reason = REASONS.includes(str(fd, "reason")) ? str(fd, "reason") : "Corrección";
  const locations = await listLocations();
  const errors: string[] = [];
  let changed = 0;
  for (const l of locations) {
    const raw = fd.get(`on_${l.id}`);
    if (raw === null || String(raw).trim() === "") continue;
    const value = int(fd, `on_${l.id}`, -1);
    if (value < 0 || value > 100000) { errors.push(`${l.name}: cantidad inválida.`); continue; }
    try {
      const r = await setOnHand(variantId, l.id, value, reason, actorOf(admin));
      if (r.delta !== 0) { changed++; await audit(actorOf(admin), "stock_adjust", "inventory", `${variantId}@${l.id}`, { from: r.previous, to: value, reason }); }
    } catch (e) {
      errors.push(`${l.name}: ${(e as Error).message}`);
    }
  }
  const notified = await notifyRestock([variantId]);
  revalidatePath("/admin", "layout");
  done(back, errors.length ? { error: errors.join(" ") } : { ok: changed ? `Stock actualizado.${notified ? ` Avisamos a ${notified} cliente(s) que esperaban la reposición.` : ""}` : "Sin cambios." });
}

async function thresholdAction(fd: FormData) {
  "use server";
  const admin = await adminFor("inventory");
  const th = int(fd, "threshold", -1);
  if (th < 0 || th > 1000) done("/admin/inventario", { error: "Umbral inválido." });
  await q("update inventory set low_stock_threshold = $1", [th]);
  await audit(actorOf(admin), "stock_threshold", "inventory", null, { threshold: th });
  done("/admin/inventario", { ok: `Umbral de stock bajo fijado en ${th} unidad(es).` });
}

interface Row { variant_id: string; sku: string; size: string; product_id: string; name: string; color: string; status: string; total_av: number; th: number; waiting: number; stock: Record<string, { on_hand: number; reserved: number }> }

export default async function Page(props: PageProps<"/admin/inventario">) {
  await requireAdmin("inventory", "/admin/inventario");
  const sp = await props.searchParams;
  const term = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const filtro = typeof sp.filtro === "string" ? sp.filtro : "";
  const page = Math.max(1, Math.min(100, Number(sp.pagina) || 1));
  const locations = await listLocations();
  const params: unknown[] = [];
  const where: string[] = ["true"];
  if (term) { params.push("%" + term.toLowerCase() + "%"); where.push("(lower(p.name) like $1 or lower(v.sku) like $1)"); }
  const having = filtro === "bajo" ? "where total_av > 0 and total_av <= th" : filtro === "sin" ? "where total_av = 0" : filtro === "avisos" ? "where waiting > 0" : "";
  const sql = `with base as (
      select v.id as variant_id, v.sku, v.size, v.size_sort, p.id as product_id, p.name, c.name as color, c.sort as csort, p.status,
        coalesce(sum(greatest(i.on_hand - i.reserved, 0)), 0)::int as total_av, coalesce(min(i.low_stock_threshold), 2)::int as th,
        (select count(*)::int from restock_requests r where r.variant_id = v.id and r.notified_at is null) as waiting,
        coalesce(jsonb_object_agg(i.location_id, jsonb_build_object('on_hand', i.on_hand, 'reserved', i.reserved)) filter (where i.location_id is not null), '{}'::jsonb) as stock
      from variants v join products p on p.id = v.product_id join product_colors c on c.id = v.color_id
      left join inventory i on i.variant_id = v.id
      where v.active and p.status <> 'archived' and ${where.join(" and ")}
      group by v.id, p.id, c.id)
    select * from base ${having}`;
  const [rows, count, th] = await Promise.all([
    q<Row>(`${sql} order by name, csort, size_sort limit ${PER} offset ${(page - 1) * PER}`, params),
    q1<{ n: number }>(`select count(*)::int as n from (${sql}) x`, params),
    q1<{ th: number }>("select coalesce(min(low_stock_threshold), 2)::int as th from inventory"),
  ]);
  const qs = (p: Record<string, string>) => { const s = new URLSearchParams(Object.fromEntries(Object.entries({ q: term, filtro, ...p }).filter(([, v]) => v))).toString(); return s ? `?${s}` : ""; };
  const back = "/admin/inventario" + qs(page > 1 ? { pagina: String(page) } : {});
  const FILTERS = [{ id: "", label: "Todo" }, { id: "bajo", label: "Stock bajo" }, { id: "sin", label: "Sin stock" }, { id: "avisos", label: "Con avisos de reposición" }];
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Inventario" description="Stock físico por talle, color y ubicación. Lo reservado corresponde a pedidos con pago en curso; lo disponible es lo que se puede vender."
        actions={<><Link href="/admin/inventario/movimientos" className="btn btn-secondary btn-sm">Historial de movimientos</Link><a href="/admin/exportar/inventario" className="btn btn-secondary btn-sm">Exportar CSV</a></>} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtro">
          {FILTERS.map((f) => <Link key={f.id} href={"/admin/inventario" + qs({ filtro: f.id })} aria-current={f.id === filtro ? "true" : undefined} className={cx("border px-3 py-1.5 text-[13px]", f.id === filtro ? "border-navy-900 bg-navy-900 text-ivory" : "border-line hover:border-ink")}>{f.label}</Link>)}
        </div>
        <form className="flex items-end gap-2" role="search">
          {filtro && <input type="hidden" name="filtro" value={filtro} />}
          <div className="w-64"><label htmlFor="q" className="admin-label">Producto o SKU</label><input id="q" name="q" defaultValue={term} className="admin-input" /></div>
          <button type="submit" className="btn btn-secondary btn-sm">Buscar</button>
        </form>
      </div>
      {rows.length ? (
        <Table>
          <thead><tr><th>Producto</th><th>SKU</th>{locations.map((l) => <th key={l.id}>{l.name.replace("Polo Ralph Lauren · ", "")}<span className="block font-normal normal-case tracking-normal">físico / reservado</span></th>)}<th>Disponible</th><th>Ajustar</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.variant_id}>
              <td><Link href={`/admin/productos/${r.product_id}`} className="link-text">{r.name}</Link><span className="block text-[12px] text-muted">{r.color} · {r.size}{r.status === "draft" && " · borrador"}</span></td>
              <td className="font-mono text-[12px]">{r.sku}</td>
              {locations.map((l) => <td key={l.id} className="tabular">{r.stock[l.id]?.on_hand ?? 0} <span className="text-muted">/ {r.stock[l.id]?.reserved ?? 0}</span></td>)}
              <td>
                <span className="tabular">{r.total_av}</span>{" "}
                {r.total_av === 0 ? <Badge tone="error">Sin stock</Badge> : r.total_av <= r.th ? <Badge tone="warning">Bajo</Badge> : null}
                {r.waiting > 0 && <span className="block text-[12px] text-muted">{r.waiting} esperando aviso</span>}
              </td>
              <td>
                <form action={adjustAction} className="flex flex-wrap items-center gap-1.5">
                  <input type="hidden" name="variantId" value={r.variant_id} />
                  <input type="hidden" name="back" value={back} />
                  {locations.map((l) => <input key={l.id} name={`on_${l.id}`} type="number" min={r.stock[l.id]?.reserved ?? 0} max={100000} defaultValue={r.stock[l.id]?.on_hand ?? 0} aria-label={`Stock físico en ${l.name} de ${r.sku}`} className="admin-input w-[68px]" />)}
                  <select name="reason" aria-label="Motivo" className="admin-input w-auto">{REASONS.map((x) => <option key={x}>{x}</option>)}</select>
                  <SubmitButton className="btn-secondary" pendingText="…">Guardar</SubmitButton>
                </form>
              </td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty>No hay variantes con ese filtro.</Empty>}
      <Pager page={page} pages={Math.ceil((count?.n ?? 0) / PER)} base={"/admin/inventario" + qs({})} />
      <form action={thresholdAction} className="mt-8 flex flex-wrap items-end gap-3 border-t border-line pt-6">
        <div><label htmlFor="threshold" className="admin-label">Umbral de stock bajo (unidades disponibles)</label><input id="threshold" name="threshold" type="number" min={0} max={1000} defaultValue={th?.th ?? 2} className="admin-input w-28" /></div>
        <SubmitButton className="btn-secondary">Aplicar a todo el catálogo</SubmitButton>
      </form>
      <p className="mt-4 text-[12.5px] text-muted">El stock nunca puede quedar por debajo de lo reservado: la base de datos lo impide. Cada ajuste queda registrado con usuario, motivo y fecha.</p>
    </div>
  );
}
