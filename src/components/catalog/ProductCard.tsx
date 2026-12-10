"use client";

import Link from "next/link";
import { useState } from "react";
import type { ProductSummary } from "@/lib/commerce/types";
import { useStore } from "@/lib/client/store";
import { formatPrice, cx } from "@/lib/utils";
import { IconHeart } from "../ui/icons";
import { track } from "@/lib/client/analytics";

export function ProductCard({ product, priority, listName, index }: { product: ProductSummary; priority?: boolean; listName?: string; index?: number }) {
  const { isFavorite, toggleFavorite, toast, hydrated } = useStore();
  const [colorIdx, setColorIdx] = useState(0);
  const [pop, setPop] = useState(false);
  const color = product.colors[colorIdx] ?? product.colors[0];
  const fav = hydrated && isFavorite(product.id);
  const href = `/producto/${product.slug}${color && colorIdx > 0 ? `?color=${color.code}` : ""}`;
  const extra = product.colors.length - 5;

  const onFav = () => {
    const added = toggleFavorite(product.id, product.name);
    setPop(added);
    toast({ message: added ? `${product.name} se guardó en favoritos.` : `${product.name} se quitó de favoritos.`, action: added ? { label: "Ver", href: "/favoritos" } : undefined });
  };

  return (
    <article className="group relative">
      <div className="relative overflow-hidden bg-cream">
        <Link href={href} className="block" onClick={() => track("select_item", { item_list_name: listName, items: [{ item_id: product.id, item_name: product.name, index, price: product.price }] })}>
          <span className="sr-only">{product.name}, {color?.name}</span>
          <img src={color?.image} alt={color?.alt ?? product.name} width={800} height={1000} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined}
            className={cx("aspect-[4/5] w-full object-contain t-panel transition-opacity", color?.hoverImage && "group-hover:opacity-0")} />
          {color?.hoverImage && (
            <img src={color.hoverImage} alt="" aria-hidden width={800} height={1000} loading="lazy" className="absolute inset-0 aspect-[4/5] w-full object-contain opacity-0 t-panel transition-opacity group-hover:opacity-100" />
          )}
        </Link>
        <button type="button" onClick={onFav} aria-pressed={fav} aria-label={fav ? `Quitar ${product.name} de favoritos` : `Guardar ${product.name} en favoritos`}
          className="absolute right-1.5 top-1.5 grid size-10 place-items-center text-ink hover:text-navy-700">
          <IconHeart size={19} filled={fav} className={pop ? "anim-heart" : ""} onAnimationEnd={() => setPop(false)} />
        </button>
        {(product.isNew || !product.available) && (
          <p className="pointer-events-none absolute left-3 top-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
            {!product.available ? "Agotado" : "Nuevo"}
          </p>
        )}
      </div>

      <div className="mt-3 space-y-1">
        {product.colors.length > 1 && (
          <div className="mb-2 flex items-center gap-1.5" role="group" aria-label={`Colores de ${product.name}`}>
            {product.colors.slice(0, 5).map((c, i) => (
              <button key={c.code} type="button" onClick={() => setColorIdx(i)} onMouseEnter={() => setColorIdx(i)} aria-pressed={i === colorIdx} aria-label={c.name} title={c.name}
                className={cx("grid size-[22px] place-items-center rounded-full border t-micro transition-colors", i === colorIdx ? "border-ink" : "border-transparent hover:border-line-strong")}>
                <span className="size-[14px] rounded-full border border-black/10" style={{ background: c.hex2 ? `linear-gradient(90deg, ${c.hex} 50%, ${c.hex2} 50%)` : c.hex }} />
              </button>
            ))}
            {extra > 0 && <Link href={`/producto/${product.slug}`} className="ml-1 text-[12px] text-muted">+{extra}</Link>}
          </div>
        )}
        <h3 className="text-[14.5px] leading-snug">
          <Link href={href} className="hover:underline underline-offset-4">{product.name}</Link>
        </h3>
        {product.fit && <p className="text-[12.5px] text-muted">{product.fit}</p>}
        <p className="text-[14px] tabular">
          {product.compareAtPrice ? <><span className="text-error">{formatPrice(product.price)}</span> <s className="ml-1 text-muted">{formatPrice(product.compareAtPrice)}</s></> : formatPrice(product.price)}
        </p>
      </div>
    </article>
  );
}
