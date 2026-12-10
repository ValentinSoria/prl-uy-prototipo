"use client";

import { useEffect, useState } from "react";
import { installmentOptions } from "@/lib/commerce/rules";
import type { PaymentMethodConfig } from "@/data/defaults";
import { formatPrice } from "@/lib/utils";
import { track } from "@/lib/client/analytics";

export function RetryPayment({ token, methods, total, currentMethod, label = "Reintentar el pago" }: { token: string; methods: PaymentMethodConfig[]; total: number; currentMethod: string | null; label?: string }) {
  const [methodId, setMethodId] = useState(methods.some((m) => m.id === currentMethod) ? currentMethod! : methods[0]?.id ?? "");
  const [inst, setInst] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const method = methods.find((m) => m.id === methodId);
  const opts = installmentOptions(method, total);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await fetch(`/api/orders/${token}/retry`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ methodId, installments: Math.min(inst, opts.at(-1)?.n ?? 1) }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) { setErr(d?.error ?? "No pudimos iniciar el pago."); setBusy(false); return; }
    window.location.assign(d.redirectUrl);
  };
  return (
    <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
      <div>
        <label htmlFor="retry-method" className="field-label">Medio de pago</label>
        <select id="retry-method" className="field-input" value={methodId} onChange={(e) => { setMethodId(e.target.value); setInst(1); }}>
          {methods.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </div>
      {opts.length > 1 && (
        <div>
          <label htmlFor="retry-inst" className="field-label">Cuotas</label>
          <select id="retry-inst" className="field-input" value={inst} onChange={(e) => setInst(Number(e.target.value))}>
            {opts.map((o) => <option key={o.n} value={o.n}>{o.n === 1 ? "1 pago" : `${o.n} × ${formatPrice(o.amount)}${o.interestFree ? " s/recargo" : ""}`}</option>)}
          </select>
        </div>
      )}
      <button type="submit" className="btn btn-primary" disabled={busy || !methodId}>{busy ? "Redirigiendo…" : label}</button>
      {err && <p className="field-error sm:col-span-3" role="alert">{err}</p>}
    </form>
  );
}

export function SimulateCashPayment({ paymentId, t }: { paymentId: string; t: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" disabled={busy} className="btn btn-secondary btn-sm mt-4" onClick={async () => {
      setBusy(true);
      const r = await fetch("/api/payments/sandbox/simulate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentId, t, outcome: "approved" }) }).catch(() => null);
      const d = await r?.json().catch(() => null);
      if (r?.ok) window.location.assign(d.redirectUrl); else setBusy(false);
    }}>{busy ? "Procesando…" : "Simular el pago en el local (sandbox)"}</button>
  );
}

/** Evento de compra: una sola vez por pedido y navegador. */
export function PurchaseTracker({ number, total, shipping, items }: { number: string; total: number; shipping: number; items: { item_id: string; item_name: string; item_variant: string; price: number; quantity: number }[] }) {
  useEffect(() => {
    const key = `prl.purchase.${number}`;
    if (sessionStorage.getItem(key) || localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    track("purchase", { transaction_id: number, currency: "UYU", value: total, shipping, items });
  }, [number, total, shipping, items]);
  return null;
}
