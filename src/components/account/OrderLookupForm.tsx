"use client";

import { useState } from "react";

export function OrderLookupForm({ initialNumber = "", next = "pedido", cta = "Ver mi pedido" }: { initialNumber?: string; next?: "pedido" | "solicitudes"; cta?: string }) {
  const [number, setNumber] = useState(initialNumber);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!number.trim() || !email.trim()) { setErr("Completá el número de pedido y el correo."); return; }
    setBusy(true);
    const r = await fetch("/api/orders/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ number, email, next }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) { setErr(d?.error ?? "No pudimos buscar el pedido."); setBusy(false); return; }
    window.location.assign(d.redirectUrl);
  };
  return (
    <form onSubmit={submit} className="mt-8 grid max-w-lg gap-4" noValidate>
      <div><label htmlFor="lk-number" className="field-label">Número de pedido</label><input id="lk-number" className="field-input uppercase" placeholder="PRL-100123" value={number} onChange={(e) => setNumber(e.target.value)} maxLength={20} autoComplete="off" /></div>
      <div><label htmlFor="lk-email" className="field-label">Correo electrónico</label><input id="lk-email" type="email" className="field-input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={120} /></div>
      {err && <p className="field-error" role="alert">{err}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Buscando…" : cta}</button>
    </form>
  );
}
