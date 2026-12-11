"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ProductSummary } from "@/lib/commerce/types";
import { useStore } from "@/lib/client/store";
import { formatPrice, cx } from "@/lib/utils";
import { IconHeart, IconPlus, IconCheck } from "../ui/icons";
import { track } from "@/lib/client/analytics";
import { useQuickAdd, useQuickProduct, loadQuickProduct } from "../product/QuickShop";
import { openQuickView } from "../product/QuickViewHost";

/**
 * Tarjeta de producto: la imagen manda. Al pasar el cursor cambia a la vista posterior
 * y aparece la compra rápida (talles en un toque). En pantallas táctiles, el botón «+»
 * abre la vista rápida como hoja inferior.
 */
export function ProductCard({ product, priority, listName, index, tone = "light" }: {
  product: ProductSummary; priority?: boolean; listName?: string; index?: number; tone?: "light" | "dark";
}) {
  const { isFavorite, toggleFavorite, toast, hydrated } = useStore();
  const [colorIdx, setColorIdx] = useState(0);
  const [pop, setPop] = useState(false);
  const [quick, setQuick] = useState(false);
  const color = product.colors[colorIdx] ?? product.colors[0];
  const fav = hydrated && isFavorite(product.id);
  const href = `/producto/${product.slug}${color && colorIdx > 0 ? `?color=${color.code}` : ""}`;
  const extra = product.colors.length - 5;
  const dark = tone === "dark";
  const imgRef = useRef<HTMLImageElement>(null);

  const onFav = () => {
    const added = toggleFavorite(product.id, product.name);
    setPop(added);
    toast({ message: added ? `${product.name} se guardó en favoritos.` : `${product.name} se quitó de favoritos.`, action: added ? { label: "Ver", href: "/favoritos" } : undefined });
  };
  const select = () => track("select_item", { item_list_name: listName, items: [{ item_id: product.id, item_name: product.name, index, price: product.price }] });

  return (
    <article className="group/card relative" onMouseEnter={() => product.available && void loadQuickProduct(product.slug)}>
      <div className="relative overflow-hidden bg-cream" onMouseLeave={() => setQuick(false)}>
        <Link href={href} className="block" onClick={select} aria-label={`${product.name}, ${color?.name}`}>
          <img key={color?.image} ref={imgRef} src={color?.image} alt={color?.alt ?? product.name} width={800} height={1000} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined}
            className={cx("aspect-[4/5] w-full object-contain transition-[opacity,scale] duration-700 ease-[var(--ease-out-expo)] group-hover/card:scale-[1.03]", colorIdx > 0 && "anim-fade", color?.hoverImage && "group-hover/card:opacity-0")} />
          {color?.hoverImage && (
            <img src={color.hoverImage} alt="" aria-hidden width={800} height={1000} loading="lazy" className="absolute inset-0 aspect-[4/5] w-full scale-[1.03] object-contain opacity-0 transition-[opacity,scale] duration-700 ease-[var(--ease-out-expo)] group-hover/card:scale-100 group-hover/card:opacity-100" />
          )}
        </Link>

        {(product.isNew || !product.available) && (
          <p className="pointer-events-none absolute left-3.5 top-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft">{!product.available ? "Agotado" : "Nuevo"}</p>
        )}
        <button type="button" onClick={onFav} aria-pressed={fav} aria-label={fav ? `Quitar ${product.name} de favoritos` : `Guardar ${product.name} en favoritos`}
          className="fav-btn absolute right-2 top-2 grid size-10 place-items-center text-ink">
          <IconHeart size={19} filled={fav} className={pop ? "anim-heart" : ""} onAnimationEnd={() => setPop(false)} />
          {pop && <span aria-hidden className="fav-ring" />}
        </button>

        {product.available && (
          <>
            {/* Escritorio: compra rápida al pasar el cursor */}
            <div className={cx("quick-bar absolute inset-x-2 bottom-2 hidden [@media(hover:hover)]:block", quick && "is-open")}>
              {quick ? (
                <QuickSizes slug={product.slug} colorCode={color?.code} imgRef={imgRef} listName={listName} onDone={() => setQuick(false)} />
              ) : (
                <div className="flex">
                  <button type="button" onClick={() => setQuick(true)} className="flex-1 bg-paper/95 py-3 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-ink hover:bg-navy-900 hover:text-ivory t-ui transition-colors">Agregar rápido</button>
                  <button type="button" onClick={() => openQuickView({ slug: product.slug, color: color?.code, listName })} className="border-l border-line bg-paper/95 px-4 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-ink hover:bg-navy-900 hover:text-ivory t-ui transition-colors">Vista rápida</button>
                </div>
              )}
            </div>
            {/* Táctil: botón + que abre la vista rápida */}
            <button type="button" onClick={() => openQuickView({ slug: product.slug, color: color?.code, listName })} aria-label={`Compra rápida: ${product.name}`}
              className="icon-chip absolute bottom-2.5 right-2.5 [@media(hover:hover)]:hidden">
              <IconPlus size={18} />
            </button>
          </>
        )}
      </div>

      <div className="mt-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] leading-snug">
            <Link href={href} onClick={select} className={cx("bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-[position:0_100%] bg-no-repeat pb-px t-ui transition-[background-size] group-hover/card:bg-[length:100%_1px]")}>{product.name}</Link>
          </h3>
          {product.fit && <p className={cx("mt-0.5 text-[13px]", dark ? "text-navy-100/70" : "text-muted")}>{product.fit}</p>}
        </div>
        <p className="shrink-0 text-[14.5px] tabular">
          {product.compareAtPrice ? <><span className={dark ? "" : "text-error"}>{formatPrice(product.price)}</span> <s className={cx("ml-1", dark ? "text-navy-100/60" : "text-muted")}>{formatPrice(product.compareAtPrice)}</s></> : formatPrice(product.price)}
        </p>
      </div>
      {product.colors.length > 1 && (
        <div className="mt-2.5 flex items-center gap-1" role="group" aria-label={`Colores de ${product.name}`}>
          {product.colors.slice(0, 5).map((c, i) => (
            <button key={c.code} type="button" onClick={() => setColorIdx(i)} onMouseEnter={() => setColorIdx(i)} aria-pressed={i === colorIdx} aria-label={c.name} title={c.name}
              className={cx("grid size-[22px] place-items-center rounded-full border t-ui transition-colors", i === colorIdx ? (dark ? "border-ivory" : "border-ink") : "border-transparent hover:border-line-strong")}>
              <span className="size-[13px] rounded-full border border-black/15" style={{ background: c.hex2 ? `linear-gradient(90deg, ${c.hex} 50%, ${c.hex2} 50%)` : c.hex }} />
            </button>
          ))}
          {extra > 0 && <Link href={`/producto/${product.slug}`} className={cx("ml-1 text-[12.5px]", dark ? "text-navy-100/70" : "text-muted")}>+{extra}</Link>}
        </div>
      )}
    </article>
  );
}

