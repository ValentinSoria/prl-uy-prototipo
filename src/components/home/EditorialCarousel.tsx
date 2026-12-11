"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/utils";
import { IconChevronLeft, IconChevronRight } from "../ui/icons";

/**
 * Carrusel editorial: desplazamiento nativo con snap (táctil y trackpad), arrastre
 * con mouse, flechas y barra de progreso. Un cursor «Arrastrar» acompaña al puntero
 * en escritorio. No intercepta el scroll vertical de la página.
 */
export function EditorialCarousel({ children, label, tone = "light", itemClassName }: {
  children: ReactNode; label: string; tone?: "light" | "dark"; itemClassName?: string;
}) {
  const track = useRef<HTMLUListElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [progress, setProgress] = useState(0);
  const [thumb, setThumb] = useState(0.25);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [dragging, setDragging] = useState(false);
  const dark = tone === "dark";

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setThumb(Math.min(1, el.clientWidth / el.scrollWidth));
    setProgress(max > 0 ? el.scrollLeft / max : 0);
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft >= max - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const step = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const item = el.querySelector("li");
    const w = item ? item.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || "0") : el.clientWidth * 0.8;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * w, behavior: reduce ? "auto" : "smooth" });
  };

  // Arrastre con mouse (en táctil manda el scroll nativo)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !track.current) return;
    drag.current = { x: e.clientX, left: track.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const c = cursor.current;
    if (c && e.pointerType === "mouse") {
      const r = e.currentTarget.getBoundingClientRect();
      c.style.translate = `${e.clientX - r.left + 18}px ${e.clientY - r.top + 18}px`;
      // Sobre enlaces y botones, la etiqueta se oculta para no tapar la acción
      c.dataset.hide = (e.target as Element).closest("a, button") && !drag.current?.moved ? "true" : "false";
    }
    const d = drag.current;
    const el = track.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      setDragging(true);
      el.setPointerCapture(e.pointerId);
    }
    if (d.moved) el.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    if (drag.current?.moved) window.setTimeout(() => setDragging(false), 0);
    drag.current = null;
  };

  return (
    <div role="region" aria-roledescription="carrusel" aria-label={label} className="group/car relative">
      <div className="relative" onPointerMove={onPointerMove}>
        <ul ref={track} onScroll={measure}
          onPointerDown={onPointerDown} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
          onClickCapture={(e) => { if (dragging) { e.preventDefault(); e.stopPropagation(); } }}
          onDragStart={(e) => e.preventDefault()}
          className={cx("no-scrollbar container-x flex gap-4 overflow-x-auto overscroll-x-contain sm:gap-6",
            dragging ? "cursor-grabbing select-none snap-none" : "snap-x snap-mandatory [@media(hover:hover)]:cursor-grab")}
          style={{ scrollPaddingInline: "var(--container-pad, 20px)" }}>
          {Children.map(children, (child) => (
            <li className={cx("w-[72%] shrink-0 snap-start xs:w-[58%] sm:w-[40%] lg:w-[27%] xl:w-[23%]", itemClassName)}>{child}</li>
          ))}
        </ul>
        {/* Cursor «Arrastrar» (solo puntero fino) */}
        <div ref={cursor} aria-hidden data-hide="false" className="group/cur pointer-events-none absolute left-0 top-0 z-20 hidden [@media(hover:hover)]:block">
          <span className={cx("block whitespace-nowrap px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] opacity-0 scale-75 transition-[opacity,scale] duration-300 ease-[var(--ease-out-expo)] group-hover/car:opacity-100 group-hover/car:scale-100 group-data-[hide=true]/cur:!opacity-0",
            dark ? "bg-ivory text-navy-950" : "bg-navy-950 text-ivory")}>← Arrastrar →</span>
        </div>
      </div>

      <div className="container-x mt-10 flex items-center gap-6">
        <div className={cx("relative h-px flex-1 overflow-hidden", dark ? "bg-ivory/20" : "bg-line-strong")} aria-hidden>
          <span className={cx("absolute inset-y-0 left-0 transition-[translate] duration-150", dark ? "bg-ivory" : "bg-ink")}
            style={{ width: `${thumb * 100}%`, translate: `${progress * (1 / thumb - 1) * 100}% 0` }} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => step(-1)} disabled={edges.start} aria-label="Anterior"
            className={cx("grid size-11 place-items-center rounded-full border t-ui transition-[background-color,color,opacity] disabled:opacity-30", dark ? "border-ivory/40 hover:enabled:bg-ivory hover:enabled:text-navy-950" : "border-line-strong hover:enabled:bg-ink hover:enabled:text-ivory")}>
            <IconChevronLeft size={18} />
          </button>
          <button type="button" onClick={() => step(1)} disabled={edges.end} aria-label="Siguiente"
            className={cx("grid size-11 place-items-center rounded-full border t-ui transition-[background-color,color,opacity] disabled:opacity-30", dark ? "border-ivory/40 hover:enabled:bg-ivory hover:enabled:text-navy-950" : "border-line-strong hover:enabled:bg-ink hover:enabled:text-ivory")}>
            <IconChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
