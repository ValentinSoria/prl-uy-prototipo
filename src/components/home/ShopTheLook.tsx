"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { ProductSummary } from "@/lib/commerce/types";
import { formatPrice, cx } from "@/lib/utils";
import { IconArrowRight, IconChevronLeft } from "../ui/icons";
import { Drawer } from "../ui/Drawer";
import { QuickShop, loadQuickProduct } from "../product/QuickShop";

interface Look { id: string; title: string; subtitle: string; products: ProductSummary[] }

/**
 * Composiciones tipo flat lay hechas con las ilustraciones reales del catálogo:
 * cada punto corresponde exactamente al producto que se ve, nunca a una foto ajena.
 * Posición (left, top, ancho en % del tablero) y giro de cada prenda.
 */
const LAYOUTS: Record<number, { l: number; t: number; w: number; r: number }[]> = {
  2: [{ l: 6, t: 8, w: 52, r: -3 }, { l: 46, t: 30, w: 48, r: 4 }],
  3: [{ l: 3, t: 3, w: 50, r: -4 }, { l: 50, t: 8, w: 46, r: 3 }, { l: 24, t: 46, w: 48, r: -2 }],
  4: [{ l: 2, t: 2, w: 50, r: -4 }, { l: 50, t: 6, w: 44, r: 3 }, { l: 6, t: 60, w: 34, r: -8 }, { l: 46, t: 60, w: 46, r: 7 }],
};