/** Talles en un toque: elegir el talle agrega directamente a la bolsa. */
function QuickSizes({ slug, colorCode, imgRef, listName, onDone }: { slug: string; colorCode?: string; imgRef: React.RefObject<HTMLImageElement | null>; listName?: string; onDone: () => void }) {
  const { data: p, state } = useQuickProduct(slug);
  const quickAdd = useQuickAdd();
  const [added, setAdded] = useState<string | null>(null);
  useEffect(() => { if (!added) return; const t = window.setTimeout(onDone, 1300); return () => window.clearTimeout(t); }, [added, onDone]);
  const color = p?.colors.find((c) => c.code === colorCode) ?? p?.colors[0];
  const variants = p && color ? p.variants.filter((v) => v.colorId === color.id) : [];
  return (
    <div className="anim-rise bg-paper p-3" style={{ "--dur-ui": "300ms" } as CSSProperties}>
      <p className="mb-2 text-center text-[11.5px] font-semibold uppercase tracking-[0.16em] text-ink-soft">{added ? "Agregado a tu bolsa" : variants.length === 1 ? "Talle único" : "Elegí tu talle"}</p>
      {state !== "ready" ? (
        <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-9 flex-1" />)}</div>
      ) : (
        <div className="flex flex-wrap justify-center gap-1">
          {variants.map((v) => {
            const out = v.available <= 0;
            return (
              <button key={v.id} type="button" disabled={out || !!added} aria-label={`Agregar talle ${v.size}${out ? " (agotado)" : ""}`}
                onClick={() => { if (p && quickAdd(p, v.id, imgRef.current)) { setAdded(v.id); track("add_to_cart", { currency: "UYU", value: v.price, item_list_name: listName, items: [{ item_id: p.id, item_name: p.name, item_variant: v.id, price: v.price, quantity: 1 }] }); } }}
                className={cx("grid h-9 min-w-10 flex-1 place-items-center border px-2 text-[13px] t-ui transition-colors", added === v.id ? "border-hunter bg-hunter text-ivory" : out ? "border-line text-stone line-through" : "border-line-strong hover:border-navy-900 hover:bg-navy-900 hover:text-ivory")}>
                {added === v.id ? <IconCheck size={16} /> : variants.length === 1 ? "Agregar" : v.size}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
