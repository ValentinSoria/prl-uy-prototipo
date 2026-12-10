import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/data/defaults";
import { canTransitionOrder, canTransitionPayment, evaluatePromotion, formatDeliveryWindow, installmentOptions, nextOrderStatuses, resolveZone, shippingOptionsFor, type PromotionRow } from "@/lib/commerce/rules";

const zones = DEFAULT_SETTINGS.shipping.zones;

describe("zonas de envío", () => {
  it("prioriza zonas con localidades, luego departamento y por último el comodín", () => {
    expect(resolveZone(zones, "Montevideo", "Pocitos")?.id).toBe("montevideo");
    expect(resolveZone(zones, "Canelones", "Ciudad de la Costa")?.id).toBe("metropolitana");
    expect(resolveZone(zones, "Canelones", "Tala")?.id).toBe("interior");
    expect(resolveZone(zones, "Maldonado", "Punta del Este")?.id).toBe("interior");
  });
  it("ignora tildes y mayúsculas", () => {
    expect(resolveZone(zones, "SAN JOSÉ", "ciudad del plata")?.id).toBe("metropolitana");
  });
  it("aplica envío gratis por monto solo al método estándar", () => {
    const mvd = resolveZone(zones, "Montevideo", "Centro");
    const opts = shippingOptionsFor(mvd, { subtotal: 9000, freeShippingThreshold: 9000, promoFreeShipping: false });
    expect(opts.find((o) => o.id === "standard")?.cost).toBe(0);
    expect(opts.find((o) => o.id === "express")?.cost).toBeGreaterThan(0);
    const below = shippingOptionsFor(mvd, { subtotal: 8999, freeShippingThreshold: 9000, promoFreeShipping: false });
    expect(below.find((o) => o.id === "standard")?.cost).toBe(190);
  });
  it("no ofrece métodos deshabilitados ni zonas inexistentes", () => {
    const interior = resolveZone(zones, "Salto", "Salto");
    expect(shippingOptionsFor(interior, { subtotal: 1, freeShippingThreshold: null, promoFreeShipping: false }).map((o) => o.id)).toEqual(["standard"]);
    expect(shippingOptionsFor(null, { subtotal: 1, freeShippingThreshold: null, promoFreeShipping: false })).toEqual([]);
  });
  it("formatea plazos", () => {
    expect(formatDeliveryWindow(0, 0)).toBe("En el día");
    expect(formatDeliveryWindow(1, 1)).toBe("1 día hábil");
    expect(formatDeliveryWindow(2, 4)).toBe("2 a 4 días hábiles");
  });
});

describe("códigos de descuento", () => {
  const base: PromotionRow = { code: "X", description: "", kind: "percent", value: 10, min_subtotal: 0, active: true, starts_at: null, ends_at: null, usage_limit: null, used_count: 0 };
  const now = new Date("2026-12-10T12:00:00Z");
  it("calcula porcentaje, monto fijo y envío gratis", () => {
    expect(evaluatePromotion(base, 5490, now)).toEqual({ ok: true, discount: 549, freeShipping: false });
    expect(evaluatePromotion({ ...base, kind: "fixed", value: 8000 }, 5000, now)).toEqual({ ok: true, discount: 5000, freeShipping: false });
    expect(evaluatePromotion({ ...base, kind: "free_shipping", value: 0 }, 100, now)).toEqual({ ok: true, discount: 0, freeShipping: true });
  });
  it("rechaza inactivos, vencidos, futuros, agotados y bajo el mínimo", () => {
    expect(evaluatePromotion(null, 100, now).ok).toBe(false);
    expect(evaluatePromotion({ ...base, active: false }, 100, now).ok).toBe(false);
    expect(evaluatePromotion({ ...base, ends_at: "2026-12-01T00:00:00Z" }, 100, now).ok).toBe(false);
    expect(evaluatePromotion({ ...base, starts_at: "2026-12-20T00:00:00Z" }, 100, now).ok).toBe(false);
    expect(evaluatePromotion({ ...base, usage_limit: 5, used_count: 5 }, 100, now).ok).toBe(false);
    expect(evaluatePromotion({ ...base, min_subtotal: 5000 }, 4999, now).ok).toBe(false);
  });
});

describe("cuotas", () => {
  it("respeta máximo y cuotas sin recargo del medio", () => {
    const visa = DEFAULT_SETTINGS.payments.methods.find((m) => m.id === "visa");
    const opts = installmentOptions(visa, 5490);
    expect(opts.map((o) => o.n)).toEqual([1, 2, 3, 4, 5, 6, 8, 10, 12]);
    expect(opts.filter((o) => o.interestFree).map((o) => o.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(opts.find((o) => o.n === 6)?.amount).toBe(915);
  });
  it("medios sin cuotas ofrecen un solo pago", () => {
    const mp = DEFAULT_SETTINGS.payments.methods.find((m) => m.id === "mercadopago");
    expect(installmentOptions(mp, 1000)).toEqual([{ n: 1, amount: 1000, interestFree: true }]);
  });
});

describe("máquinas de estado", () => {
  it("pedidos: respeta el tipo de entrega", () => {
    expect(canTransitionOrder("preparing", "ready_for_pickup", "pickup")).toBe(true);
    expect(canTransitionOrder("preparing", "ready_for_pickup", "shipping")).toBe(false);
    expect(canTransitionOrder("preparing", "shipped", "pickup")).toBe(false);
    expect(canTransitionOrder("pending_payment", "shipped", "shipping")).toBe(false);
    expect(canTransitionOrder("cancelled", "paid", "shipping")).toBe(false);
    expect(nextOrderStatuses("ready_for_pickup", "pickup")).toEqual(["picked_up", "cancelled", "refunded"]);
  });
  it("pagos: un pago aprobado no vuelve a rechazado", () => {
    expect(canTransitionPayment("pending", "approved")).toBe(true);
    expect(canTransitionPayment("approved", "rejected")).toBe(false);
    expect(canTransitionPayment("approved", "refunded")).toBe(true);
    expect(canTransitionPayment("rejected", "approved")).toBe(false);
  });
});
