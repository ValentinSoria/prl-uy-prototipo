/**
 * Integración con base Postgres real (PGlite en memoria, mismas migraciones y seed):
 * reservas sin sobreventa, idempotencia de pedidos y de webhooks, firma de webhooks,
 * revalidación de totales y vencimiento de reservas.
 */
import { beforeAll, describe, expect, it } from "vitest";

process.env.PGLITE_DIR = "memory://";
process.env.DEMO_MODE = "true";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-0123456789";
process.env.ADMIN_SEED_PASSWORD = "Test-Admin-2026!";

type Mods = {
  db: typeof import("@/lib/server/db/client");
  orders: typeof import("@/lib/server/services/orders");
  cart: typeof import("@/lib/server/services/cart");
  inv: typeof import("@/lib/server/services/inventory");
  pay: typeof import("@/lib/server/integrations/payments/providers");
};
let m: Mods;

beforeAll(async () => {
  m = {
    db: await import("@/lib/server/db/client"),
    orders: await import("@/lib/server/services/orders"),
    cart: await import("@/lib/server/services/cart"),
    inv: await import("@/lib/server/services/inventory"),
    pay: await import("@/lib/server/integrations/payments/providers"),
  };
  await m.db.q("select 1"); // migra y siembra
}, 120_000);

let keyN = 0;
const key = () => `test-idem-${Date.now()}-${++keyN}-xxxxxxxx`;

async function input(variantId: string, qty = 1, over: Record<string, unknown> = {}) {
  const lines = [{ variantId, qty }];
  const quote = await m.cart.quoteCart(lines, { delivery: { type: "pickup", locationId: "punta-carretas" } });
  return {
    idempotencyKey: key(),
    lines,
    contact: { email: "test@example.com", firstName: "Ana", lastName: "Test", phone: "099123456", document: "1.234.567-2" },
    delivery: { type: "pickup" as const, locationId: "punta-carretas", person: { who: "self" as const } },
    billing: { type: "final" as const },
    payment: { methodId: "visa", installments: 1 },
    promoCode: null,
    notes: "",
    marketingOptIn: false,
    acceptTerms: true as const,
    expectedTotal: quote.total!,
    ...over,
  };
}

async function stockOf(variantId: string) {
  return m.db.q<{ location_id: string; on_hand: number; reserved: number }>("select location_id, on_hand, reserved from inventory where variant_id = $1 order by location_id", [variantId]);
}

/** Deja una variante con exactamente `n` unidades, todas en la tienda. */
async function setStock(variantId: string, n: number) {
  await m.inv.setOnHand(variantId, "punta-carretas", n, "test", "test");
  await m.inv.setOnHand(variantId, "deposito", 0, "test", "test");
}

async function paymentOf(orderNumber: string) {
  return (await m.db.q1<{ id: string; status: string; order_id: string }>("select p.id, p.status, p.order_id from payments p join orders o on o.id = p.order_id where o.number = $1 order by p.created_at desc limit 1", [orderNumber]))!;
}

async function aVariant(offset: number) {
  const v = await m.db.q1<{ id: string }>("select v.id from variants v join products p on p.id = v.product_id and p.status = 'active' where v.active order by v.id offset $1 limit 1", [offset]);
  return v!.id;
}

describe("seed de demostración", () => {
  it("carga un catálogo de demostración de 30 a 40 productos marcados como demo", async () => {
    const r = await m.db.q1<{ n: number; demo: number }>("select count(*)::int as n, count(*) filter (where is_demo)::int as demo from products where status = 'active'");
    expect(r!.n).toBeGreaterThanOrEqual(30);
    expect(r!.n).toBeLessThanOrEqual(40);
    expect(r!.demo).toBe(r!.n);
  });
});

