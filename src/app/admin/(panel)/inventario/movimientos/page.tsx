import type { Metadata } from "next";
import { q } from "@/lib/server/db/client";
import { requireAdmin } from "@/lib/server/admin";
import { listLocations } from "@/lib/server/repositories/settings";
import { Empty, PageHeader, Table } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Movimientos de inventario" };

export default async function Page(props: PageProps<"/admin/inventario/movimientos">) {
  await requireAdmin("inventory", "/admin/inventario/movimientos");
  const sp = await props.searchParams;
  const term = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const [rows, locations] = await Promise.all([
    q<{ id: number; sku: string | null; name: string | null; location_id: string; delta_on_hand: number; delta_reserved: number; on_hand_after: number | null; reason: string; ref: string | null; actor: string | null; created_at: string }>(
      `select m.id, v.sku, p.name, m.location_id, m.delta_on_hand, m.delta_reserved, m.on_hand_after, m.reason, m.ref, m.actor, m.created_at
       from inventory_movements m left join variants v on v.id = m.variant_id left join products p on p.id = v.product_id
       ${term ? "where lower(v.sku) like $1 or lower(p.name) like $1 or lower(coalesce(m.ref,'')) like $1" : ""}
       order by m.created_at desc, m.id desc limit 300`, term ? ["%" + term.toLowerCase() + "%"] : []),
    listLocations(),
  ]);
  const locName = (id: string) => locations.find((l) => l.id === id)?.name.replace("Polo Ralph Lauren · ", "") ?? id;
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  return (
    <div>
      <PageHeader back={{ href: "/admin/inventario", label: "Inventario" }} title="Movimientos de inventario" description="Cada cambio de stock físico o reservado, con su motivo, referencia y responsable. Últimos 300." />
      <form className="mb-6 flex items-end gap-2" role="search">
        <div className="w-72"><label htmlFor="q" className="admin-label">SKU, producto o referencia (n.º de pedido)</label><input id="q" name="q" defaultValue={term} className="admin-input" /></div>
        <button type="submit" className="btn btn-secondary btn-sm">Buscar</button>
      </form>
      {rows.length ? (
        <Table>
          <thead><tr><th>Fecha</th><th>Producto</th><th>Ubicación</th><th className="text-right">Físico</th><th className="text-right">Reservado</th><th className="text-right">Saldo</th><th>Motivo</th><th>Usuario</th></tr></thead>
          <tbody>{rows.map((m) => (
            <tr key={m.id}>
              <td className="whitespace-nowrap text-[12.5px]">{formatDateTime(m.created_at)}</td>
              <td>{m.name ?? "—"}<span className="block font-mono text-[11.5px] text-muted">{m.sku}</span></td>
              <td>{locName(m.location_id)}</td>
              <td className="text-right tabular">{m.delta_on_hand ? sign(m.delta_on_hand) : "—"}</td>
              <td className="text-right tabular">{m.delta_reserved ? sign(m.delta_reserved) : "—"}</td>
              <td className="text-right tabular">{m.on_hand_after ?? "—"}</td>
              <td>{m.reason}{m.ref && <span className="block text-[12px] text-muted">{m.ref}</span>}</td>
              <td className="text-[12.5px]">{m.actor ?? "sistema"}</td>
            </tr>
          ))}</tbody>
        </Table>
      ) : <Empty>Sin movimientos.</Empty>}
    </div>
  );
}
