"use client";

import Link from "next/link";
import { useState } from "react";
import { IconAlert, IconCheck } from "@/components/ui/icons";

type Errors = Record<string, string>;

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const d = await r?.json().catch(() => null);
  return { ok: !!r?.ok, data: d as { error?: string; fields?: Errors; number?: string; id?: number } | null };
}

function Err({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p id={id} className="field-error"><IconAlert size={15} className="mt-px shrink-0" />{msg}</p> : null;
}

function Done({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-8 border border-success/30 bg-success-bg p-6" role="status">
      <p className="flex items-center gap-2 font-display text-2xl text-ink"><IconCheck size={22} className="text-success" />{title}</p>
      <div className="mt-3 text-[14.5px] text-ink-soft">{children}</div>
    </div>
  );
}

// ── Contacto ─────────────────────────────────────────────────
const TOPICS = [
  { id: "pedido", label: "Un pedido" }, { id: "producto", label: "Un producto o talle" }, { id: "cambios", label: "Cambios y devoluciones" },
  { id: "tienda", label: "La tienda de Punta Carretas" }, { id: "datos", label: "Mis datos personales" }, { id: "otro", label: "Otro tema" },
];

export function ContactForm({ initialTopic = "", initialOrder = "" }: { initialTopic?: string; initialOrder?: string }) {
  const [f, setF] = useState({ name: "", email: "", phone: "", topic: TOPICS.some((t) => t.id === initialTopic) ? initialTopic : initialOrder ? "pedido" : "", orderNumber: initialOrder, message: "", website: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f, v: string) => { setF((c) => ({ ...c, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe: Errors = {};
    if (f.name.trim().length < 2) fe.name = "Ingresá tu nombre.";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) fe.email = "Ingresá un correo válido.";
    if (!f.topic) fe.topic = "Elegí un motivo.";
    if (f.message.trim().length < 10) fe.message = "Contanos un poco más (mínimo 10 caracteres).";
    setErrors(fe);
    if (Object.keys(fe).length) { document.getElementById(`c-${Object.keys(fe)[0]}`)?.focus(); return; }
    setBusy(true); setErr(null);
    const { ok, data } = await post("/api/contact", f);
    setBusy(false);
    if (!ok) { if (data?.fields) setErrors(data.fields); setErr(data?.error ?? "No pudimos enviar tu consulta. Probá de nuevo."); return; }
    setDone(data!.id!);
  };
  if (done) return <Done title="Recibimos tu consulta">Número de consulta: <strong className="text-ink">#{done}</strong>. Te respondemos por correo a {f.email}.</Done>;
  const input = (k: "name" | "email" | "phone" | "orderNumber", label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, optional = false) => (
    <div>
      <label htmlFor={`c-${k}`} className="field-label">{label}{optional && <span className="ml-1 normal-case tracking-normal text-muted">(opcional)</span>}</label>
      <input id={`c-${k}`} className="field-input" value={f[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `c-${k}-err` : undefined} {...extra} />
      <Err id={`c-${k}-err`} msg={errors[k]} />
    </div>
  );
  return (
    <form onSubmit={submit} className="mt-8 grid gap-4 sm:grid-cols-2" noValidate>
      {input("name", "Nombre y apellido", { autoComplete: "name", maxLength: 80 })}
      {input("email", "Correo electrónico", { type: "email", autoComplete: "email", maxLength: 120 })}
      {input("phone", "Celular", { type: "tel", autoComplete: "tel", maxLength: 20 }, true)}
      <div>
        <label htmlFor="c-topic" className="field-label">Motivo</label>
        <select id="c-topic" className="field-input" value={f.topic} onChange={(e) => set("topic", e.target.value)} aria-invalid={!!errors.topic}>
          <option value="">Elegí un motivo…</option>
          {TOPICS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <Err id="c-topic-err" msg={errors.topic} />
      </div>
      {(f.topic === "pedido" || f.topic === "cambios") && input("orderNumber", "Número de pedido", { maxLength: 20, placeholder: "PRL-100123" }, true)}
      <div className="sm:col-span-2">
        <label htmlFor="c-message" className="field-label">Mensaje</label>
        <textarea id="c-message" rows={5} className="field-input" value={f.message} onChange={(e) => set("message", e.target.value)} maxLength={2000} aria-invalid={!!errors.message} aria-describedby={errors.message ? "c-message-err" : undefined} />
        <Err id="c-message-err" msg={errors.message} />
      </div>
      <div className="hidden" aria-hidden="true"><label htmlFor="c-website">No completar</label><input id="c-website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set("website", e.target.value)} /></div>
      {err && <p className="field-error sm:col-span-2" role="alert">{err}</p>}
      <p className="text-[12.5px] text-muted sm:col-span-2">Usamos estos datos solo para responder tu consulta. <Link href="/privacidad" className="link-text">Política de privacidad</Link> (borrador).</p>
      <button type="submit" className="btn btn-primary justify-self-start" disabled={busy}>{busy ? "Enviando…" : "Enviar consulta"}</button>
    </form>
  );
}

// ── Botón de arrepentimiento ─────────────────────────────────
export function WithdrawalForm({ initialOrder = "", days }: { initialOrder?: string; days: number }) {
  const [f, setF] = useState({ orderNumber: initialOrder, email: "", reason: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe: Errors = {};
    if (f.orderNumber.trim().length < 4) fe.orderNumber = "Ingresá el número de pedido.";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) fe.email = "Ingresá el correo usado en la compra.";
    setErrors(fe);
    if (Object.keys(fe).length) return;
    setBusy(true); setErr(null);
    const { ok, data } = await post("/api/returns", { orderNumber: f.orderNumber, email: f.email, kind: "withdrawal", reason: f.reason });
    setBusy(false);
    if (!ok) { setErr(data?.error ?? "No pudimos registrar la solicitud."); return; }
    setDone(data!.number!);
  };
  if (done) return <Done title="Registramos tu arrepentimiento">Número de solicitud: <strong className="text-ink">{done}</strong>. Te enviamos la constancia por correo con los próximos pasos para la devolución del producto y el reintegro del pago.</Done>;
  return (
    <form onSubmit={submit} className="mt-8 grid max-w-lg gap-4" noValidate>
      <div><label htmlFor="w-order" className="field-label">Número de pedido</label><input id="w-order" className="field-input uppercase" placeholder="PRL-100123" maxLength={20} value={f.orderNumber} onChange={(e) => setF({ ...f, orderNumber: e.target.value })} aria-invalid={!!errors.orderNumber} aria-describedby={errors.orderNumber ? "w-order-err" : undefined} /><Err id="w-order-err" msg={errors.orderNumber} /></div>
      <div><label htmlFor="w-email" className="field-label">Correo usado en la compra</label><input id="w-email" type="email" autoComplete="email" className="field-input" maxLength={120} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-invalid={!!errors.email} aria-describedby={errors.email ? "w-email-err" : undefined} /><Err id="w-email-err" msg={errors.email} /></div>
      <div><label htmlFor="w-reason" className="field-label">Comentario <span className="normal-case tracking-normal text-muted">(opcional, no es necesario indicar un motivo)</span></label><textarea id="w-reason" rows={3} maxLength={600} className="field-input" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></div>
      {err && <p className="field-error" role="alert">{err}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Enviando…" : "Ejercer mi derecho de arrepentimiento"}</button>
      <p className="text-[12.5px] text-muted">Plazo configurado: {days} días corridos desde la entrega o el retiro. Aplica a todo el pedido.</p>
    </form>
  );
}

// ── Cambios y devoluciones ───────────────────────────────────
export interface ReturnItem { id: number; name: string; color: string; size: string; qty: number; image: string | null }

export function ReturnRequestForm({ orderNumber, email, items }: { orderNumber: string; email: string; items: ReturnItem[] }) {
  const [kind, setKind] = useState<"exchange" | "return">("exchange");
  const [sel, setSel] = useState<Record<number, { qty: number; exchangeFor: string } | undefined>>({});
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const chosen = Object.entries(sel).filter(([, v]) => v).map(([k, v]) => ({ itemId: Number(k), qty: v!.qty, exchangeFor: v!.exchangeFor }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosen.length) { setErr("Elegí al menos un producto."); return; }
    if (kind === "exchange" && chosen.some((c) => !c.exchangeFor.trim())) { setErr("Indicá por qué talle o color querés cambiar cada producto."); return; }
    setBusy(true); setErr(null);
    const { ok, data } = await post("/api/returns", { orderNumber, email, kind, items: chosen, reason });
    setBusy(false);
    if (!ok) { setErr(data?.error ?? "No pudimos registrar la solicitud."); return; }
    setDone(data!.number!);
  };
  if (done) return <Done title="Recibimos tu solicitud">Número: <strong className="text-ink">{done}</strong>. Te escribimos a {email} con las instrucciones para entregar el producto en la tienda o coordinar el retiro.</Done>;
  return (
    <form onSubmit={submit} className="mt-8" noValidate>
      <fieldset>
        <legend className="field-label">¿Qué querés hacer?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="option-card flex cursor-pointer gap-3 p-4"><input type="radio" name="kind" className="radio" checked={kind === "exchange"} onChange={() => setKind("exchange")} /><span><span className="block font-medium">Cambio</span><span className="block text-[13px] text-muted">Otro talle, color o producto</span></span></label>
          <label className="option-card flex cursor-pointer gap-3 p-4"><input type="radio" name="kind" className="radio" checked={kind === "return"} onChange={() => setKind("return")} /><span><span className="block font-medium">Devolución</span><span className="block text-[13px] text-muted">Reintegro al medio de pago</span></span></label>
        </div>
      </fieldset>
      <fieldset className="mt-8">
        <legend className="field-label">Productos</legend>
        <ul className="divide-y divide-line border-y border-line">
          {items.map((i) => {
            const s = sel[i.id];
            return (
              <li key={i.id} className="flex flex-wrap items-start gap-4 py-4">
                <input type="checkbox" className="check mt-1" id={`ri-${i.id}`} checked={!!s} onChange={(e) => setSel({ ...sel, [i.id]: e.target.checked ? { qty: 1, exchangeFor: "" } : undefined })} />
                {i.image && <img src={i.image} alt="" className="aspect-[4/5] w-14 bg-cream object-contain" />}
                <label htmlFor={`ri-${i.id}`} className="flex-1 text-[14px]">{i.name}<span className="block text-muted">{i.color} · Talle {i.size} · Comprado: {i.qty}</span></label>
                {s && (
                  <div className="flex w-full flex-wrap gap-3 pl-9 sm:w-auto sm:pl-0">
                    {i.qty > 1 && <div><label htmlFor={`rq-${i.id}`} className="sr-only">Cantidad</label><select id={`rq-${i.id}`} className="field-input !h-10 !py-0" value={s.qty} onChange={(e) => setSel({ ...sel, [i.id]: { ...s, qty: Number(e.target.value) } })}>{Array.from({ length: i.qty }, (_, n) => <option key={n} value={n + 1}>{n + 1}</option>)}</select></div>}
                    {kind === "exchange" && <div><label htmlFor={`rx-${i.id}`} className="sr-only">Cambiar por</label><input id={`rx-${i.id}`} className="field-input !h-10" placeholder="Cambiar por (ej.: talle L)" maxLength={80} value={s.exchangeFor} onChange={(e) => setSel({ ...sel, [i.id]: { ...s, exchangeFor: e.target.value } })} /></div>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="mt-6"><label htmlFor="r-reason" className="field-label">Comentario <span className="normal-case tracking-normal text-muted">(opcional)</span></label><textarea id="r-reason" rows={3} maxLength={600} className="field-input" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
      {err && <p className="field-error mt-4" role="alert">{err}</p>}
      <button type="submit" className="btn btn-primary mt-6" disabled={busy}>{busy ? "Enviando…" : "Enviar solicitud"}</button>
    </form>
  );
}