describe("pedidos y stock", () => {
  it("no vende más unidades que las disponibles, aun con compras simultáneas", async () => {
    const v = await aVariant(3);
    await setStock(v, 1);
    const [a, b] = await Promise.all([m.orders.createOrder(await input(v), { customerId: null }), m.orders.createOrder(await input(v), { customerId: null })]);
    const oks = [a, b].filter((r) => r.ok);
    const fails = [a, b].filter((r) => !r.ok);
    expect(oks).toHaveLength(1);
    expect(fails).toHaveLength(1);
    expect(fails[0].ok === false && ["out_of_stock", "cart_changed"].includes(fails[0].code)).toBe(true);
    const s = await stockOf(v);
    const store = s.find((x) => x.location_id === "punta-carretas")!;
    expect(store.reserved).toBe(1);
    expect(store.on_hand - store.reserved).toBe(0);
  });

  it("es idempotente: el mismo intento de compra devuelve el mismo pedido", async () => {
    const v = await aVariant(7);
    await setStock(v, 5);
    const body = await input(v);
    const r1 = await m.orders.createOrder(body, { customerId: null });
    const r2 = await m.orders.createOrder(body, { customerId: null });
    expect(r1.ok && r2.ok).toBe(true);
    if (r1.ok && r2.ok) {
      expect(r2.orderNumber).toBe(r1.orderNumber);
      expect(r2.replay).toBe(true);
    }
    const s = await stockOf(v);
    expect(s.find((x) => x.location_id === "punta-carretas")!.reserved).toBe(1);
  });

  it("rechaza un total que no coincide con el recalculado en el servidor", async () => {
    const v = await aVariant(11);
    await setStock(v, 2);
    const r = await m.orders.createOrder(await input(v, 1, { expectedTotal: 1 }), { customerId: null });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("total_changed");
  });

  it("rechaza cuotas por encima del máximo del medio de pago", async () => {
    const v = await aVariant(12);
    await setStock(v, 2);
    const r = await m.orders.createOrder(await input(v, 1, { payment: { methodId: "debit", installments: 6 } }), { customerId: null });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("installments");
  });
});

describe("pagos y webhooks", () => {
  it("aprueba una sola vez aunque el webhook llegue repetido, y descuenta el stock", async () => {
    const v = await aVariant(15);
    await setStock(v, 3);
    const r = await m.orders.createOrder(await input(v, 2), { customerId: null });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const p = await paymentOf(r.orderNumber);
    const update = { provider: "sandbox", eventId: `evt-${p.id}`, paymentId: p.id, status: "approved" as const };
    const first = await m.orders.applyPaymentUpdate(update);
    const second = await m.orders.applyPaymentUpdate(update);
    expect(second.result).toBe("duplicate");
    expect(first.result).not.toBe("duplicate");
    const o = await m.db.q1<{ status: string; payment_status: string }>("select status, payment_status from orders where number = $1", [r.orderNumber]);
    expect(o).toEqual({ status: "paid", payment_status: "approved" });
    const store = (await stockOf(v)).find((x) => x.location_id === "punta-carretas")!;
    expect(store).toMatchObject({ on_hand: 1, reserved: 0 });
    // un rechazo posterior (otro evento) no revierte un pago aprobado
    await m.orders.applyPaymentUpdate({ ...update, eventId: `evt2-${p.id}`, status: "rejected" });
    expect((await paymentOf(r.orderNumber)).status).toBe("approved");
  });

  it("verifica la firma HMAC del webhook de la pasarela de prueba", async () => {
    const body = JSON.stringify({ id: "evt-x", paymentId: "00000000-0000-0000-0000-000000000000", status: "approved" });
    const good = new Request("http://x/api/webhooks/sandbox", { method: "POST", headers: { "x-sandbox-signature": m.pay.signSandboxBody(body) }, body });
    await expect(m.pay.sandboxProvider.parseWebhook(good, body)).resolves.toMatchObject({ eventId: "evt-x", status: "approved" });
    const bad = new Request("http://x/api/webhooks/sandbox", { method: "POST", headers: { "x-sandbox-signature": "falsa" }, body });
    await expect(m.pay.sandboxProvider.parseWebhook(bad, body)).rejects.toThrow("invalid-signature");
    const tampered = body.replace("approved", "refunded");
    await expect(m.pay.sandboxProvider.parseWebhook(new Request("http://x", { method: "POST", headers: { "x-sandbox-signature": m.pay.signSandboxBody(body) }, body: tampered }), tampered)).rejects.toThrow("invalid-signature");
  });

  it("libera la reserva y cancela el pedido cuando vence el plazo de pago", async () => {
    const v = await aVariant(19);
    await setStock(v, 1);
    const r = await m.orders.createOrder(await input(v), { customerId: null });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await m.db.q("update orders set reservation_expires_at = now() - interval '1 minute' where number = $1", [r.orderNumber]);
    const n = await m.orders.expireReservations(true);
    expect(n).toBeGreaterThanOrEqual(1);
    const o = await m.db.q1<{ status: string }>("select status from orders where number = $1", [r.orderNumber]);
    expect(o!.status).toBe("cancelled");
    expect((await stockOf(v)).find((x) => x.location_id === "punta-carretas")!.reserved).toBe(0);
  });

  it("no permite fijar stock por debajo de lo reservado", async () => {
    const v = await aVariant(23);
    await setStock(v, 2);
    const r = await m.orders.createOrder(await input(v, 2), { customerId: null });
    expect(r.ok).toBe(true);
    await expect(m.inv.setOnHand(v, "punta-carretas", 1, "test", "test")).rejects.toThrow(/reservada/);
  });
});
