/**
 * Reglas comerciales puras (sin acceso a datos): envíos, promociones,
 * cuotas y máquinas de estado. Se usan en servidor y se testean con Vitest.
 */
import type { PaymentMethodConfig, ShippingZoneConfig } from "@/data/defaults";
import type { OrderStatus, PaymentStatus } from "./types";
import { normalizeText } from "@/lib/utils";

// ── Envíos ───────────────────────────────────────────────────
export function resolveZone(zones: ShippingZoneConfig[], department: string, city: string): ShippingZoneConfig | null {
  const dep = normalizeText(department);
  const loc = normalizeText(city);
  // 1) Zonas con localidades explícitas
  for (const z of zones) {
    if (z.localities?.length && z.departments.some((d) => normalizeText(d) === dep) && z.localities.some((l) => normalizeText(l) === loc)) return z;
  }
  // 2) Zonas por departamento completo
  for (const z of zones) {
    if (!z.localities?.length && z.departments.some((d) => normalizeText(d) === dep)) return z;
  }
  // 3) Comodín ("*")
  return zones.find((z) => z.departments.includes("*")) ?? null;
}

export interface ShippingOption { id: "standard" | "express"; label: string; cost: number; minDays: number; maxDays: number; note?: string; zoneId: string; zoneName: string; carrier: string }

export function shippingOptionsFor(zone: ShippingZoneConfig | null, opts: { subtotal: number; freeShippingThreshold: number | null; promoFreeShipping: boolean }): ShippingOption[] {
  if (!zone) return [];
  const out: ShippingOption[] = [];
  for (const id of ["standard", "express"] as const) {
    const m = zone.methods[id];
    if (!m?.enabled) continue;
    const free = id === "standard" && (opts.promoFreeShipping || (opts.freeShippingThreshold != null && opts.subtotal >= opts.freeShippingThreshold));
    out.push({ id, label: m.label, cost: free ? 0 : m.cost, minDays: m.minDays, maxDays: m.maxDays, note: m.note, zoneId: zone.id, zoneName: zone.name, carrier: zone.carrier });
  }
  return out;
}

export function formatDeliveryWindow(minDays: number, maxDays: number) {
  if (maxDays === 0) return "En el día";
  if (minDays === maxDays) return `${minDays} día${minDays === 1 ? "" : "s"} hábil${minDays === 1 ? "" : "es"}`;
  return `${minDays} a ${maxDays} días hábiles`;
}

// ── Promociones ──────────────────────────────────────────────
export interface PromotionRow { code: string; description: string; kind: "percent" | "fixed" | "free_shipping"; value: number; min_subtotal: number; active: boolean; starts_at: string | null; ends_at: string | null; usage_limit: number | null; used_count: number }

export function evaluatePromotion(p: PromotionRow | null, subtotal: number, now = new Date()): { ok: true; discount: number; freeShipping: boolean } | { ok: false; error: string } {
  if (!p || !p.active) return { ok: false, error: "El código ingresado no es válido." };
  if (p.starts_at && new Date(p.starts_at) > now) return { ok: false, error: "Este código todavía no está vigente." };
  if (p.ends_at && new Date(p.ends_at) < now) return { ok: false, error: "Este código ya no está vigente." };
  if (p.usage_limit != null && p.used_count >= p.usage_limit) return { ok: false, error: "Este código alcanzó su límite de uso." };
  if (subtotal < p.min_subtotal) return { ok: false, error: `Este código aplica en compras desde $ ${p.min_subtotal.toLocaleString("es-UY")}.` };
  if (p.kind === "percent") return { ok: true, discount: Math.round((subtotal * Math.min(p.value, 100)) / 100), freeShipping: false };
  if (p.kind === "fixed") return { ok: true, discount: Math.min(p.value, subtotal), freeShipping: false };
  return { ok: true, discount: 0, freeShipping: true };
}

// ── Cuotas ───────────────────────────────────────────────────
export function installmentOptions(method: PaymentMethodConfig | undefined, total: number) {
  const max = method?.installments?.max ?? 1;
  const free = method?.installments?.interestFree ?? 1;
  const out: { n: number; amount: number; interestFree: boolean }[] = [];
  for (const n of [1, 2, 3, 4, 5, 6, 8, 10, 12]) {
    if (n > max) break;
    // Las cuotas con recargo dependen del emisor: se informa que el recargo lo define la tarjeta.
    out.push({ n, amount: Math.ceil(total / n), interestFree: n <= free });
  }
  return out;
}

// ── Estados de pedido ────────────────────────────────────────
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pago pendiente",
  paid: "Pago aprobado",
  preparing: "En preparación",
  ready_for_pickup: "Listo para retirar",
  shipped: "En camino",
  delivered: "Entregado",
  picked_up: "Retirado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobado",
  rejected: "Rechazado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};

const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["paid", "cancelled"],
  paid: ["preparing", "cancelled", "refunded"],
  preparing: ["ready_for_pickup", "shipped", "cancelled", "refunded"],
  ready_for_pickup: ["picked_up", "cancelled", "refunded"],
  shipped: ["delivered"],
  delivered: ["refunded"],
  picked_up: ["refunded"],
  cancelled: [],
  refunded: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus, fulfillment: "shipping" | "pickup") {
  if (!ORDER_TRANSITIONS[from]?.includes(to)) return false;
  if (to === "ready_for_pickup" || to === "picked_up") return fulfillment === "pickup";
  if (to === "shipped" || to === "delivered") return fulfillment === "shipping";
  return true;
}
export function nextOrderStatuses(from: OrderStatus, fulfillment: "shipping" | "pickup") {
  return (ORDER_TRANSITIONS[from] ?? []).filter((to) => canTransitionOrder(from, to, fulfillment));
}

const PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  pending: ["approved", "rejected", "cancelled"],
  approved: ["refunded"],
  rejected: [],
  cancelled: [],
  refunded: [],
};
export function canTransitionPayment(from: PaymentStatus, to: PaymentStatus) {
  return from === to || PAYMENT_TRANSITIONS[from].includes(to);
}

/** Pasos visibles para el cliente en el seguimiento */
export function trackingSteps(fulfillment: "shipping" | "pickup") {
  return fulfillment === "pickup"
    ? (["paid", "preparing", "ready_for_pickup", "picked_up"] as OrderStatus[])
    : (["paid", "preparing", "shipped", "delivered"] as OrderStatus[]);
}
