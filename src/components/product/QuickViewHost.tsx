"use client";

import { useEffect, useState } from "react";
import { Drawer } from "../ui/Drawer";
import { QuickShop } from "./QuickShop";

interface Req { slug: string; color?: string; listName?: string }
const EVENT = "prl:quick-view";

/** Abre la vista rápida desde cualquier tarjeta sin montar un diálogo por producto. */
export function openQuickView(req: Req) {
  window.dispatchEvent(new CustomEvent<Req>(EVENT, { detail: req }));
}

/** Un único diálogo de vista rápida para toda la tienda: modal en escritorio, hoja inferior en móvil. */
export function QuickViewHost() {
  const [req, setReq] = useState<Req | null>(null);
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const on = (e: Event) => {
      setMobile(window.matchMedia("(max-width: 767.98px)").matches);
      setReq((e as CustomEvent<Req>).detail);
      setOpen(true);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return (
    <Drawer open={open} onClose={() => setOpen(false)} side={mobile ? "bottom" : "center"} wide title="Vista rápida" labelledBy="vista-rapida-titulo" className={mobile ? "" : "!max-w-4xl"}>
      <div className="px-5 py-6 sm:px-8 sm:py-8">
        {req && <QuickShop key={`${req.slug}-${req.color}`} slug={req.slug} initialColor={req.color} listName={req.listName} compact={mobile} onAdded={() => setOpen(false)} />}
      </div>
    </Drawer>
  );
}
