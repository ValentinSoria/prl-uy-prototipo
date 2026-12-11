"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/client/store";
import { track } from "@/lib/client/analytics";
import { flyToBag } from "@/lib/client/fly";
import { cx, formatPrice } from "@/lib/utils";
import { IconCheck } from "../ui/icons";

export interface QuickProduct {
  id: string; slug: string; name: string; fit: string | null; price: number; compareAtPrice: number | null; isNew: boolean; isDemo: boolean;
  colors: { id: string; code: string; name: string; hex: string; hex2: string | null; images: { url: string; alt: string }[] }[];
  variants: { id: string; colorId: string; size: string; price: number; available: number; pickup: boolean }[];
}

// Caché de la sesión: abrir dos veces el mismo producto no repite la consulta.
const cache = new Map<string, Promise<QuickProduct | null>>();
export function loadQuickProduct(slug: string) {
  if (!cache.has(slug)) {
    cache.set(slug, fetch(`/api/products/detail/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d?.product as QuickProduct) ?? null)
      .catch(() => { cache.delete(slug); return null; }));
  }
  return cache.get(slug)!;
}

export function useQuickProduct(slug: string | null) {
  const [data, setData] = useState<QuickProduct | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  useEffect(() => {
    if (!slug) return;
    let alive = true;
    setState("loading");
    loadQuickProduct(slug).then((p) => { if (!alive) return; setData(p); setState(p ? "ready" : "error"); });
    return () => { alive = false; };
  }, [slug]);
  return { data, state };
}

/** Agrega una variante con las mismas reglas que la ficha (tope por stock y por línea). */
export function useQuickAdd() {
  const { addToCart, cart, toast, openBag } = useStore();
  return (p: QuickProduct, variantId: string, from?: Element | null, opts?: { openBag?: boolean }) => {
    const v = p.variants.find((x) => x.id === variantId);
    if (!v || v.available <= 0) return false;
    const inCart = cart.find((l) => l.variantId === v.id)?.qty ?? 0;
    if (inCart >= Math.min(10, v.available)) {
      toast({ message: "Ya tenés en la bolsa todas las unidades disponibles de este talle.", tone: "error" });
      return false;
    }
    addToCart(v.id, 1, { name: p.name, price: v.price, productId: p.id });
    flyToBag(from);
    if (opts?.openBag) window.setTimeout(openBag, 650);
    else toast({ message: `${p.name} · talle ${v.size} se agregó a tu bolsa.`, action: { label: "Ver bolsa", onClick: openBag } });
    return true;
  };
}

/**
 * Compra rápida: color, talle y agregar, sin salir de donde está la persona
 * (vista rápida del catálogo, puntos de Shop the Look, Completá el look).
 */
export function QuickShop({ slug, initialColor, compact, onAdded, listName }: {
  slug: string; initialColor?: string; compact?: boolean; onAdded?: () => void; listName?: string;
}) {
  const { data: p, state } = useQuickProduct(slug);
  const quickAdd = useQuickAdd();
  const [colorCode, setColorCode] = useState<string | null>(initialColor ?? null);
  const [size, setSize] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [done, setDone] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!p) return;
    const firstAvailable = p.colors.find((c) => p.variants.some((v) => v.colorId === c.id && v.available > 0));
    setColorCode((cur) => (cur && p.colors.some((c) => c.code === cur) ? cur : (firstAvailable ?? p.colors[0])?.code ?? null));
  }, [p]);

  if (state === "loading" || state === "idle" || (state === "ready" && !colorCode)) {
    return (
      <div className={cx("grid gap-4", !compact && "sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]")} aria-busy="true" aria-label="Cargando producto">
        {!compact && <div className="skeleton aspect-[4/5]" />}
        <div className="space-y-3"><div className="skeleton h-6 w-3/4" /><div className="skeleton h-4 w-1/3" /><div className="skeleton mt-6 h-11 w-full" /><div className="skeleton h-12 w-full" /></div>
      </div>
    );
  }
  if (!p) return <p className="text-[14px] text-error" role="alert">No pudimos cargar el producto. <Link href={`/producto/${slug}`} className="link-text">Abrir la ficha</Link></p>;

  const color = p.colors.find((c) => c.code === colorCode) ?? p.colors[0];
  const variants = p.variants.filter((v) => v.colorId === color.id);
  const single = variants.length === 1;
  const variant = single ? variants[0] : variants.find((v) => v.size === size) ?? null;
  const price = variant?.price ?? p.price;
  const img = color.images[0];

  const add = () => {
    if (!variant) { setError(true); return; }
    if (quickAdd(p, variant.id, imgRef.current)) {
      track("add_to_cart", { currency: "UYU", value: variant.price, item_list_name: listName, items: [{ item_id: p.id, item_name: p.name, item_variant: variant.id, price: variant.price, quantity: 1 }] });
      setDone(true);
      window.setTimeout(() => { setDone(false); onAdded?.(); }, 1400);
    }
  };

  return (
    <div className={cx("grid gap-5", !compact && "sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] sm:gap-7")}>
      <div className={cx("relative overflow-hidden bg-cream", compact ? "hidden" : "aspect-[4/5]")}>
        {img && <img key={img.url} ref={imgRef} src={img.url} alt={img.alt} className="anim-fade size-full object-contain" />}
      </div>
      <div className="flex min-w-0 flex-col">
        {compact && img && <img ref={imgRef} src={img.url} alt="" aria-hidden className="sr-only" />}
        <p className="font-display text-[1.6rem] leading-tight">{p.name}</p>
        {p.fit && <p className="mt-1 text-[14px] text-muted">{p.fit}</p>}
        <p className="mt-3 text-[16px] tabular" aria-live="polite">{formatPrice(price)}</p>

        {p.colors.length > 1 && (
          <fieldset className="mt-5">
            <legend className="label-caps">Color <span className="ml-1 font-normal normal-case tracking-normal text-ink-soft">{color.name}</span></legend>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {p.colors.map((c) => (
                <label key={c.code} title={c.name} className={cx("swatch", c.code === color.code && "is-on")}>
                  <input type="radio" name={`qs-color-${p.id}`} checked={c.code === color.code} onChange={() => { setColorCode(c.code); setError(false); if (!p.variants.some((v) => v.colorId === c.id && v.size === size)) setSize(null); }} className="sr-only" />
                  <span style={{ background: c.hex2 ? `linear-gradient(90deg, ${c.hex} 50%, ${c.hex2} 50%)` : c.hex }} />
                  <span className="sr-only">{c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {!single ? (
          <fieldset className="mt-5" aria-describedby={error ? `qs-err-${p.id}` : undefined}>
            <legend className="label-caps">Talle{size && <span className="ml-1 font-normal normal-case tracking-normal text-ink-soft">{size}</span>}</legend>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 sm:grid-cols-5">
              {variants.map((v) => {
                const out = v.available <= 0;
                return (
                  <label key={v.id} className={cx("size-chip", v.size === size && "is-on", out && "is-out")}>
                    <input type="radio" name={`qs-size-${p.id}`} value={v.size} checked={v.size === size} disabled={out} onChange={() => { setSize(v.size); setError(false); }} className="sr-only" />
                    <span>{v.size}</span>
                    {!out && v.available <= 3 && <i className="size-chip-low" aria-hidden />}
                    <span className="sr-only">{out ? ", agotado" : v.available <= 3 ? ", pocas unidades" : ""}</span>
                  </label>
                );
              })}
            </div>
            {error && <p id={`qs-err-${p.id}`} className="field-error" role="alert">Elegí un talle para agregar el producto.</p>}
            {variant && variant.available > 0 && variant.available <= 3 && <p className="mt-2 text-[13px] text-warning">Quedan pocas unidades.</p>}
          </fieldset>
        ) : (
          <p className="mt-5 text-[14px] text-ink-soft">Talle único{variant && variant.available <= 0 ? " · agotado" : ""}</p>
        )}

        <div className="mt-6 grid gap-2">
          <button type="button" onClick={add} disabled={!!variant && variant.available <= 0} data-done={done} className="btn btn-primary w-full" aria-live="polite">
            {done ? <><IconCheck size={18} /> Agregado</> : variant && variant.available <= 0 ? "Agotado" : "Agregar a la bolsa"}
          </button>
          <Link href={`/producto/${p.slug}?color=${color.code}`} className="link-arrow justify-center self-center text-ink">Ver ficha completa <span className="la-line" aria-hidden /></Link>
        </div>
        {p.isDemo && <p className="tiny mt-4 text-muted">Ilustración de demostración.</p>}
      </div>
    </div>
  );
}

