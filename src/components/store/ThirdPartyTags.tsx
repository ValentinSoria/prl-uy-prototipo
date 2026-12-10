"use client";

import { useEffect } from "react";
import { getConsent, type Consent } from "@/lib/client/analytics";

/**
 * Carga de etiquetas de terceros SOLO con consentimiento y SOLO si hay
 * identificadores configurados (variables NEXT_PUBLIC_*). Sin identificadores
 * no se carga nada: los eventos quedan en window.dataLayer.
 *
 * - GTM (recomendado): reenvía los eventos de comercio electrónico a GA4 y Meta.
 * - GA4 directo: alternativa si no se usa GTM.
 * - Meta Pixel directo: solo con consentimiento de marketing (PageView).
 * Usa Google Consent Mode v2: todo arranca en "denied" y se actualiza con la elección.
 */
const GTM = process.env.NEXT_PUBLIC_GTM_ID ?? "";
const GA4 = process.env.NEXT_PUBLIC_GA4_ID ?? "";
const PIXEL = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
const ID_RE = /^[A-Z0-9-]{4,20}$/i;

type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void } };

function addScript(id: string, src: string) {
  if (document.getElementById(id)) return;
  const s = document.createElement("script");
  s.id = id; s.async = true; s.src = src;
  document.head.appendChild(s);
}

function gtag(...args: unknown[]) {
  const w = window as W;
  w.dataLayer = w.dataLayer ?? [];
  // gtag necesita el objeto arguments, no un array
  // eslint-disable-next-line prefer-rest-params
  (function (..._: unknown[]) { w.dataLayer!.push(arguments); })(...args);
}

function apply(c: Consent | null) {
  const analytics = !!c?.analytics, marketing = !!c?.marketing;
  gtag("consent", "update", {
    analytics_storage: analytics ? "granted" : "denied",
    ad_storage: marketing ? "granted" : "denied",
    ad_user_data: marketing ? "granted" : "denied",
    ad_personalization: marketing ? "granted" : "denied",
  });
  if (analytics && GTM && ID_RE.test(GTM)) {
    (window as W).dataLayer!.push({ "gtm.start": Date.now(), event: "gtm.js" });
    addScript("gtm", `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM)}`);
  } else if (analytics && !GTM && GA4 && ID_RE.test(GA4)) {
    addScript("ga4", `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4)}`);
    gtag("js", new Date());
    gtag("config", GA4, { anonymize_ip: true });
  }
  if (marketing && PIXEL && /^\d{6,20}$/.test(PIXEL)) {
    const w = window as W;
    if (!w.fbq) {
      const fbq = ((...a: unknown[]) => { if (fbq.callMethod) fbq.callMethod(...a); else fbq.queue!.push(a); }) as NonNullable<W["fbq"]>;
      fbq.queue = []; fbq.loaded = true; fbq.version = "2.0";
      w.fbq = fbq;
      addScript("meta-pixel", "https://connect.facebook.net/en_US/fbevents.js");
      fbq("init", PIXEL);
      fbq("track", "PageView");
    }
  }
}

export function ThirdPartyTags() {
  useEffect(() => {
    if (!GTM && !GA4 && !PIXEL) return; // prototipo sin identificadores: nada que cargar
    gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", wait_for_update: 500 });
    apply(getConsent());
    const on = (e: Event) => apply((e as CustomEvent<Consent>).detail);
    window.addEventListener("prl:consent", on);
    return () => window.removeEventListener("prl:consent", on);
  }, []);
  return null;
}

export const thirdPartyConfigured = Boolean(GTM || GA4 || PIXEL);
