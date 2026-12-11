"use client";

import Image from "next/image";
import Link from "next/link";
import { createContext, useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { ProductSummary } from "@/lib/commerce/types";
import { ProductCard } from "./ProductCard";

export type Density = "compact" | "large";
export const CatalogUiCtx = createContext<{ pending: boolean; loadingMore: boolean; density: Density }>({ pending: false, loadingMore: false, density: "compact" });

export interface EditorialTile { src: string; alt: string; eyebrow: string; title: string; href: string; cta: string; position?: string }

/**
 * Grilla del catálogo:
 * · Reordenamiento animado (FLIP con WAAPI): al filtrar u ordenar, las tarjetas que siguen
 *   se deslizan a su nueva posición y las nuevas entran escalonadas.
 * · Bloques editoriales intercalados cuando se navega sin filtros.
 * · Skeletons al cargar la página siguiente.
 */
export function CatalogGrid({ products, listName, priorityCount = 4, tiles = [] }: {
  products: ProductSummary[]; listName: string; priorityCount?: number; tiles?: { at: number; tile: EditorialTile }[];
}) {
  const { loadingMore, density } = useContext(CatalogUiCtx);
  const ref = useRef<HTMLUListElement>(null);
  const prev = useRef<Map<string, DOMRect>>(new Map());
  const first = useRef(true);

  useLayoutEffect(() => {
    const ul = ref.current;
    if (!ul) return;
    const base = ul.getBoundingClientRect();
    const items = Array.from(ul.querySelectorAll<HTMLElement>(":scope > [data-flip]"));
    const next = new Map<string, DOMRect>();
    items.forEach((el) => {
      const r = el.getBoundingClientRect();
      next.set(el.dataset.flip!, new DOMRect(r.left - base.left, r.top - base.top, r.width, r.height));
    });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!first.current && !reduce) {
      let entering = 0;
      items.forEach((el) => {
        const id = el.dataset.flip!;
        const before = prev.current.get(id);
        const now = next.get(id)!;
        if (before) {
          const dx = before.left - now.left, dy = before.top - now.top;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
            el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 650, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
          }
        } else if (now.top < window.innerHeight * 1.5 - base.top) {
          el.animate([{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], { duration: 700, delay: Math.min(entering++, 10) * 55, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" });
        }
      });
    }
    first.current = false;
    prev.current = next;
  }, [products, density]);

  const nodes: ReactNode[] = [];
  products.forEach((p, i) => {
    const t = tiles.find((x) => x.at === i);
    if (t) nodes.push(<EditorialBlock key={`tile-${t.tile.href}`} tile={t.tile} />);
    nodes.push(
      <li key={p.id} data-flip={p.id} className="min-w-0">
        <ProductCard product={p} listName={listName} index={i} priority={i < priorityCount} />
      </li>,
    );
  });

  return (
    <ul ref={ref} className="catalog-grid" data-density={density}>
      {nodes}
      {loadingMore && Array.from({ length: 4 }, (_, i) => (
        <li key={`sk-${i}`} aria-hidden className="min-w-0">
          <div className="skeleton aspect-[4/5]" />
          <div className="skeleton mt-3.5 h-4 w-3/4" />
          <div className="skeleton mt-2 h-3.5 w-1/3" />
        </li>
      ))}
    </ul>
  );
}

/** Pieza editorial que ocupa dos columnas dentro de la grilla. */
function EditorialBlock({ tile }: { tile: EditorialTile }) {
  return (
    <li data-flip={`tile-${tile.href}`} className="catalog-tile min-w-0">
      <Link href={tile.href} className="group relative block h-full min-h-[360px] overflow-hidden bg-navy-950 text-ivory">
        <div className="img-zoom absolute inset-0">
          <Image src={tile.src} alt={tile.alt} fill sizes="(min-width: 1280px) 50vw, 100vw" className="object-cover" style={{ objectPosition: tile.position ?? "50% 45%" } as CSSProperties} />
        </div>
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(7_18_38/0.78),rgb(7_18_38/0.1)_60%)]" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-9">
          <p className="eyebrow text-ivory/80">{tile.eyebrow}</p>
          <p className="mt-3 max-w-[16ch] font-display text-[clamp(1.9rem,1.3rem+1.8vw,3.2rem)] leading-[0.98]">{tile.title}</p>
          <span className="link-arrow mt-5 text-ivory">{tile.cta}<span className="la-line" aria-hidden /></span>
        </div>
      </Link>
    </li>
  );
}
