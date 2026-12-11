"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/client/store";
import { useQuote } from "@/lib/client/useQuote";
import { cx, formatPrice } from "@/lib/utils";
import { Drawer } from "../ui/Drawer";
import { LineItem } from "./LineItem";
import { track } from "@/lib/client/analytics";

export function MiniBag({ freeShippingThreshold }: { freeShippingThreshold: number | null }) {
  const { bagOpen, closeBag, cart, count, setQty, removeLine, addToCart, hydrated, fav } = useStore();
  // Quitar es reversible: la línea queda disponible para deshacer durante unos segundos
  const [removed, setRemoved] = useState<{ variantId: string; qty: number; name: string } | null>(null);
  useEffect(() => { if (!removed) return; const t = window.setTimeout(() => setRemoved(null), 7000); return () => window.clearTimeout(t); }, [removed]);
  useEffect(() => { if (!bagOpen) setRemoved(null); }, [bagOpen]);
  const remove = (l: { variantId: string; qty: number; name: string }) => { removeLine(l.variantId); setRemoved({ variantId: l.variantId, qty: l.qty, name: l.name }); };
  const undo = () => { if (removed) addToCart(removed.variantId, removed.qty); setRemoved(null); };
  const { quote, loading, error } = useQuote(cart, { enabled: bagOpen });

  // Si el servidor redujo cantidades por stock, se refleja en la bolsa local.
  useEffect(() => {
    quote?.lines.forEach((l) => { if (l.issue === "qty_reduced" && l.qty > 0) setQty(l.variantId, l.qty); });
  }, [quote, setQty]);
  useEffect(() => { if (bagOpen && quote) track("view_cart", { currency: "UYU", value: quote.subtotal }); }, [bagOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const missing = quote ? cart.filter((c) => !quote.lines.some((l) => l.variantId === c.variantId)) : [];
  const blocked = !quote || quote.lines.some((l) => l.issue === "out_of_stock") || missing.length > 0;
  const remaining = freeShippingThreshold && quote ? Math.max(0, freeShippingThreshold - (quote.subtotal - quote.discount)) : null;
  const progress = freeShippingThreshold && quote ? Math.min(1, (quote.subtotal - quote.discount) / freeShippingThreshold) : 0;

  return (
    <Drawer open={bagOpen} onClose={closeBag} side="right" labelledBy="minibag-titulo" title={<>Tu bolsa {count > 0 && <span className="text-muted">({count})</span>}</>}
      footer={cart.length > 0 && (
        <div>
          {remaining !== null && (
            <div className="mb-4">
              <p className="text-[12.5px] text-ink-soft">{remaining > 0 ? <>Te faltan <span className="tabular">{formatPrice(remaining)}</span> para el envío sin costo.</> : "Tu compra tiene envío sin costo."} <span className="text-muted">(valor de demostración)</span></p>
              <div className="mt-2 h-[2px] bg-line" aria-hidden><div className={cx("h-full transition-[width] duration-700 ease-[var(--ease-out-expo)]", remaining > 0 ? "bg-ink" : "bg-success")} style={{ width: `${progress * 100}%` }} /></div>
            </div>
          )}
          <div className="flex items-baseline justify-between">
            <span className="text-[15px]">Subtotal</span>
            <span key={quote?.subtotal} className="anim-fade font-display text-[1.5rem] tabular">{quote ? formatPrice(quote.subtotal) : "—"}</span>
          </div>
          <p className="mt-1 text-[12.5px] text-muted">IVA incluido. El envío se calcula en el checkout; el retiro en tienda no tiene costo.</p>
          <div className="mt-4 grid gap-2">
            <Link href="/checkout" onClick={(e) => { if (blocked) e.preventDefault(); else closeBag(); }} aria-disabled={blocked} className="btn btn-primary w-full">Finalizar compra</Link>
            <Link href="/bolsa" onClick={closeBag} className="btn btn-secondary w-full">Ver bolsa</Link>
          </div>
        </div>
      )}>
      <div className="px-5 py-5 sm:px-6">
        {removed && (
          <div className="anim-pop mb-5 flex items-center justify-between gap-3 border-b border-line pb-4 text-[13.5px]" role="status">
            <span className="min-w-0 truncate text-ink-soft">{removed.name} se quitó de la bolsa.</span>
            <button type="button" onClick={undo} className="link-underline shrink-0 font-semibold">Deshacer</button>
          </div>
        )}
        {cart.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-display text-[2rem] leading-tight">Tu bolsa está <em className="font-serif">vacía</em></p>
            <p className="mx-auto mt-3 max-w-xs text-[14px] text-muted">Explorá la colección y agregá lo que te guste: la bolsa se guarda en este dispositivo.</p>
            <ul className="mx-auto mt-8 max-w-xs divide-y divide-line border-y border-line text-left">
              {[{ label: "Mujer", href: "/mujer" }, { label: "Hombre", href: "/hombre" }, { label: "Novedades", href: "/novedades" }, ...(hydrated && fav.length ? [{ label: `Tus favoritos (${fav.length})`, href: "/favoritos" }] : [])].map((l) => (
                <li key={l.href}><Link href={l.href} onClick={closeBag} className="link-arrow flex w-full justify-between py-3.5">{l.label}<span className="la-line" aria-hidden /></Link></li>
              ))}
            </ul>
          </div>
        ) : !quote && loading ? (
          <div className="space-y-6" aria-busy="true" aria-label="Cargando bolsa">
            {cart.slice(0, 3).map((l) => <div key={l.variantId} className="flex gap-4"><div className="skeleton h-[105px] w-[84px]" /><div className="flex-1 space-y-2"><div className="skeleton h-4 w-3/4" /><div className="skeleton h-3 w-1/2" /></div></div>)}
          </div>
        ) : error && !quote ? (
          <p className="text-[14px] text-error" role="alert">{error}</p>
        ) : quote ? (
          <>
            {(missing.length > 0) && (
              <div className="mb-5 border border-warning/30 bg-warning-bg p-3 text-[13px] text-warning" role="alert">
                Algunos productos ya no están disponibles.{" "}
                <button type="button" className="underline underline-offset-4" onClick={() => missing.forEach((m) => removeLine(m.variantId))}>Quitarlos</button>
              </div>
            )}
            <ul className={loading ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={loading}>
              {quote.lines.map((l) => (
                <li key={l.variantId} className="border-b border-line py-5 first:pt-0 last:border-0">
                  <LineItem line={l} compact onQty={(n) => setQty(l.variantId, n)} onRemove={() => remove(l)} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </Drawer>
  );
}
