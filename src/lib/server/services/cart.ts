import "server-only";
import { q, q1 } from "../db/client";
import type { CartLine, Quote, QuotedLine } from "@/lib/commerce/types";
import { evaluatePromotion, resolveZone, shippingOptionsFor, type PromotionRow, type ShippingOption } from "@/lib/commerce/rules";
import { getSettings } from "../repositories/settings";
import { availabilityByVariant } from "./inventory";

export type DeliveryInput =
  | { type: "shipping"; department: string; city: string; method?: "standard" | "express" }
  | { type: "pickup"; locationId?: string }
  | null;

export const MAX_QTY_PER_LINE = 10;

interface VariantInfo {
  id: string; sku: string; size: string; product_id: string; slug: string; name: string; fit: string | null; price: number; price_override: number | null;
  color_code: string; color_name: string; images: { url: string; kind: string }[]; active: boolean; status: string; color_id: string;
}

export function normalizeLines(lines: CartLine[]): CartLine[] {
  const merged = new Map<string, number>();
  for (const l of lines) {
    if (typeof l?.variantId !== "string" || !l.variantId || l.variantId.length > 80) continue;
    const qty = Math.max(1, Math.min(MAX_QTY_PER_LINE, Math.floor(Number(l.qty) || 1)));
    merged.set(l.variantId, Math.min(MAX_QTY_PER_LINE, (merged.get(l.variantId) ?? 0) + qty));
  }
  return [...merged].map(([variantId, qty]) => ({ variantId, qty })).slice(0, 30);
}

export async function quoteCart(rawLines: CartLine[], opts: { promoCode?: string | null; delivery?: DeliveryInput } = {}): Promise<Quote & { shippingOptions: ShippingOption[]; zoneName: string | null }> {
  const lines = normalizeLines(rawLines);
  const ids = lines.map((l) => l.variantId);
  const infos = ids.length
    ? await q<VariantInfo>(
        `select v.id, v.sku, v.size, v.product_id, v.price_override, v.active, v.color_id, p.slug, p.name, p.fit, p.price, p.status, c.code as color_code, c.name as color_name, c.images
         from variants v join products p on p.id = v.product_id join product_colors c on c.id = v.color_id where v.id = any($1)`, [ids])
    : [];
  const byId = new Map(infos.map((i) => [i.id, i]));
  const avail = await availabilityByVariant(ids);

  // Talles y colores del mismo producto para editar la variante desde la bolsa
  const productIds = [...new Set(infos.map((i) => i.product_id))];
  const siblings = productIds.length
    ? await q<{ id: string; product_id: string; size: string; size_sort: number; color_id: string; color_code: string; color_name: string; hex: string }>(
        `select v.id, v.product_id, v.size, v.size_sort, v.color_id, c.code as color_code, c.name as color_name, c.hex
         from variants v join product_colors c on c.id = v.color_id where v.product_id = any($1) and v.active order by c.sort, v.size_sort`, [productIds])
    : [];
  const sibAvail = await availabilityByVariant(siblings.map((s) => s.id));

  const quoted: QuotedLine[] = [];
  const issues: string[] = [];
  for (const l of lines) {
    const info = byId.get(l.variantId);
    if (!info || !info.active || info.status !== "active") {
      issues.push("Un producto de tu bolsa ya no está disponible y se quitó del total.");
      continue;
    }
    const a = avail.get(l.variantId) ?? { available: 0, pickup: 0 };
    let qty = l.qty;
    let issue: QuotedLine["issue"] = null;
    if (a.available <= 0) {
      qty = 0;
      issue = "out_of_stock";
      issues.push(`${info.name} (${info.color_name}, ${info.size}) se agotó.`);
    } else if (qty > a.available) {
      qty = a.available;
      issue = "qty_reduced";
      issues.push(`Quedan ${a.available} unidad(es) de ${info.name} (${info.color_name}, ${info.size}); ajustamos la cantidad.`);
    }
    const unitPrice = info.price_override ?? info.price;
    const sameProduct = siblings.filter((s) => s.product_id === info.product_id);
    const sameColor = sameProduct.filter((s) => s.color_id === info.color_id);
    const colorMap = new Map<string, { code: string; name: string; hex: string; variantIdForSize: string | null }>();
    for (const s of sameProduct) {
      if (!colorMap.has(s.color_code)) colorMap.set(s.color_code, { code: s.color_code, name: s.color_name, hex: s.hex, variantIdForSize: null });
      if (s.size === info.size) colorMap.get(s.color_code)!.variantIdForSize = s.id;
    }
    quoted.push({
      variantId: info.id, productId: info.product_id, slug: info.slug, sku: info.sku, name: info.name, fit: info.fit,
      colorCode: info.color_code, colorName: info.color_name, size: info.size,
      image: info.images.find((i) => i.kind === "front")?.url ?? info.images[0]?.url ?? "",
      unitPrice, qty, requestedQty: l.qty, available: a.available, pickupAvailable: a.pickup, lineTotal: unitPrice * qty, issue,
      sizes: sameColor.map((s) => ({ size: s.size, variantId: s.id, available: sibAvail.get(s.id)?.available ?? 0 })),
      colors: [...colorMap.values()],
    });
  }

  const subtotal = quoted.reduce((acc, l) => acc + l.lineTotal, 0);
  const settings = await getSettings();

  // Promoción
  let discount = 0, freeShipping = false, promo: Quote["promo"] = null, promoError: string | null = null;
  if (opts.promoCode) {
    const code = opts.promoCode.trim().toUpperCase().slice(0, 40);
    const row = await q1<PromotionRow>("select * from promotions where code = $1", [code]);
    const ev = evaluatePromotion(row, subtotal);
    if (ev.ok) { discount = ev.discount; freeShipping = ev.freeShipping; promo = { code: row!.code, description: row!.description, kind: row!.kind }; }
    else promoError = ev.error;
  }

  // Envío
  let shippingCost: number | null = null;
  let shippingOptions: ShippingOption[] = [];
  let zoneName: string | null = null;
  const d = opts.delivery;
  if (d?.type === "pickup") {
    shippingCost = settings.pickup.free ? 0 : settings.pickup.cost;
  } else if (d?.type === "shipping" && d.department) {
    const zone = resolveZone(settings.shipping.zones, d.department, d.city ?? "");
    zoneName = zone?.name ?? null;
    shippingOptions = shippingOptionsFor(zone, { subtotal: subtotal - discount, freeShippingThreshold: settings.shipping.freeShippingThreshold, promoFreeShipping: freeShipping });
    const chosen = shippingOptions.find((o) => o.id === (d.method ?? "standard")) ?? shippingOptions[0];
    shippingCost = chosen ? chosen.cost : null;
  }

  const total = Math.max(0, subtotal - discount) + (shippingCost ?? 0);
  return {
    lines: quoted, subtotal, discount, shippingCost, total, promo, promoError, freeShipping,
    itemCount: quoted.reduce((a, l) => a + l.qty, 0), issues, shippingOptions, zoneName,
  };
}