export function ShopTheLook({ looks }: { looks: Look[] }) {
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const id = useId();
  const tabsRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
  const look = looks[active];
  const items = look?.products.slice(0, 4) ?? [];
  const layout = LAYOUTS[Math.max(2, items.length)] ?? LAYOUTS[4];

  // Indicador de pestaña que se desliza hasta la pestaña activa
  const measure = useCallback(() => {
    const el = tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
  }, [active]);
  useLayoutEffect(() => { measure(); }, [measure]);
  useEffect(() => { window.addEventListener("resize", measure); return () => window.removeEventListener("resize", measure); }, [measure]);

  // Precarga de los productos del look para que la compra rápida abra al instante
  useEffect(() => { items.forEach((p) => void loadQuickProduct(p.slug)); }, [look?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!look) return null;
  const choose = (i: number) => {
    setSelected(i);
    if (window.matchMedia("(max-width: 1023.98px)").matches) setSheet(true);
  };
  const changeLook = (i: number) => { setActive(i); setSelected(null); setHovered(null); };
  const focus = hovered ?? selected;
  const current = selected !== null ? items[selected] : null;

  return (
    <div>
      <div ref={tabsRef} role="tablist" aria-label="Looks" className="no-scrollbar relative -mx-5 flex gap-8 overflow-x-auto border-b border-line px-5 sm:mx-0 sm:px-0">
        {looks.map((l, i) => (
          <button key={l.id} type="button" role="tab" data-tab={i} id={`${id}-tab-${i}`} aria-selected={i === active} aria-controls={`${id}-panel`} tabIndex={i === active ? 0 : -1}
            onClick={() => changeLook(i)}
            onKeyDown={(e) => {
              const n = e.key === "ArrowRight" ? (active + 1) % looks.length : e.key === "ArrowLeft" ? (active - 1 + looks.length) % looks.length : null;
              if (n !== null) { changeLook(n); tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${n}"]`)?.focus(); }
            }}
            className={cx("shrink-0 py-4 text-[12.5px] font-semibold uppercase tracking-[0.14em] t-ui transition-colors", i === active ? "text-ink" : "text-muted hover:text-ink")}>
            <span className="mr-2 font-display text-[14px] normal-case tracking-normal text-stone">0{i + 1}</span>{l.title}
          </button>
        ))}
        {indicator && <span aria-hidden className="absolute bottom-[-1px] h-[2px] bg-ink t-panel transition-[left,width]" style={{ left: indicator.left, width: indicator.width }} />}
      </div>

      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`} className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
        {/* Tablero */}
        <div className="lg:col-span-7">
          <div className="look-board relative aspect-square w-full overflow-hidden bg-[#e9e1d3]" onMouseLeave={() => setHovered(null)}>
            <span aria-hidden className="pointer-events-none absolute left-5 top-5 font-display text-[13px] text-ink-soft/70">Look 0{active + 1} · {look.title}</span>
            {items.map((p, i) => {
              const pos = layout[i];
              const dim = focus !== null && focus !== i;
              return (
                <div key={`${look.id}-${p.id}`} className="anim-card absolute" style={{ left: `${pos.l}%`, top: `${pos.t}%`, width: `${pos.w}%`, "--ci": i } as CSSProperties}>
                  <img src={`${p.colors[0]?.image}${p.colors[0]?.image.includes("?") ? "&" : "?"}fondo=no`} alt="" aria-hidden loading="lazy"
                    className={cx("look-item aspect-[4/5] w-full object-contain t-panel transition-[opacity,scale,filter]", dim && "opacity-35", focus === i && "scale-[1.04]")}
                    style={{ rotate: `${pos.r}deg` }} />
                  <button type="button" onClick={() => choose(i)} onMouseEnter={() => setHovered(i)} onFocus={() => setHovered(i)} onBlur={() => setHovered(null)}
                    aria-label={`${p.name}, ${formatPrice(p.price)}. Ver y agregar`} aria-pressed={selected === i}
                    className={cx("hotspot absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2", selected === i && "is-on")}>
                    <span aria-hidden>{i + 1}</span>
                  </button>
                </div>
              );
            })}
          </div>
          <p className="tiny mt-3 text-muted">Composición con las ilustraciones de demostración del catálogo. Tocá un punto para ver la prenda.</p>
        </div>

        {/* Detalle del look / del producto elegido */}
        <div className="lg:col-span-5">
          <div className="hidden lg:block">
            {current ? (
              <div key={current.id} className="anim-rise">
                <button type="button" onClick={() => setSelected(null)} className="mb-6 inline-flex items-center gap-2 text-[13px] text-muted hover:text-ink t-micro transition-colors">
                  <IconChevronLeft size={16} /> Volver al look
                </button>
                <QuickShop slug={current.slug} initialColor={current.colors[0]?.code} listName={`Shop the Look · ${look.title}`} />
              </div>
            ) : (
              <LookSummary look={look} items={items} onChoose={choose} onHover={setHovered} />
            )}
          </div>
          <div className="lg:hidden"><LookSummary look={look} items={items} onChoose={choose} onHover={setHovered} /></div>
        </div>
      </div>

      <Drawer open={sheet && !!current} onClose={() => setSheet(false)} side="bottom" title={current ? `Look · ${look.title}` : ""} labelledBy={`${id}-sheet`}>
        <div className="px-5 pb-8 pt-5">{current && <QuickShop key={current.id} slug={current.slug} initialColor={current.colors[0]?.code} listName={`Shop the Look · ${look.title}`} onAdded={() => setSheet(false)} />}</div>
      </Drawer>
    </div>
  );
}

function LookSummary({ look, items, onChoose, onHover }: { look: Look; items: ProductSummary[]; onChoose: (i: number) => void; onHover: (i: number | null) => void }) {
  const total = items.reduce((a, p) => a + p.price, 0);
  return (
    <div key={look.id} className="anim-rise">
      <p className="eyebrow text-muted">Shop the Look</p>
      <h3 className="display-md mt-3">{look.title}</h3>
      <p className="mt-3 text-[16px] text-ink-soft">{look.subtitle}</p>
      <ol className="mt-8 border-t border-line">
        {items.map((p, i) => (
          <li key={p.id} className="border-b border-line">
            <button type="button" onClick={() => onChoose(i)} onMouseEnter={() => onHover(i)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(i)} onBlur={() => onHover(null)}
              className="group flex w-full items-center gap-4 py-4 text-left">
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-ink text-[12px] tabular t-ui transition-colors group-hover:bg-ink group-hover:text-ivory">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15.5px]">{p.name}</span>
                <span className="text-[13.5px] text-muted">{p.colors[0]?.name}{p.fit ? ` · ${p.fit}` : ""}</span>
              </span>
              <span className="text-[14.5px] tabular">{formatPrice(p.price)}</span>
              <IconArrowRight size={16} className="text-muted t-ui transition-transform group-hover:translate-x-1" />
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-5 flex items-baseline justify-between text-[14px] text-muted"><span>El look completo</span><span className="tabular text-ink">{formatPrice(total)}</span></p>
      <p className="mt-2 text-[13px] text-muted">Elegí color y talle de cada prenda sin salir del look.</p>
    </div>
  );
}
