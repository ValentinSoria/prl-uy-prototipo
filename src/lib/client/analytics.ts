"use client";

/**
 * Capa de medición desacoplada del proveedor.
 * - Los eventos siguen la nomenclatura de comercio electrónico de GA4
 *   (view_item, add_to_cart, begin_checkout, purchase…), que GTM puede
 *   reenviar a GA4 y a Meta (Pixel / Conversions API del lado del servidor).
 * - Solo se envían si la persona aceptó cookies de medición. Sin
 *   consentimiento los eventos se descartan.
 * - Sin NEXT_PUBLIC_GTM_ID no se carga ningún script de terceros: los
 *   eventos quedan en window.dataLayer (útil para validar la implementación).
 */
export const CONSENT_KEY = "prl.consent.v1";
export interface Consent { analytics: boolean; marketing: boolean; ts: number }

export function getConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    return raw ? (JSON.parse(raw) as Consent) : null;
  } catch {
    return null;
  }
}

export function setConsent(c: Omit<Consent, "ts">) {
  const value: Consent = { ...c, ts: Date.now() };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(value));
  } catch {
    /* sin almacenamiento */
  }
  pushRaw({
    event: "consent_update",
    analytics_storage: c.analytics ? "granted" : "denied",
    ad_storage: c.marketing ? "granted" : "denied",
    ad_user_data: c.marketing ? "granted" : "denied",
    ad_personalization: c.marketing ? "granted" : "denied",
  });
  window.dispatchEvent(new CustomEvent("prl:consent", { detail: value }));
}

type W = Window & { dataLayer?: unknown[] };
function pushRaw(obj: Record<string, unknown>) {
  const w = window as W;
  w.dataLayer = w.dataLayer ?? [];
  w.dataLayer.push(obj);
}

export type AnalyticsEvent =
  | "view_item" | "view_item_list" | "search" | "select_item" | "select_variant" | "add_to_wishlist" | "add_to_cart" | "remove_from_cart"
  | "view_cart" | "begin_checkout" | "add_shipping_info" | "add_payment_info" | "purchase" | "select_pickup" | "return_request"
  | "newsletter_signup" | "restock_request" | "size_guide_open";

export function track(event: AnalyticsEvent, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  if (!getConsent()?.analytics) return;
  pushRaw({ ecommerce: null });
  pushRaw({ event, ...(params.items ? { ecommerce: params } : params) });
}
