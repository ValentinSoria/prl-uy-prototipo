import "server-only";
import type { Queryable } from "../db/client";
import { q, tx } from "../db/client";

export class OutOfStockError extends Error {
  constructor(public variantId: string) {
    super(`Sin stock suficiente para ${variantId}`);
  }
}

interface InvRow { location_id: string; on_hand: number; reserved: number; pickup_enabled: boolean; ship_from: boolean; kind: string; sort: number }

/**
 * Elige de qué ubicación sale una línea.
 * - Retiro: primero tiendas con retiro habilitado (listo en horas); si no alcanza, depósito (requiere traslado).
 * - Envío: primero depósito; si no alcanza, tienda con "envío desde sucursal".
 */
export async function allocate(t: Queryable, variantId: string, qty: number, fulfillment: "shipping" | "pickup", pickupLocationId?: string) {
  const rows = await t.query<InvRow>(
    `select i.location_id, i.on_hand, i.reserved, l.pickup_enabled, l.ship_from, l.kind, l.sort
     from inventory i join locations l on l.id = i.location_id and l.active where i.variant_id = $1`, [variantId]);
  const free = (r: InvRow) => r.on_hand - r.reserved;
  const candidates = rows.filter((r) => free(r) >= qty && (r.ship_from || r.pickup_enabled));
  const rank = (r: InvRow) => {
    if (fulfillment === "pickup") return r.location_id === pickupLocationId ? 0 : r.kind === "warehouse" ? 1 : 2;
    return r.kind === "warehouse" ? 0 : r.ship_from ? 1 : 9;
  };
  candidates.sort((a, b) => rank(a) - rank(b) || a.sort - b.sort);
  const pick = candidates[0];
  if (!pick || (fulfillment === "shipping" && !pick.ship_from && pick.kind !== "warehouse")) throw new OutOfStockError(variantId);
  return { locationId: pick.location_id, needsTransfer: fulfillment === "pickup" && pick.location_id !== pickupLocationId };
}

/** Reserva atómica: la condición en el UPDATE impide la sobreventa aun con compras simultáneas. */
export async function reserve(t: Queryable, variantId: string, locationId: string, qty: number, ref: string) {
  const r = await t.query("update inventory set reserved = reserved + $3, updated_at = now() where variant_id = $1 and location_id = $2 and on_hand - reserved >= $3 returning on_hand", [variantId, locationId, qty]);
  if (!r.length) throw new OutOfStockError(variantId);
  await t.query("insert into inventory_movements (variant_id, location_id, delta_reserved, reason, ref, actor) values ($1,$2,$3,'Reserva por pedido',$4,'sistema')", [variantId, locationId, qty, ref]);
}

export async function release(t: Queryable, variantId: string, locationId: string, qty: number, ref: string, reason = "Liberación de reserva") {
  await t.query("update inventory set reserved = greatest(reserved - $3, 0), updated_at = now() where variant_id = $1 and location_id = $2", [variantId, locationId, qty]);
  await t.query("insert into inventory_movements (variant_id, location_id, delta_reserved, reason, ref, actor) values ($1,$2,$3,$4,$5,'sistema')", [variantId, locationId, -qty, reason, ref]);
}

/** Confirma la venta: descuenta stock físico y la reserva. */
export async function commit(t: Queryable, variantId: string, locationId: string, qty: number, ref: string) {
  const r = await t.query<{ on_hand: number }>(
    "update inventory set on_hand = on_hand - $3, reserved = greatest(reserved - $3, 0), updated_at = now() where variant_id = $1 and location_id = $2 and on_hand >= $3 returning on_hand",
    [variantId, locationId, qty]);
  if (!r.length) throw new OutOfStockError(variantId);
  await t.query("insert into inventory_movements (variant_id, location_id, delta_on_hand, delta_reserved, on_hand_after, reason, ref, actor) values ($1,$2,$3,$4,$5,'Venta confirmada',$6,'sistema')", [variantId, locationId, -qty, -qty, r[0].on_hand, ref]);
}

/** Venta directa sin reserva previa (p. ej. pago aprobado después de vencida la reserva). */
export async function commitWithoutReservation(t: Queryable, variantId: string, locationId: string, qty: number, ref: string) {
  const r = await t.query<{ on_hand: number }>(
    "update inventory set on_hand = on_hand - $3, updated_at = now() where variant_id = $1 and location_id = $2 and on_hand - reserved >= $3 returning on_hand", [variantId, locationId, qty]);
  if (!r.length) throw new OutOfStockError(variantId);
  await t.query("insert into inventory_movements (variant_id, location_id, delta_on_hand, on_hand_after, reason, ref, actor) values ($1,$2,$3,$4,'Venta confirmada (sin reserva)',$5,'sistema')", [variantId, locationId, -qty, r[0].on_hand, ref]);
}

