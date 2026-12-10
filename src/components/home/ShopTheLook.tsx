"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { ProductSummary } from "@/lib/commerce/types";
import { formatPrice, cx } from "@/lib/utils";
import { IconArrowRight } from "../ui/icons";

interface Look { id: string; title: string; subtitle: string; products: ProductSummary[] }

/** Looks armados con los productos reales del catálogo (composición tipo flat lay, sin fotos ajenas al producto). */
export function ShopTheLook({ looks }: { looks: Look[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const look = looks[active];
  if (!look) return null;
  return (
    <div>
      <div role="tablist" aria-label="Looks" className="no-scrollbar -mx-5 flex gap-6 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        {looks.map((l, i) => (
          <button key={l.id} role="tab" id={`${id}-tab-${i}`} aria-selected={i === active} aria-controls={`${id}-panel`} tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => { if (e.key === "ArrowRight") setActive((active + 1) % looks.length); if (e.key === "ArrowLeft") setActive((active - 1 + looks.length) % looks.length); }}
            className={cx("shrink-0 border-b py-2 text-[13px] font-semibold uppercase tracking-[0.12em] t-micro transition-colors", i === active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")}>
            {l.title}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`} key={look.id} className="mt-8 grid gap-8 anim-fade lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          <div className="grid grid-cols-2 gap-2 bg-sand/60 p-2 sm:gap-3 sm:p-3">
            {look.products.slice(0, 4).map((p, i) => (
              <Link key={p.id} href={`/producto/${p.slug}`} className={cx("group block bg-cream", look.products.length === 3 && i === 0 && "row-span-2")} aria-label={p.name}>
                <img src={p.colors[0]?.image} alt="" loading="lazy" className={cx("size-full object-contain t-editorial transition-transform group-hover:scale-[1.02]", look.products.length === 3 && i === 0 ? "aspect-[4/10]" : "aspect-[4/5]")} />
              </Link>
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 lg:pt-4">
          <p className="eyebrow text-muted">Shop the Look</p>
          <h3 className="display-md mt-3">{look.title}</h3>
          <p className="mt-2 text-muted">{look.subtitle}</p>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {look.products.map((p) => (
              <li key={p.id}>
                <Link href={`/producto/${p.slug}`} className="group flex items-center gap-4 py-3">
                  <img src={p.colors[0]?.image} alt="" className="aspect-[4/5] w-14 bg-cream object-contain" loading="lazy" />
                  <span className="flex-1">
                    <span className="block text-[14.5px] group-hover:underline underline-offset-4">{p.name}</span>
                    <span className="text-[13px] text-muted">{p.colors[0]?.name}</span>
                  </span>
                  <span className="text-[14px] tabular">{formatPrice(p.price)}</span>
                  <IconArrowRight size={16} className="text-muted t-micro transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-muted">Elegí color y talle en cada producto.</p>
        </div>
      </div>
    </div>
  );
}
