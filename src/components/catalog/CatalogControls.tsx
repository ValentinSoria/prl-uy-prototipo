"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from "react";
import type { Facet } from "@/lib/server/repositories/catalog";
import { FILTER_KEYS, SORTS, type FilterKey } from "@/lib/catalog-params";
import { cx, formatPrice } from "@/lib/utils";
import { IconChevronDown, IconClose, IconFilter } from "../ui/icons";
import { Drawer } from "../ui/Drawer";
import { track } from "@/lib/client/analytics";

const PendingCtx = createContext(false);

/** Estado de filtros en la URL: cada cambio es una URL compartible y navegable con "atrás". */
function useCatalogUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const push = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp.toString());
    mut(p);
    p.delete("pagina");
    const qs = p.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  const values = (k: FilterKey) => (sp.get(FILTER_KEYS[k]) ?? "").split(",").filter(Boolean);
  const toggle = (k: FilterKey, v: string) =>
    push((p) => {
      const cur = new Set(values(k));
      if (cur.has(v)) cur.delete(v);
      else cur.add(v);
      if (cur.size) p.set(FILTER_KEYS[k], [...cur].join(","));
      else p.delete(FILTER_KEYS[k]);
    });
  return { sp, pending, push, values, toggle, start, router, pathname };
}

export function CatalogShell({ facets, total, shown, priceRange, children, activeLabels }: {
  facets: Facet[]; total: number; shown: number; priceRange: [number, number]; children: ReactNode;
  activeLabels: { key: FilterKey | "price"; value: string; label: string }[];
}) {
  const u = useCatalogUrl();
  const [open, setOpen] = useState(false);
  const sort = u.sp.get("orden") ?? "relevancia";
  const page = Number(u.sp.get("pagina") ?? "1") || 1;

  const clearAll = () => u.push((p) => {
    Object.values(FILTER_KEYS).forEach((k) => p.delete(k));
    p.delete("precio-min");
    p.delete("precio-max");
  });
  const removeChip = (c: (typeof activeLabels)[number]) => {
    if (c.key === "price") u.push((p) => { p.delete("precio-min"); p.delete("precio-max"); });
    else u.toggle(c.key, c.value);
  };
  const loadMore = () => {
    const p = new URLSearchParams(u.sp.toString());
    p.set("pagina", String(page + 1));
    u.start(() => u.router.replace(`${u.pathname}?${p.toString()}`, { scroll: false }));
  };

  return (
    <PendingCtx.Provider value={u.pending}>
      {/* Barra de herramientas */}
      <div className="sticky top-[var(--header-h)] z-20 -mx-5 border-y border-line bg-ivory/95 px-5 backdrop-blur-[2px] sm:mx-0 sm:px-0 lg:static lg:border-t-0 lg:bg-transparent">
        <div className="flex h-14 items-center justify-between gap-4">
          <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] lg:hidden" aria-haspopup="dialog">
            <IconFilter size={18} /> Filtrar {activeLabels.length > 0 && <span className="text-muted">({activeLabels.length})</span>}
          </button>
          <p className="hidden text-[13px] text-muted lg:block" aria-live="polite">{total === 1 ? "1 producto" : `${total} productos`}</p>
          <label className="flex items-center gap-2 text-[13px]">
            <span className="text-muted max-sm:sr-only">Ordenar por</span>
            <span className="relative">
              <select value={sort} onChange={(e) => u.push((p) => (e.target.value === "relevancia" ? p.delete("orden") : p.set("orden", e.target.value)))}
                className="appearance-none bg-transparent py-2 pl-1 pr-7 text-[13px] font-medium focus:outline-none focus-visible:outline-2" aria-label="Ordenar productos">
                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <IconChevronDown size={16} className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2" />
            </span>
          </label>
        </div>
      </div>

      {activeLabels.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {activeLabels.map((c) => (
            <button key={`${c.key}-${c.value}`} type="button" onClick={() => removeChip(c)} className="inline-flex items-center gap-1.5 border border-line-strong bg-paper py-1.5 pl-3 pr-2 text-[13px] hover:border-ink t-micro transition-colors" aria-label={`Quitar filtro ${c.label}`}>
              {c.label} <IconClose size={14} />
            </button>
          ))}
          <button type="button" onClick={clearAll} className="ml-1 text-[13px] underline underline-offset-4">Limpiar todo</button>
        </div>
      )}

      <div className="mt-6 grid gap-10 lg:grid-cols-[240px_1fr] xl:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block" aria-label="Filtros">
          <FacetList facets={facets} priceRange={priceRange} />
        </aside>
        <div className={cx("min-w-0 t-panel transition-opacity", u.pending && "opacity-50")} aria-busy={u.pending}>
          <p className="mb-5 text-[13px] text-muted lg:hidden" aria-live="polite">{total === 1 ? "1 producto" : `${total} productos`}</p>
          {children}
          {total > 0 && (
            <div className="mt-14 flex flex-col items-center gap-4">
              <p className="text-[13px] text-muted">Viendo {shown} de {total}</p>
              <div className="h-px w-48 bg-line"><div className="h-px bg-ink t-panel transition-[width]" style={{ width: `${(shown / total) * 100}%` }} /></div>
              {shown < total && <button type="button" onClick={loadMore} className="btn btn-secondary" disabled={u.pending}>{u.pending ? "Cargando…" : "Ver más productos"}</button>}
            </div>
          )}
        </div>
      </div>

      <Drawer open={open} onClose={() => setOpen(false)} side="left" title="Filtrar" labelledBy="filtros-titulo"
        footer={<div className="flex gap-3"><button type="button" onClick={clearAll} className="btn btn-secondary flex-1" disabled={!activeLabels.length}>Limpiar</button><button type="button" onClick={() => setOpen(false)} className="btn btn-primary flex-1">Ver {total} {total === 1 ? "producto" : "productos"}</button></div>}>
        <div className="px-5 pb-6">
          <PendingCtx.Provider value={u.pending}><FacetList facets={facets} priceRange={priceRange} /></PendingCtx.Provider>
        </div>
      </Drawer>
    </PendingCtx.Provider>
  );
}

