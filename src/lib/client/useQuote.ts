"use client";

import { useEffect, useRef, useState } from "react";
import type { CartLine, Quote } from "@/lib/commerce/types";

export interface ShippingOptionDTO { id: "standard" | "express"; label: string; cost: number; minDays: number; maxDays: number; note?: string; zoneId: string; zoneName: string; carrier: string }
export type FullQuote = Quote & { shippingOptions: ShippingOptionDTO[]; zoneName: string | null };
export type DeliveryDTO = { type: "shipping"; department: string; city: string; method?: "standard" | "express" } | { type: "pickup"; locationId?: string } | null;

/** Cotiza la bolsa en el servidor cada vez que cambian líneas, cupón o entrega. */
export function useQuote(lines: CartLine[], opts: { promoCode?: string | null; delivery?: DeliveryDTO; enabled?: boolean } = {}) {
  const [quote, setQuote] = useState<FullQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify({ lines, p: opts.promoCode ?? null, d: opts.delivery ?? null });
  const seq = useRef(0);
  const enabled = opts.enabled !== false;

  useEffect(() => {
    if (!enabled) return;
    const body = JSON.parse(key) as { lines: CartLine[]; p: string | null; d: DeliveryDTO };
    if (!body.lines.length) {
      setQuote(null);
      setLoading(false);
      return;
    }
    const id = ++seq.current;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fetch("/api/cart/quote", {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal,
      body: JSON.stringify({ lines: body.lines, promoCode: body.p, delivery: body.d }),
    })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok || !d?.ok) throw new Error(d?.error ?? "No pudimos actualizar la bolsa.");
        if (id === seq.current) setQuote(d.quote as FullQuote);
      })
      .catch((e: Error) => { if (e.name !== "AbortError" && id === seq.current) setError(e.message); })
      .finally(() => { if (id === seq.current) setLoading(false); });
    return () => ctrl.abort();
  }, [key, enabled]);

  return { quote, loading, error };
}
