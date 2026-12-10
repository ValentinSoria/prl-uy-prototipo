"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProductSummary } from "@/lib/commerce/types";
import { useStore } from "@/lib/client/store";
import { ProductCard } from "./ProductCard";

export function FavoritesView() {
  const { fav, hydrated, loggedIn } = useStore();
  const [items, setItems] = useState<ProductSummary[] | null>(null);
  const key = fav.join(",");
  useEffect(() => {
    if (!hydrated) return;
    if (!key) { setItems([]); return; }
    fetch(`/api/products/by-ids?ids=${encodeURIComponent(key)}`).then((r) => r.json()).then((d) => setItems(d.products ?? [])).catch(() => setItems([]));
  }, [key, hydrated]);

  if (!hydrated || items === null) {
    return <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4" aria-busy="true">{[0, 1, 2, 3].map((i) => <li key={i}><div className="skeleton aspect-[4/5]" /><div className="skeleton mt-3 h-4 w-2/3" /></li>)}</ul>;
  }
  if (!items.length) {
    return (
      <div className="mt-10 border border-line bg-paper px-6 py-16 text-center">
        <p className="font-display text-2xl">Todavía no guardaste productos</p>
        <p className="mx-auto mt-3 max-w-md text-muted">Tocá el corazón en cualquier producto para guardarlo acá.{!loggedIn && " Si ingresás a tu cuenta, tus favoritos se guardan también en ella."}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-2"><Link href="/novedades" className="btn btn-primary btn-sm">Ver novedades</Link>{!loggedIn && <Link href="/cuenta/ingresar?volver=/favoritos" className="btn btn-secondary btn-sm">Ingresar</Link>}</div>
      </div>
    );
  }
  return (
    <>
      <p className="mt-3 text-muted">{items.length === 1 ? "1 producto guardado" : `${items.length} productos guardados`}{!loggedIn && <> · <Link href="/cuenta/ingresar?volver=/favoritos" className="link-text">Ingresá</Link> para guardarlos en tu cuenta</>}</p>
      <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">
        {items.map((p, i) => <li key={p.id}><ProductCard product={p} listName="Favoritos" index={i} /></li>)}
      </ul>
    </>
  );
}
