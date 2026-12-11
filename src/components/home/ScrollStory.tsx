"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cx } from "@/lib/utils";
import { RevealText } from "../motion/RevealText";

export interface Chapter { id: string; title: string; text: string; image: { src: string; alt: string; position?: string } }

/**
 * Relato por capítulos: en escritorio la fotografía queda fija a la derecha y cada
 * capítulo la reemplaza con una cortina mientras el texto avanza a la izquierda.
 * No secuestra el scroll: el ritmo lo marca el usuario. En móvil cada capítulo
 * lleva su imagen en línea.
 */
export function ScrollStory({ chapters, label }: { chapters: Chapter[]; label: string }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.chapter));
    }, { rootMargin: "-45% 0px -45% 0px" });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const n = chapters.length;
  return (
    <div className="grid lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-5">
        {chapters.map((c, i) => (
          <article key={c.id} ref={(el) => { refs.current[i] = el; }} data-chapter={i} aria-label={`Capítulo ${i + 1} de ${n}`}
            className="flex flex-col justify-center py-12 lg:min-h-[82svh] lg:py-0">
            <div className="relative mb-8 aspect-[4/5] overflow-hidden bg-sand lg:hidden" data-reveal="mask">
              <Image src={c.image.src} alt={c.image.alt} fill sizes="100vw" className="object-cover" style={{ objectPosition: c.image.position }} />
            </div>
            <p className={cx("index-label t-ui transition-opacity duration-500", active === i ? "lg:opacity-100" : "lg:opacity-40")} data-index={String(i + 1).padStart(2, "0")}>
              <span>{label}</span>
            </p>
            <RevealText as="h3" text={c.title} className="display-xl mt-5" />
            <p data-reveal="fade" className="lede mt-6 max-w-md text-ink-soft" style={{ "--rv-delay": "180ms" } as CSSProperties}>{c.text}</p>
          </article>
        ))}
      </div>

      <div className="hidden lg:col-span-7 lg:block" aria-hidden>
        <div className="top-under-header sticky py-6" style={{ height: "calc(100svh - var(--header-h))" }}>
          <div className="relative h-full overflow-hidden bg-sand">
            {chapters.map((c, i) => (
              <div key={c.id} className="absolute inset-0 transition-[clip-path] duration-[1300ms] ease-[var(--ease-curtain)]"
                style={{ clipPath: i <= active ? "inset(0 0 0 0)" : "inset(100% 0 0 0)", zIndex: i }}>
                <div className={cx("absolute inset-0 transition-[scale] duration-[1600ms] ease-[var(--ease-out-expo)]", i === active ? "scale-100" : "scale-[1.08]")}>
                  <Image src={c.image.src} alt="" fill sizes="58vw" className="object-cover" style={{ objectPosition: c.image.position }} />
                </div>
              </div>
            ))}
            {/* Contador y progreso */}
            <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-6 bg-[linear-gradient(to_top,rgb(7_18_38/0.5),transparent)] p-7 text-ivory">
              <p className="font-display text-[15px] tabular">
                <span className="inline-block min-w-[2ch]">{String(active + 1).padStart(2, "0")}</span>
                <span className="mx-2 opacity-60">/</span>{String(n).padStart(2, "0")}
              </p>
              <div className="flex flex-1 justify-end gap-2">
                {chapters.map((c, i) => (
                  <span key={c.id} className="relative h-px w-16 overflow-hidden bg-ivory/35">
                    <span className="absolute inset-0 origin-left bg-ivory transition-transform duration-700 ease-[var(--ease-out-expo)]" style={{ transform: `scaleX(${i <= active ? 1 : 0})` }} />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