function FacetList({ facets, priceRange }: { facets: Facet[]; priceRange: [number, number] }) {
  const u = useCatalogUrl();
  const pending = useContext(PendingCtx);
  return (
    <div className="divide-y divide-line border-b border-line">
      {facets.map((f) => {
        const key = f.key as FilterKey;
        const selected = u.values(key);
        return (
          <details key={f.key} className="group py-1" open={selected.length > 0 || ["category", "size", "color"].includes(f.key)}>
            <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[12px] font-semibold uppercase tracking-[0.12em] [&::-webkit-details-marker]:hidden">
              <span>{f.label}{selected.length > 0 && <span className="ml-1 text-muted">({selected.length})</span>}</span>
              <IconChevronDown size={16} className="t-micro transition-transform group-open:rotate-180" />
            </summary>
            <fieldset className="pb-4" disabled={pending}>
              <legend className="sr-only">{f.label}</legend>
              {f.key === "size" ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {f.options.map((o) => {
                    const on = selected.includes(o.value);
                    return (
                      <label key={o.value} className={cx("grid h-10 cursor-pointer place-items-center border text-[13px] t-micro transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2", on ? "border-ink bg-ink text-ivory" : "border-line-strong hover:border-ink")}>
                        <input type="checkbox" className="sr-only" checked={on} onChange={() => u.toggle(key, o.value)} />
                        <span>{o.label}<span className="sr-only"> ({o.count} productos)</span></span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <ul className="space-y-1">
                  {f.options.map((o) => {
                    const on = selected.includes(o.value);
                    return (
                      <li key={o.value}>
                        <label className="flex cursor-pointer items-center gap-3 py-1.5 text-[14px]">
                          <input type="checkbox" className="check !mt-0" checked={on} onChange={() => { u.toggle(key, o.value); if (!on && key === "color") track("view_item_list", { filter: `${key}:${o.value}` }); }} />
                          {o.hex && <span className="size-4 rounded-full border border-black/15" style={{ background: o.hex }} aria-hidden />}
                          <span className="flex-1">{o.label}</span>
                          <span className="text-[12px] text-muted tabular">{o.count}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </fieldset>
          </details>
        );
      })}
      <PriceFilter range={priceRange} />
    </div>
  );
}

function PriceFilter({ range }: { range: [number, number] }) {
  const u = useCatalogUrl();
  const [min, setMin] = useState(u.sp.get("precio-min") ?? "");
  const [max, setMax] = useState(u.sp.get("precio-max") ?? "");
  useEffect(() => { setMin(u.sp.get("precio-min") ?? ""); setMax(u.sp.get("precio-max") ?? ""); }, [u.sp]);
  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    u.push((p) => {
      const a = Number(min), b = Number(max);
      if (a > 0) p.set("precio-min", String(Math.floor(a))); else p.delete("precio-min");
      if (b > 0) p.set("precio-max", String(Math.floor(b))); else p.delete("precio-max");
    });
  };
  return (
    <details className="group py-1" open={!!(u.sp.get("precio-min") || u.sp.get("precio-max"))}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-[12px] font-semibold uppercase tracking-[0.12em] [&::-webkit-details-marker]:hidden">
        Precio <IconChevronDown size={16} className="t-micro transition-transform group-open:rotate-180" />
      </summary>
      <form onSubmit={apply} className="pb-4">
        <p className="mb-3 text-[12.5px] text-muted">Entre {formatPrice(range[0])} y {formatPrice(range[1])}</p>
        <div className="flex items-end gap-2">
          <label className="flex-1"><span className="field-label !text-[10.5px]">Desde</span><input inputMode="numeric" pattern="[0-9]*" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} className="field-input !min-h-10 !text-[14px]" placeholder={String(range[0])} /></label>
          <label className="flex-1"><span className="field-label !text-[10.5px]">Hasta</span><input inputMode="numeric" pattern="[0-9]*" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} className="field-input !min-h-10 !text-[14px]" placeholder={String(range[1])} /></label>
        </div>
        <button type="submit" className="btn btn-secondary btn-sm mt-3 w-full">Aplicar precio</button>
      </form>
    </details>
  );
}

export function CategoryChips({ items }: { items: { label: string; href: string; active: boolean }[] }) {
  if (items.length < 2) return null;
  return (
    <nav aria-label="Categorías" className="no-scrollbar -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.active ? "page" : undefined}
          className={cx("shrink-0 border px-4 py-2 text-[13px] t-micro transition-colors", i.active ? "border-ink bg-ink text-ivory" : "border-line-strong hover:border-ink")}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
