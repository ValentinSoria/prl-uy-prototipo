"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { formatPrice } from "@/lib/utils";
import { track } from "@/lib/client/analytics";
import { IconArrowRight, IconClose, IconSearch } from "../ui/icons";

interface Suggest {
  products: { slug: string; name: string; price: number; image: string; color: string }[];
  categories: { label: string; href: string }[];
  colors: { label: string; href: string; hex: string }[];
}

const POPULAR = ["Polo de piqué", "Camisa Oxford", "Lino", "Sweater trenzado", "Gorra", "Bermuda"];

export function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [data, setData] = useState<Suggest | null>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setData(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = window.setTimeout(() => {
      fetch(`/api/search/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: Suggest | null) => { setData(d); setActive(-1); })
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, 180);
    return () => { ctrl.abort(); window.clearTimeout(t); };
  }, [query]);

  const options: { href: string; label: string }[] = data
    ? [...data.products.map((p) => ({ href: `/producto/${p.slug}`, label: p.name })), ...data.categories, ...data.colors]
    : [];

  const submit = (term: string) => {
    const t = term.trim();
    if (!t) return;
    track("search", { search_term: t });
    router.push(`/buscar?q=${encodeURIComponent(t)}`);
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!options.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % options.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? options.length - 1 : a - 1)); }
    else if (e.key === "Enter" && active >= 0) { e.preventDefault(); router.push(options[active].href); onClose(); }
  };

  let idx = -1;
  const optProps = (href: string) => {
    idx += 1;
    const i = idx;
    return { id: `${listId}-${i}`, role: "option" as const, "aria-selected": active === i, onClick: onClose, href, className: active === i ? "bg-cream" : "" };
  };

  return (
    <div className="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--header-h))] overflow-y-auto border-b border-line bg-ivory text-ink [animation:mega-in_560ms_var(--ease-out-expo)_both] max-lg:fixed max-lg:inset-0 max-lg:top-0 max-lg:z-50 max-lg:max-h-none max-lg:pb-[calc(var(--tabbar-h)+24px)] max-lg:[animation:drawer-bottom_480ms_var(--ease-out-expo)_both]">
      <div className="container-x py-5 lg:pb-12 lg:pt-10">
        <form role="search" onSubmit={(e) => { e.preventDefault(); submit(query); }} className="group/search relative flex items-center gap-3 pb-2">
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-line-strong" />
          <span aria-hidden className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-0 bg-ink transition-transform duration-700 ease-[var(--ease-out-expo)] group-focus-within/search:scale-x-100" />
          <IconSearch size={22} className="text-muted" />
          <label htmlFor="buscador" className="sr-only">Buscar productos</label>
          <input
            id="buscador" ref={input} type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
            placeholder="Buscá por producto, color o categoría" autoComplete="off" enterKeyHint="search" maxLength={80}
            role="combobox" aria-expanded={options.length > 0} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            className="min-w-0 flex-1 bg-transparent py-2 font-display text-[1.7rem] placeholder:text-stone focus:outline-none lg:text-[2.6rem]"
          />
          <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full t-ui transition-[background-color,rotate] hover:rotate-90 hover:bg-cream" aria-label="Cerrar búsqueda"><IconClose /></button>
        </form>

        <div id={listId} role="listbox" aria-label="Sugerencias" className="mt-6 grid gap-8 lg:grid-cols-12" aria-busy={loading}>
          {!data && (
            <div className="lg:col-span-12">
              <p className="index-label text-muted" data-index="—"><span>Búsquedas frecuentes</span></p>
              <ul className="mt-4 flex flex-wrap gap-x-7 gap-y-1">
                {POPULAR.map((p, i) => (
                  <li key={p} className="anim-rise" style={{ animationDelay: `${120 + i * 50}ms` }}>
                    <button type="button" onClick={() => submit(p)} className="group/pop flex items-center gap-2 py-1.5 font-display text-[1.35rem] t-ui transition-opacity hover:opacity-70 lg:text-[1.6rem]">
                      {p}<IconArrowRight size={16} className="-translate-x-1 opacity-0 t-ui transition-[opacity,translate] group-hover/pop:translate-x-0 group-hover/pop:opacity-100" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data && (
            <>
              <div className="lg:col-span-8">
                <p className="eyebrow text-muted">Productos</p>
                {data.products.length === 0 ? (
                  <p className="mt-3 text-muted">No encontramos productos para «{query.trim()}». Probá con otra palabra, por ejemplo «polo» o «lino».</p>
                ) : (
                  <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
                    {data.products.map((p) => (
                      <li key={p.slug}>
                        <Link {...optProps(`/producto/${p.slug}`)}>
                          <div className="aspect-[4/5] overflow-hidden bg-cream"><img src={p.image} alt="" className="size-full object-contain t-ui transition-[scale] duration-700 hover:scale-[1.04]" loading="lazy" /></div>
                          <p className="mt-2 text-[14px] leading-snug">{p.name}</p>
                          <p className="text-[13px] text-muted">{p.color} · {formatPrice(p.price)}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="space-y-6 lg:col-span-4">
                {data.categories.length > 0 && (
                  <div>
                    <p className="eyebrow text-muted">Categorías</p>
                    <ul className="mt-3 space-y-1">
                      {data.categories.map((c) => <li key={c.href}><Link {...optProps(c.href)}><span className="link-underline py-1 text-[15px]">{c.label}</span></Link></li>)}
                    </ul>
                  </div>
                )}
                {data.colors.length > 0 && (
                  <div>
                    <p className="eyebrow text-muted">Colores</p>
                    <ul className="mt-3 space-y-1">
                      {data.colors.map((c) => (
                        <li key={c.href}><Link {...optProps(c.href)}><span className="flex items-center gap-2 py-1 text-[15px]"><span className="size-3.5 border border-line-strong" style={{ background: c.hex }} />{c.label}</span></Link></li>
                      ))}
                    </ul>
                  </div>
                )}
                <button type="button" onClick={() => submit(query)} className="btn btn-secondary btn-sm">Ver todos los resultados <IconArrowRight size={16} /></button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
