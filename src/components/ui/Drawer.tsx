"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconClose } from "./icons";
import { cx } from "@/lib/utils";

/**
 * Panel lateral / modal accesible sobre <dialog>: trampa de foco nativa,
 * cierre con Esc, retorno del foco al disparador y bloqueo del scroll.
 */
export function Drawer({ open, onClose, side = "right", title, children, footer, className, labelledBy, wide }: {
  open: boolean; onClose: () => void; side?: "right" | "left" | "center" | "bottom"; title?: ReactNode; children: ReactNode;
  footer?: ReactNode; className?: string; labelledBy?: string; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<Element | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      returnFocus.current = document.activeElement;
      d.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!open && d.open) {
      d.close();
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onClosed = () => {
      document.documentElement.style.overflow = "";
      if (returnFocus.current instanceof HTMLElement) returnFocus.current.focus();
      onClose();
    };
    d.addEventListener("close", onClosed);
    return () => d.removeEventListener("close", onClosed);
  }, [onClose]);

  const pos = {
    right: "ml-auto mr-0 my-0 h-dvh max-h-dvh w-full max-w-[440px] anim-drawer-right",
    left: "mr-auto ml-0 my-0 h-dvh max-h-dvh w-full max-w-[400px] anim-drawer-left",
    center: cx("m-auto w-[calc(100%-32px)] max-h-[88dvh] anim-rise", wide ? "max-w-3xl" : "max-w-lg"),
    bottom: "mt-auto mb-0 mx-0 w-full max-w-none max-h-[88dvh] anim-drawer-bottom",
  }[side];

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={cx("drawer bg-paper text-ink p-0 flex-col overflow-hidden open:flex backdrop:bg-ink/35", pos, className)}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
    >
      {title !== undefined && (
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div id={labelledBy} className="label-caps">{title}</div>
          <button type="button" onClick={onClose} className="-mr-2 grid size-10 place-items-center text-ink hover:text-navy-700 t-micro transition-colors" aria-label="Cerrar">
            <IconClose />
          </button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {footer && <div className="border-t border-line bg-paper px-5 py-4 sm:px-6 safe-bottom">{footer}</div>}
    </dialog>
  );
}
