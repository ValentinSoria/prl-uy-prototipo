"use client";

import { useEffect, useRef, type ReactNode } from "react";

const TONES: Record<string, string> = {
  ivory: "var(--color-ivory)", porcelain: "var(--color-porcelain)", bone: "var(--color-bone)", cream: "var(--color-cream)", sand: "var(--color-sand)",
};

/**
 * Cambia el fondo de la página entre tonos claros según la sección que ocupa el centro
 * de la pantalla (atributo data-tone). Las secciones oscuras tienen fondo propio,
 * así el texto nunca queda sin contraste durante la transición.
 */
export function ThemeScroller({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const tone = (e.target as HTMLElement).dataset.tone ?? "ivory";
        if (TONES[tone]) root.style.setProperty("--theme-bg", TONES[tone]);
      }
    }, { rootMargin: "-50% 0px -50% 0px", threshold: 0 });
    root.querySelectorAll("[data-tone]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  return <div ref={ref} data-theme-root className={className}>{children}</div>;
}
