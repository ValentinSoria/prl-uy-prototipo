"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { cx } from "@/lib/utils";
import { Words } from "../motion/RevealText";

export interface Campaign {
  id: string; eyebrow: string; title: string; accent?: string[]; text?: string;
  ctas: { label: string; href: string }[];
  /** 1 imagen = pantalla completa; 2 imágenes = díptico en escritorio (en móvil, la primera) */
  images: { src: string; alt: string; position?: string; mobilePosition?: string }[];
}

const DURATION = 7000;

/**
 * Hero de campañas a pantalla completa. Cada campaña entra con una cortina
 * (clip-path) sobre la anterior; el titular sube palabra por palabra.
 * Avanza solo cada 7 s, se pausa al pasar el cursor, al enfocar, fuera de pantalla
 * o con la pestaña oculta, y tiene control de pausa (WCAG 2.2.2).
 * Con movimiento reducido no avanza solo.
 */
export function HeroCampaigns({ campaigns }: { campaigns: Campaign[] }) {
  const [current, setCurrent] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [offscreen, setOffscreen] = useState(false);
  const [autoplay, setAutoplay] = useState(true);
  const ref = useRef<HTMLElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const n = campaigns.length;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setReady(true));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setAutoplay(false);
    const el = ref.current;
    const io = el && "IntersectionObserver" in window ? new IntersectionObserver(([e]) => setOffscreen(!e.isIntersecting), { threshold: 0.2 }) : null;
    if (el && io) io.observe(el);
    const onVis = () => setOffscreen(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  const go = useCallback((i: number) => {
    setCurrent((c) => {
      if (i === c) return c;
      setPrev(c);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setPrev(null), 1500);
      return i;
    });
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const paused = userPaused || hoverPaused || offscreen || !autoplay || n < 2;

  return (
    <section ref={ref} data-header-overlay aria-roledescription="carrusel" aria-label="Campañas destacadas"
      style={{ "--hero-dur": `${DURATION}ms` } as CSSProperties}
      className="hero relative -mt-[var(--header-h)] h-[calc(100svh-var(--top-bars)-var(--tabbar-h))] min-h-[600px] overflow-hidden bg-navy-950 text-ivory on-dark lg:min-h-[680px]"
      onMouseEnter={() => setHoverPaused(true)} onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setHoverPaused(true)} onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHoverPaused(false); }}>
      {campaigns.map((c, i) => {
        const state = i === current ? "active" : i === prev ? "prev" : "idle";
        const Heading = i === 0 ? "h1" : "h2";
        return (
          <div key={c.id} className="hero-slide absolute inset-0" data-state={state} data-first={i === 0 && prev === null ? "" : undefined} data-ready={ready ? "" : undefined}
            role="group" aria-roledescription="diapositiva" aria-label={`${i + 1} de ${n}: ${c.eyebrow}`} aria-hidden={i !== current} inert={i !== current}>
            <div className={cx("absolute inset-0 grid", c.images.length > 1 && "md:grid-cols-2")}>
              {c.images.map((img, k) => (
                <div key={img.src} className={cx("relative overflow-hidden", k > 0 && "hidden md:block")}>
                  <div className="hero-img absolute inset-0">
                    <Image src={img.src} alt={img.alt} fill priority={i === 0} quality={80} sizes={c.images.length > 1 ? "(min-width: 768px) 50vw, 100vw" : "100vw"}
                      className="object-cover" style={{ objectPosition: img.position ?? "50% 40%" }} />
                  </div>
                </div>
              ))}
            </div>
            {/* Velos: arriba para el header transparente, abajo para el titular (contraste AA) */}
            <div aria-hidden className="absolute inset-x-0 top-0 h-48 bg-[linear-gradient(to_bottom,rgb(7_18_38/0.55),transparent)]" />
            <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(7_18_38/0.88)_0%,rgb(7_18_38/0.55)_32%,rgb(7_18_38/0.08)_62%,transparent_80%)]" />

            <div className="absolute inset-x-0 bottom-0 pb-28 sm:pb-32 lg:pb-20">
              <div className="container-x"><div className="lg:max-w-[64%]">
                <p className="hero-fade index-label" data-index={`0${i + 1}`}><span>{c.eyebrow}</span></p>
                <Heading className="display-hero mt-5 max-w-[15ch] lg:max-w-[13ch]"><Words text={c.title} accent={c.accent} /></Heading>
                <div className="hero-fade mt-7 flex flex-col gap-6 lg:mt-9 lg:flex-row lg:items-center lg:gap-10">
                  {c.text && <p className="lede max-w-sm text-ivory/88">{c.text}</p>}
                  <div className="flex flex-wrap gap-3">
                    {c.ctas.map((cta, k) => <Link key={cta.href} href={cta.href} tabIndex={i === current ? 0 : -1} className={cx("btn", k === 0 ? "btn-light" : "btn-outline-light")}>{cta.label}</Link>)}
                  </div>
                </div>
              </div></div>
            </div>
          </div>
        );
      })}

      {/* Controles: campañas con barra de progreso + pausa */}
      {n > 1 && (
        <div className="absolute inset-x-0 bottom-0 z-10 pb-7 sm:pb-9 lg:hidden">
          <div className="container-x flex items-center gap-4">
            <ol className="flex flex-1 gap-3" aria-label="Elegir campaña">
              {campaigns.map((c, i) => (
                <li key={c.id} className="flex-1">
                  <button type="button" onClick={() => go(i)} aria-label={`Campaña ${i + 1}: ${c.eyebrow}`} aria-current={i === current} className="block w-full py-3">
                    <span className="hero-bar"><span data-on={i === current ? "" : undefined} data-paused={paused ? "" : undefined} onAnimationEnd={() => go((current + 1) % n)} /></span>
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => setUserPaused((p) => !p)} className="grid size-10 shrink-0 place-items-center rounded-full border border-ivory/40 text-ivory hover:border-ivory t-micro transition-colors"
              aria-label={userPaused ? "Reanudar campañas" : "Pausar campañas"} hidden={!autoplay}>
              <PlayPause playing={!userPaused} />
            </button>
          </div>
        </div>
      )}
      {n > 1 && (
        <div className="absolute bottom-0 right-0 z-10 hidden w-[min(34vw,460px)] pb-20 pr-[56px] lg:block">
          <ol className="grid gap-1" aria-label="Elegir campaña">
            {campaigns.map((c, i) => (
              <li key={c.id}>
                <button type="button" onClick={() => go(i)} aria-current={i === current} className={cx("group grid w-full grid-cols-[28px_1fr] items-center gap-x-3 py-2 text-left t-ui transition-opacity", i === current ? "opacity-100" : "opacity-55 hover:opacity-90")}>
                  <span className="font-display text-[15px] tabular">0{i + 1}</span>
                  <span className="text-[12px] font-semibold uppercase tracking-[0.16em]">{c.eyebrow}</span>
                  <span className="col-start-2 mt-2 hero-bar"><span data-on={i === current ? "" : undefined} data-paused={paused ? "" : undefined} onAnimationEnd={() => go((current + 1) % n)} /></span>
                </button>
              </li>
            ))}
          </ol>
          {autoplay && (
            <button type="button" onClick={() => setUserPaused((p) => !p)} className="mt-4 inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-ivory/80 hover:text-ivory"
              aria-label={userPaused ? "Reanudar campañas" : "Pausar campañas"}>
              <PlayPause playing={!userPaused} /> {userPaused ? "Reanudar" : "Pausa"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function PlayPause({ playing }: { playing: boolean }) {
  return playing
    ? <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M3 1.5v9M9 1.5v9" stroke="currentColor" strokeWidth="1.4" /></svg>
    : <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M3 1.5 10 6 3 10.5Z" fill="currentColor" /></svg>;
}
