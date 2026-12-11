"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconClose } from "./icons";
import { cx } from "@/lib/utils";

/**
 * Panel lateral / modal / hoja inferior accesible sobre <dialog>: trampa de foco nativa,
 * cierre con Esc, retorno del foco al disparador y bloqueo del scroll.
 * Entra y sale con la misma curva (la salida se anima antes de cerrar el diálogo).
 * La hoja inferior se puede cerrar deslizándola hacia abajo desde la manija.
 */
export function Drawer({ open, onClose, side = "right", title, children, footer, className, labelledBy, wide }: {
  open: boolean; onClose: () => void; side?: "right" | "left" | "center" | "bottom"; title?: ReactNode; children: ReactNode;
  footer?: ReactNode; className?: string; labelledBy?: string; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<Element | null>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      returnFocus.current = document.activeElement;
      d.removeAttribute("data-closing");
      d.style.translate = "";
      d.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!open && d.open) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) { d.close(); return; }
      d.setAttribute("data-closing", "");
      // Reinicia la animación de entrada en sentido inverso
      d.style.animation = "none";
      void d.offsetWidth;
      d.style.animation = "";
      const t = window.setTimeout(() => { d.removeAttribute("data-closing"); if (d.open) d.close(); }, 300);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onClosed = () => {
      document.documentElement.style.overflow = "";
      d.style.translate = "";
      if (returnFocus.current instanceof HTMLElement) returnFocus.current.focus({ preventScroll: true });
      onClose();
    };
    d.addEventListener("close", onClosed);
    return () => d.removeEventListener("close", onClosed);
  }, [onClose]);

  const pos = {
    right: "ml-auto mr-0 my-0 h-dvh max-h-dvh w-full max-w-[460px] anim-drawer-right",
    left: "mr-auto ml-0 my-0 h-dvh max-h-dvh w-full max-w-[420px] anim-drawer-left",
    center: cx("m-auto w-[calc(100%-32px)] max-h-[88dvh] anim-modal", wide ? "max-w-3xl" : "max-w-lg"),
    bottom: "mt-auto mb-0 mx-0 w-full max-w-none max-h-[90dvh] rounded-t-[14px] anim-drawer-bottom",
  }[side];

  // Gesto: deslizar la hoja inferior hacia abajo para cerrarla
  const onPointerDown = (e: React.PointerEvent) => {
    if (side !== "bottom" || e.pointerType === "mouse") return;
    drag.current = { y: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    ref.current.style.transition = "none";
    ref.current.style.translate = `0 ${drag.current.dy}px`;
  };
  const onPointerUp = () => {
    const d = ref.current;
    if (!drag.current || !d) return;
    const { dy } = drag.current;
    drag.current = null;
    d.style.transition = "translate 360ms var(--ease-out-expo)";
    if (dy > 110) { d.style.translate = "0 100%"; window.setTimeout(() => { d.style.transition = ""; if (d.open) d.close(); }, 280); }
    else { d.style.translate = ""; window.setTimeout(() => { d.style.transition = ""; }, 380); }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={cx("drawer bg-paper text-ink p-0 flex-col overflow-hidden open:flex", pos, className)}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
    >
      {side === "bottom" && (
        <div className="flex touch-none justify-center pb-1 pt-2.5" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} aria-hidden>
          <span className="h-1 w-10 rounded-full bg-line-strong" />
        </div>
      )}
      {title !== undefined && (
        <div className={cx("flex items-center justify-between gap-4 border-b border-line px-5 sm:px-7", side === "bottom" ? "touch-none py-3" : "py-4 sm:py-5")}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <div id={labelledBy} className="label-caps">{title}</div>
          <button type="button" onClick={onClose} className="-mr-2 grid size-10 place-items-center rounded-full text-ink hover:bg-cream t-ui transition-[background-color,rotate] hover:rotate-90" aria-label="Cerrar">
            <IconClose />
          </button>
        </div>
      )}
      <div className="drawer-body min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {footer && <div className="border-t border-line bg-paper px-5 py-4 sm:px-7 safe-bottom">{footer}</div>}
    </dialog>
  );
}