export async function restock(t: Queryable, variantId: string, locationId: string, qty: number, ref: string, reason: string, actor: string) {
  const r = await t.query<{ on_hand: number }>("update inventory set on_hand = on_hand + $3, updated_at = now() where variant_id = $1 and location_id = $2 returning on_hand", [variantId, locationId, qty]);
  await t.query("insert into inventory_movements (variant_id, location_id, delta_on_hand, on_hand_after, reason, ref, actor) values ($1,$2,$3,$4,$5,$6,$7)", [variantId, locationId, qty, r[0]?.on_hand ?? null, reason, ref, actor]);
}

/** Ajuste manual desde administración (fija el stock físico). */
export async function setOnHand(variantId: string, locationId: string, onHand: number, reason: string, actor: string) {
  return tx(async (t) => {
    const cur = await t.query<{ on_hand: number; reserved: number }>("select on_hand, reserved from inventory where variant_id = $1 and location_id = $2 for update", [variantId, locationId]);
    if (!cur.length) {
      await t.query("insert into inventory (variant_id, location_id, on_hand) values ($1,$2,0)", [variantId, locationId]);
      cur.push({ on_hand: 0, reserved: 0 });
    }
    const { on_hand, reserved } = cur[0];
    if (onHand < reserved) throw new Error(`No se puede fijar el stock en ${onHand}: hay ${reserved} unidad(es) reservada(s) por pedidos en curso.`);
    const delta = onHand - on_hand;
    if (delta === 0) return { previous: on_hand, delta };
    await t.query("update inventory set on_hand = $3, updated_at = now() where variant_id = $1 and location_id = $2", [variantId, locationId, onHand]);
    await t.query("insert into inventory_movements (variant_id, location_id, delta_on_hand, on_hand_after, reason, actor) values ($1,$2,$3,$4,$5,$6)", [variantId, locationId, delta, onHand, reason, actor]);
    return { previous: on_hand, delta };
  });
}

export async function availabilityByVariant(variantIds: string[]) {
  if (!variantIds.length) return new Map<string, { available: number; pickup: number }>();
  const rows = await q<{ variant_id: string; available: number; pickup: number }>(
    `select i.variant_id,
       coalesce(sum(greatest(i.on_hand - i.reserved,0)) filter (where l.ship_from or l.pickup_enabled),0)::int as available,
       coalesce(sum(greatest(i.on_hand - i.reserved,0)) filter (where l.pickup_enabled),0)::int as pickup
     from inventory i join locations l on l.id = i.location_id and l.active where i.variant_id = any($1) group by i.variant_id`, [variantIds]);
  return new Map(rows.map((r) => [r.variant_id, { available: r.available, pickup: r.pickup }]));
}

/**
 * "Avisame cuando vuelva": notifica a quienes lo pidieron si la variante tiene
 * stock vendible. Se llama después de ajustes, importaciones y reingresos.
 */
export async function notifyRestock(variantIds: string[]) {
  if (!variantIds.length) return 0;
  const avail = await availabilityByVariant(variantIds);
  const ready = variantIds.filter((id) => (avail.get(id)?.available ?? 0) > 0);
  if (!ready.length) return 0;
  const { sendEmail } = await import("./notifications");
  const rows = await q<{ id: number; email: string; name: string; color: string; size: string; slug: string }>(
    `select r.id, r.email, p.name, c.name as color, v.size, p.slug from restock_requests r
     join variants v on v.id = r.variant_id join products p on p.id = v.product_id join product_colors c on c.id = v.color_id
     where r.notified_at is null and r.variant_id = any($1) and p.status = 'active'`, [ready]);
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  for (const r of rows) {
    await sendEmail(r.email, `Volvió: ${r.name}`, "restock_available", [
      "Hola:", "", `El producto que esperabas volvió a estar disponible: ${r.name}, ${r.color}, talle ${r.size}.`,
      `${site}/producto/${r.slug}`, "", "Las unidades son limitadas y no se reservan hasta que completes la compra.",
    ], { variant: r.id });
    await q("update restock_requests set notified_at = now() where id = $1", [r.id]);
  }
  return rows.length;
}
