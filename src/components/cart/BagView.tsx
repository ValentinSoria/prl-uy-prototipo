"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/client/store";
import { useQuote, type DeliveryDTO } from "@/lib/client/useQuote";
import { DEPARTMENTS_UY, formatPrice } from "@/lib/utils";
import { formatDeliveryWindow as formatDeliveryWindowLabel } from "@/lib/commerce/rules";
import { LineItem } from "./LineItem";
import { track } from "@/lib/client/analytics";
import { IconLock } from "../ui/icons";

export function BagView({ payments }: { payments: string[] }) {
  const s = useStore();
  const [estimate, setEstimate] = useState<DeliveryDTO>(null);
  const { quote, loading, error } = useQuote(s.cart, { promoCode: s.promo, delivery: estimate, enabled: s.hydrated });
  const saved = useQuote(s.saved, { enabled: s.hydrated });

  useEffect(() => {
    quote?.lines.forEach((l) => { if (l.issue === "qty_reduced" && l.qty > 0) s.setQty(l.variantId, l.qty); });
  }, [quote]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (quote) track("view_cart", { currency: "UYU", value: quote.total }); }, [!!quote]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s.hydrated || (s.cart.length > 0 && !quote && loading)) {
    return <div className="mt-10 grid gap-10 lg:grid-cols-12" aria-busy="true"><div className="space-y-6 lg:col-span-8">{[0, 1].map((i) => <div key={i} className="flex gap-4"><div className="skeleton h-[165px] w-[132px]" /><div className="flex-1 space-y-2"><div className="skeleton h-4 w-1/2" /><div className="skeleton h-3 w-1/3" /></div></div>)}</div><div className="skeleton h-72 lg:col-span-4" /></div>;
  }

  const missing = quote ? s.cart.filter((c) => !quote.lines.some((l) => l.variantId === c.variantId)) : [];
  const blocked = !quote || quote.lines.some((l) => l.issue === "out_of_stock") || missing.length > 0 || quote.lines.length === 0;

  return (
    <div className="mt-10 grid gap-12 lg:grid-cols-12">
      <div className="lg:col-span-8">
        {s.cart.length === 0 ? (
          <div className="border border-line bg-paper px-6 py-16 text-center">
            <p className="font-display text-2xl">Tu bolsa está vacía</p>
            <p className="mx-auto mt-3 max-w-md text-muted">Los productos que agregues se guardan en este dispositivo aunque cierres el navegador.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              <Link href="/mujer" className="btn btn-secondary btn-sm">Mujer</Link>
              <Link href="/hombre" className="btn btn-secondary btn-sm">Hombre</Link>
              <Link href="/favoritos" className="btn btn-secondary btn-sm">Favoritos</Link>
            </div>
          </div>
        ) : (
          <>
            {error && <p className="mb-5 border border-error/30 bg-error-bg p-3 text-[14px] text-error" role="alert">{error}</p>}
            {(quote?.issues.length ?? 0) > 0 && (
              <div className="mb-6 border border-warning/30 bg-warning-bg p-4 text-[14px] text-warning" role="alert">
                <p className="font-semibold">Actualizamos tu bolsa con la disponibilidad actual:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">{quote!.issues.map((i) => <li key={i}>{i}</li>)}</ul>
                {missing.length > 0 && <button type="button" className="mt-2 underline underline-offset-4" onClick={() => missing.forEach((m) => s.removeLine(m.variantId))}>Quitar productos no disponibles</button>}
              </div>
            )}
            <ul className={loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={loading}>
              {quote?.lines.map((l) => (
                <li key={l.variantId} className="border-b border-line py-6 first:border-t">
                  <LineItem line={l} onQty={(n) => s.setQty(l.variantId, n)} onRemove={() => s.removeLine(l.variantId)} onSave={() => { s.saveForLater(l.variantId); s.toast({ message: "Lo guardamos para más tarde." }); }} onVariant={(v) => s.replaceVariant(l.variantId, v)} />
                </li>
              ))}
            </ul>
          </>
        )}

        {s.saved.length > 0 && (
          <section aria-labelledby="guardados" className="mt-14">
            <h2 id="guardados" className="display-sm">Guardados para más tarde</h2>
            <ul className="mt-6">
              {saved.quote?.lines.map((l) => (
                <li key={l.variantId} className="flex gap-4 border-b border-line py-5 first:border-t">
                  <img src={l.image} alt="" className="aspect-[4/5] w-[84px] bg-cream object-contain" loading="lazy" />
                  <div className="flex-1">
                    <div className="flex justify-between gap-3"><Link href={`/producto/${l.slug}`} className="text-[14.5px] hover:underline underline-offset-4">{l.name}</Link><span className="text-[14.5px] tabular">{formatPrice(l.unitPrice)}</span></div>
                    <p className="text-[13px] text-muted">{l.colorName} · Talle {l.size}{l.issue === "out_of_stock" && <span className="text-error"> · Agotado</span>}</p>
                    <div className="mt-3 flex gap-4">
                      {l.issue !== "out_of_stock" && <button type="button" onClick={() => s.moveToCart(l.variantId)} className="text-[13px] underline underline-offset-4">Mover a la bolsa</button>}
                      <button type="button" onClick={() => s.removeSaved(l.variantId)} className="text-[13px] text-muted underline underline-offset-4">Quitar</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {s.cart.length > 0 && quote && (
        <aside aria-label="Resumen de compra" className="lg:col-span-4">
          <div className="border border-line bg-paper p-5 sm:p-6 lg:sticky lg:top-[calc(var(--header-h)+24px)]">
            <h2 className="label-caps">Resumen</h2>
            <PromoForm />
            <ShippingEstimator value={estimate} onChange={setEstimate} options={quote.shippingOptions} zoneName={quote.zoneName} />
            <dl className="mt-6 space-y-2.5 border-t border-line pt-5 text-[14.5px]">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{formatPrice(quote.subtotal)}</dd></div>
              {quote.discount > 0 && <div className="flex justify-between text-success"><dt>Descuento {quote.promo?.code}</dt><dd className="tabular">− {formatPrice(quote.discount)}</dd></div>}
              <div className="flex justify-between"><dt>Envío</dt><dd className="tabular">{quote.shippingCost === null ? <span className="text-muted">Se calcula en el checkout</span> : quote.shippingCost === 0 ? "Sin costo" : formatPrice(quote.shippingCost)}</dd></div>
              <div className="flex justify-between border-t border-line pt-3 text-[17px]"><dt>Total</dt><dd className="tabular">{formatPrice(quote.total)}</dd></div>
            </dl>
            <p className="mt-1 text-[12px] text-muted">IVA incluido.</p>
            <Link href="/checkout" aria-disabled={blocked} onClick={(e) => blocked && e.preventDefault()} className="btn btn-primary mt-6 w-full">Finalizar compra</Link>
            {blocked && <p className="mt-2 text-[12.5px] text-error">Resolvé los productos agotados para continuar.</p>}
            <p className="mt-4 flex items-start gap-2 text-[12.5px] text-muted"><IconLock size={16} className="shrink-0" />El pago se completa en el entorno seguro de la pasarela. La tienda no recibe ni guarda los datos de tu tarjeta.</p>
            <p className="mt-3 text-[12px] text-muted">{payments.join(" · ")}</p>
          </div>
        </aside>
      )}
    </div>
  );
}

function PromoForm() {
  const s = useStore();
  const { quote } = useQuote(s.cart, { promoCode: s.promo, enabled: !!s.promo });
  const [code, setCode] = useState("");
  const [open, setOpen] = useState(!!s.promo);
  if (s.promo && quote) {
    return (
      <div className="mt-5">
        {quote.promoError ? (
          <p className="text-[13.5px] text-error" role="alert">{quote.promoError} <button type="button" className="underline underline-offset-4" onClick={() => s.setPromo(null)}>Quitar</button></p>
        ) : (
          <p className="flex items-center justify-between gap-2 text-[13.5px] text-success" role="status">
            <span>Código <strong>{quote.promo?.code}</strong> aplicado{quote.promo?.description ? `: ${quote.promo.description}` : ""}</span>
            <button type="button" className="shrink-0 text-ink underline underline-offset-4" onClick={() => s.setPromo(null)}>Quitar</button>
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="mt-5">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="text-[13.5px] underline underline-offset-4">¿Tenés un código de descuento?</button>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) s.setPromo(code.trim().toUpperCase()); }} className="flex gap-2">
          <label htmlFor="promo" className="sr-only">Código de descuento</label>
          <input id="promo" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Código" className="field-input !min-h-11 flex-1 uppercase" maxLength={40} autoComplete="off" />
          <button type="submit" className="btn btn-secondary btn-sm !min-h-11">Aplicar</button>
        </form>
      )}
    </div>
  );
}

function ShippingEstimator({ value, onChange, options, zoneName }: { value: DeliveryDTO; onChange: (d: DeliveryDTO) => void; options: { id: string; label: string; cost: number; minDays: number; maxDays: number }[]; zoneName: string | null }) {
  const [dep, setDep] = useState(value?.type === "shipping" ? value.department : "");
  const [city, setCity] = useState(value?.type === "shipping" ? value.city : "");
  return (
    <details className="group mt-5 border-t border-line pt-4" open={!!value}>
      <summary className="cursor-pointer list-none text-[13.5px] underline underline-offset-4 [&::-webkit-details-marker]:hidden">Estimar costo de envío</summary>
      <form className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (dep) onChange({ type: "shipping", department: dep, city }); }}>
        <label className="sr-only" htmlFor="est-dep">Departamento</label>
        <select id="est-dep" value={dep} onChange={(e) => setDep(e.target.value)} className="field-input !min-h-11">
          <option value="">Departamento</option>
          {DEPARTMENTS_UY.map((d) => <option key={d}>{d}</option>)}
        </select>
        <label className="sr-only" htmlFor="est-city">Localidad o barrio</label>
        <input id="est-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Localidad (ej.: Ciudad de la Costa)" className="field-input !min-h-11" />
        <button type="submit" className="btn btn-secondary btn-sm">Calcular</button>
      </form>
      {value?.type === "shipping" && (
        <div className="mt-3 text-[13.5px]" aria-live="polite">
          {options.length ? (
            <ul className="space-y-1">{options.map((o) => <li key={o.id} className="flex justify-between gap-2"><span>{o.label} · {formatDeliveryWindowLabel(o.minDays, o.maxDays)}</span><span className="tabular">{o.cost === 0 ? "Sin costo" : formatPrice(o.cost)}</span></li>)}</ul>
          ) : <p className="text-error">No hay envíos disponibles para esa zona.</p>}
          {zoneName && <p className="mt-1 text-[12px] text-muted">Zona: {zoneName}</p>}
          <button type="button" className="mt-2 text-[12.5px] underline underline-offset-4" onClick={() => onChange({ type: "pickup" })}>Prefiero retirar en tienda (sin costo)</button>
        </div>
      )}
      {value?.type === "pickup" && <p className="mt-3 text-[13.5px]">Retiro en Boulevard Punta Carretas: sin costo. <button type="button" className="underline underline-offset-4" onClick={() => onChange(null)}>Cambiar</button></p>}
    </details>
  );
}
