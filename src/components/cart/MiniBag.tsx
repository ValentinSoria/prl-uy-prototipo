"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useStore } from "@/lib/client/store";
import { useQuote } from "@/lib/client/useQuote";
import { formatPrice } from "@/lib/utils";
import { Drawer } from "../ui/Drawer";
import { LineItem } from "./LineItem";
import { track } from "@/lib/client/analytics";

export function MiniBag({ freeShippingThreshold }: { freeShippingThreshold: number | null }) {
  const { bagOpen, closeBag, cart, count, setQty, removeLine } = useStore();
  const { quote, loading, error } = useQuote(cart, { enabled: bagOpen });

  // Si el servidor redujo cantidades por stock, se refleja en la bolsa local.
  useEffect(() => {
    quote?.lines.forEach((l) => { if (l.issue === "qty_reduced" && l.qty > 0) setQty(l.variantId, l.qty); });
  }, [quote, setQty]);
  useEffect(() => { if (bagOpen && quote) track("view_cart", { currency: "UYU", value: quote.subtotal }); }, [bagOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const missing = quote ? cart.filter((c) => !quote.lines.some((l) => l.variantId === c.variantId)) : [];
  const blocked = !quote || quote.lines.some((l) => l.issue === "out_of_stock") || missing.length > 0;
  const remaining = freeShippingThreshold && quote ? Math.max(0, freeShippingThreshold - (quote.subtotal - quote.discount)) : null;

  return (
    <Drawer open={bagOpen} onClose={closeBag} side="right" labelledBy="minibag-titulo" title={<>Tu bolsa {count > 0 && <span className="text-muted">({count})</span>}</>}
      footer={cart.length > 0 && (
        <div>
          <div className="flex items-baseline justify-between text-[15px]">
            <span>Subtotal</span>
            <span className="tabular">{quote ? formatPrice(quote.subtotal) : "—"}</span>
          </div>
          <p className="mt-1 text-[12.5px] text-muted">IVA incluido. El costo de envío se calcula en el checkout; el retiro en tienda no tiene costo.</p>
          {remaining !== null && remaining > 0 && <p className="mt-2 text-[12.5px] text-ink-soft">Te faltan {formatPrice(remaining)} para el envío sin costo (valor de demostración).</p>}
          <div className="mt-4 grid gap-2">
            <Link href="/checkout" onClick={(e) => { if (blocked) e.preventDefault(); else closeBag(); }} aria-disabled={blocked} className="btn btn-primary w-full">Finalizar compra</Link>
            <Link href="/bolsa" onClick={closeBag} className="btn btn-secondary w-full">Ver bolsa</Link>
          </div>
        </div>
      )}>
      <div className="px-5 py-5 sm:px-6">
        {cart.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-display text-2xl">Tu bolsa está vacía</p>
            <p className="mt-2 text-[14px] text-muted">Explorá la colección y agregá tus favoritos.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Link href="/mujer" onClick={closeBag} className="btn btn-secondary btn-sm">Mujer</Link>
              <Link href="/hombre" onClick={closeBag} className="btn btn-secondary btn-sm">Hombre</Link>
              <Link href="/novedades" onClick={closeBag} className="btn btn-secondary btn-sm">Novedades</Link>
            </div>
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
                  <LineItem line={l} compact onQty={(n) => setQty(l.variantId, n)} onRemove={() => removeLine(l.variantId)} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </Drawer>
  );
}
