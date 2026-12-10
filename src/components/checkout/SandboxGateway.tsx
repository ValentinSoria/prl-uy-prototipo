"use client";

import Link from "next/link";
import { useState } from "react";

export function SandboxGateway({ paymentId, t, status, orderStatus, isCash, returnUrl }: { paymentId: string; t: string; status: string; orderStatus: string; isCash: boolean; returnUrl: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const simulate = async (outcome: "approved" | "rejected" | "pending" | "cancelled") => {
    setBusy(outcome);
    setErr(null);
    const r = await fetch("/api/payments/sandbox/simulate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentId, t, outcome }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) { setErr(d?.error ?? "No se pudo simular el pago."); setBusy(null); return; }
    window.location.assign(d.redirectUrl);
  };
  if (status !== "pending" || orderStatus !== "pending_payment") {
    return (
      <div className="mt-8">
        <p className="text-[14px]">Este intento de pago ya fue procesado ({status}).</p>
        <Link href={returnUrl} className="btn btn-primary mt-5 w-full">Ver el pedido</Link>
      </div>
    );
  }
  return (
    <div className="mt-8 grid gap-3">
      {isCash ? (
        <>
          <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => simulate("pending")}>{busy === "pending" ? "Generando…" : "Generar código de pago"}</button>
          <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => simulate("approved")}>{busy === "approved" ? "Procesando…" : "Simular pago en el local de cobranza"}</button>
        </>
      ) : (
        <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => simulate("approved")}>{busy === "approved" ? "Procesando…" : "Simular pago aprobado"}</button>
      )}
      <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => simulate("rejected")}>{busy === "rejected" ? "Procesando…" : "Simular pago rechazado"}</button>
      <button type="button" className="btn text-[12px] underline underline-offset-4" disabled={!!busy} onClick={() => simulate("cancelled")}>Cancelar y volver a la tienda</button>
      {err && <p className="field-error" role="alert">{err}</p>}
      <p className="mt-2 text-[12px] text-muted">El resultado se envía a la tienda como un webhook firmado (HMAC), igual que lo haría una pasarela real, y se procesa de forma idempotente.</p>
    </div>
  );
}
