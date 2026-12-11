/**
 * Microinteracción de "agregar a la bolsa": una miniatura del producto viaja hasta el
 * ícono de la bolsa y el contador late. Con movimiento reducido solo late el contador.
 */
export function flyToBag(from: Element | null | undefined) {
  const bump = () => window.dispatchEvent(new CustomEvent("prl:bag-bump"));
  window.dispatchEvent(new CustomEvent("prl:header-show"));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const target = [...document.querySelectorAll<HTMLElement>("[data-bag-target]")].find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
  });
  if (reduce || !from || !target || typeof (from as HTMLElement).animate !== "function") { bump(); return; }
  const r1 = from.getBoundingClientRect();
  if (!r1.width || r1.bottom < 0 || r1.top > window.innerHeight) { bump(); return; }
  const ghost = document.createElement("div");
  const src = from instanceof HTMLImageElement ? from.currentSrc || from.src : from.querySelector("img")?.currentSrc;
  Object.assign(ghost.style, {
    position: "fixed", left: `${r1.left}px`, top: `${r1.top}px`, width: `${r1.width}px`, height: `${r1.height}px`, zIndex: "80", pointerEvents: "none",
    background: `var(--color-cream) ${src ? `url("${src}") center / contain no-repeat` : ""}`, transformOrigin: "center",
  } as Partial<CSSStyleDeclaration>);
  document.body.appendChild(ghost);
  // La bolsa puede moverse mientras el header reaparece: se lee su posición final
  requestAnimationFrame(() => {
    const r2 = target.getBoundingClientRect();
    const dx = r2.left + r2.width / 2 - (r1.left + r1.width / 2);
    const dy = r2.top + r2.height / 2 - (r1.top + r1.height / 2);
    const s = Math.max(0.06, 28 / Math.max(r1.width, r1.height));
    const anim = ghost.animate(
      [
        { transform: "translate(0,0) scale(1)", opacity: 1 },
        { transform: `translate(${dx * 0.35}px, ${dy * 0.55 - 40}px) scale(${Math.max(s, 0.42)})`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.35 },
      ],
      { duration: 820, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" },
    );
    anim.finished.catch(() => undefined).finally(() => { ghost.remove(); bump(); });
  });
}
