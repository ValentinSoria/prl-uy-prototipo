"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, useTransition, type FormEvent, type ReactNode } from "react";
import type { Facet } from "@/lib/server/repositories/catalog";
import { FILTER_KEYS, SORTS, type FilterKey } from "@/lib/catalog-params";
import { cx, formatPrice } from "@/lib/utils";
import { IconChevronDown, IconClose, IconFilter } from "../ui/icons";
import { Drawer } from "../ui/Drawer";
import { track } from "@/lib/client/analytics";
import { CatalogUiCtx, type Density } from "./CatalogGrid";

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

const DESKTOP = "(min-width: 1024px)";
function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(DESKTOP); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}

const DENSITY_KEY = "prl.densidad";

export function CatalogShell({ facets, total, shown, priceRange, children, activeLabels }: {
  facets: Facet[]; total: number; shown: number; priceRange: [number, number]; children: ReactNode;
  activeLabels: { key: FilterKey | "price"; value: string; label: string }[];
}) {
  const u = useCatalogUrl();
  const [more, startMore] = useTransition();
  const [open, setOpen] = useState(false);
  const [density, setDensity] = useState<Density>("compact");
  const desktop = useIsDesktop();
  const sort = u.sp.get("orden") ?? "relevancia";
  const page = Number(u.sp.get("pagina") ?? "1") || 1;

  useEffect(() => {
    const saved = window.localStorage.getItem(DENSITY_KEY);
    if (saved === "large" || saved === "compact") setDensity(saved);
  }, []);
  const changeDensity = (d: Density) => { setDensity(d); try { window.localStorage.setItem(DENSITY_KEY, d); } catch { /* modo privado */ } };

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
    startMore(() => u.router.replace(`${u.pathname}?${p.toString()}`, { scroll: false }));
  };
  const busy = u.pending || more;
  const count = total === 1 ? "1 producto" : `${total} productos`;

  return (
    <PendingCtx.Provider value={busy}>
      <CatalogUiCtx.Provider value={{ pending: u.pending, loadingMore: more, density }}>
        {/* Barra de herramientas fija bajo el header */}
        <div className="top-under-header sticky z-20 -mx-[var(--container-pad)] border-y border-line bg-ivory px-[var(--container-pad)]">
          <div className="flex h-14 items-center gap-4 sm:gap-6">
            <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
              className="group flex items-center gap-2.5 text-[11.5px] font-semibold uppercase tracking-[0.15em]">
              <IconFilter size={18} className="t-ui transition-transform group-hover:rotate-180" />
              Filtrar
              {activeLabels.length > 0 && <span key={activeLabels.length} className="anim-pop grid min-w-5 place-items-center rounded-full bg-navy-900 px-1.5 text-[10.5px] leading-5 text-ivory tabular">{activeLabels.length}</span>}
            </button>
            <p className="hidden text-[13px] text-muted sm:block" aria-live="polite">{count}</p>
            <div className="ml-auto flex items-center gap-4 sm:gap-6">
              <div role="radiogroup" aria-label="Tamaño de las imágenes" className="flex items-center gap-1">
                {(["compact", "large"] as const).map((d) => (
                  <button key={d} type="button" role="radio" aria-checked={density === d} onClick={() => changeDensity(d)}
                    aria-label={d === "compact" ? "Ver más productos por fila" : "Ver imágenes más grandes"}
                    className={cx("grid size-9 place-items-center t-ui transition-opacity", density === d ? "opacity-100" : "opacity-35 hover:opacity-70")}>
                    <DensityIcon kind={d} />
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-[13px]">
                <span className="text-muted max-md:sr-only">Ordenar</span>
                <span className="relative">
                  <select value={sort} onChange={(e) => u.push((p) => (e.target.value === "relevancia" ? p.delete("orden") : p.set("orden", e.target.value)))}
                    className="appearance-none bg-transparent py-2 pl-1 pr-6 text-[13px] font-medium focus:outline-none focus-visible:outline-2" aria-label="Ordenar productos">
                    {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                  <IconChevronDown size={15} className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2" />
                </span>
              </label>
            </div>
          </div>
          {busy && <div className="absolute inset-x-0 -bottom-px" aria-hidden><div className="progress-line" /></div>}
        </div>

        {activeLabels.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {activeLabels.map((c) => (
              <button key={`${c.key}-${c.value}`} type="button" onClick={() => removeChip(c)} aria-label={`Quitar filtro ${c.label}`}
                className="anim-pop group inline-flex items-center gap-2 rounded-full border border-line-strong py-1.5 pl-3.5 pr-2 text-[13px] t-ui transition-colors hover:border-ink hover:bg-ink hover:text-ivory">
                {c.label} <IconClose size={13} className="t-ui transition-transform group-hover:rotate-90" />
              </button>
            ))}
            <button type="button" onClick={clearAll} className="link-underline ml-2 text-[13px]">Limpiar todo</button>
          </div>
        )}

        <div className={cx("mt-8 min-w-0 transition-opacity duration-300", u.pending && "opacity-60")} aria-busy={busy}>
          <p className="mb-5 text-[13px] text-muted sm:hidden" aria-live="polite">{count}</p>
          {children}
          {total > 0 && (
            <div className="mt-16 flex flex-col items-center gap-4">
              <p className="text-[13px] text-muted">Viendo {shown} de {total}</p>
              <div className="h-px w-56 bg-line"><div className="h-px bg-ink transition-[width] duration-700 ease-[var(--ease-out-expo)]" style={{ width: `${(shown / total) * 100}%` }} /></div>
              {shown < total && <button type="button" onClick={loadMore} className="btn btn-secondary mt-2" disabled={busy}>{more ? "Cargando…" : "Ver más productos"}</button>}
            </div>
          )}
        </div>

        <Drawer open={open} onClose={() => setOpen(false)} side={desktop ? "left" : "bottom"} title={<>Filtrar <span className="ml-2 font-normal normal-case tracking-normal text-muted">{count}</span></>} labelledBy="filtros-titulo"
          footer={<div className="flex gap-3"><button type="button" onClick={clearAll} className="btn btn-secondary flex-1" disabled={!activeLabels.length || busy}>Limpiar</button><button type="button" onClick={() => setOpen(false)} className="btn btn-primary flex-1">{busy ? "Actualizando…" : `Ver ${count}`}</button></div>}>
          <div className="px-5 pb-6 sm:px-7">
            <FacetList facets={facets} priceRange={priceRange} />
          </div>
        </Drawer>
      </CatalogUiCtx.Provider>
    </PendingCtx.Provider>
  );
}

function DensityIcon({ kind }: { kind: Density }) {
  const cells = kind === "compact" ? [0, 1, 2, 3] : [0, 1];
  return (
    <span aria-hidden className={cx("grid gap-[3px]", kind === "compact" ? "grid-cols-2" : "grid-cols-1")}>
      {cells.map((c) => <span key={c} className={cx("block border border-current", kind === "compact" ? "size-[7px]" : "h-[7px] w-[17px]")} />)}
    </span>
  );
}

function FacetList({ facets, priceRange }: { facets: Facet[]; priceRange: [number, number] }) {
  const u = useCatalogUrl();
  const pending = useContext(PendingCtx);
  return (
    <div className="divide-y divide-line">
      {facets.map((f) => {
        const key = f.key as FilterKey;
        const selected = u.values(key);
        return (
          <details key={f.key} className="facet group" open={selected.length > 0 || ["category", "size", "color"].includes(f.key)}>
            <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[11.5px] font-semibold uppercase tracking-[0.15em] [&::-webkit-details-marker]:hidden">
              <span>{f.label}{selected.length > 0 && <span className="ml-1.5 text-muted">({selected.length})</span>}</span>
              <IconChevronDown size={16} className="t-ui transition-transform duration-500 group-open:rotate-180" />
            </summary>
            <fieldset className="pb-5" disabled={pending}>
              <legend className="sr-only">{f.label}</legend>
              {f.key === "size" ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {f.options.map((o) => {
                    const on = selected.includes(o.value);
                    return (
                      <label key={o.value} className={cx("size-chip !h-11", on && "is-on")}>
                        <input type="checkbox" className="sr-only" checked={on} onChange={() => u.toggle(key, o.value)} />
                        <span>{o.label}<span className="sr-only"> ({o.count} productos)</span></span>
                      </label>
                    );
                  })}
                </div>
              ) : f.key === "color" ? (
                <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {f.options.map((o) => {
                    const on = selected.includes(o.value);
                    return (
                      <li key={o.value}>
                        <label className="group/c flex cursor-pointer items-center gap-2.5 py-1.5 text-[14px] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
                          <input type="checkbox" className="sr-only" checked={on} onChange={() => { u.toggle(key, o.value); if (!on) track("view_item_list", { filter: `${key}:${o.value}` }); }} />
                          <span className={cx("swatch !size-8", on && "is-on")} aria-hidden><span className="!size-6" style={{ background: o.hex ?? "#ccc" }} /></span>
                          <span className="flex-1">{o.label}</span>
                          <span className="text-[12px] text-muted tabular">{o.count}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="space-y-0.5">
                  {f.options.map((o) => {
                    const on = selected.includes(o.value);
                    return (
                      <li key={o.value}>
                        <label className="flex cursor-pointer items-center gap-3 py-1.5 text-[14.5px]">
                          <input type="checkbox" className="check !mt-0" checked={on} onChange={() => u.toggle(key, o.value)} />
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
  const [error, setError] = useState("");
  useEffect(() => { setMin(u.sp.get("precio-min") ?? ""); setMax(u.sp.get("precio-max") ?? ""); }, [u.sp]);
  const apply = (e: FormEvent) => {
    e.preventDefault();
    const a = Number(min), b = Number(max);
    if (a > 0 && b > 0 && a > b) { setError("El mínimo no puede ser mayor que el máximo."); return; }
    setError("");
    u.push((p) => {
      if (a > 0) p.set("precio-min", String(Math.floor(a))); else p.delete("precio-min");
      if (b > 0) p.set("precio-max", String(Math.floor(b))); else p.delete("precio-max");
    });
  };
  return (
    <details className="facet group" open={!!(u.sp.get("precio-min") || u.sp.get("precio-max"))}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[11.5px] font-semibold uppercase tracking-[0.15em] [&::-webkit-details-marker]:hidden">
        Precio <IconChevronDown size={16} className="t-ui transition-transform duration-500 group-open:rotate-180" />
      </summary>
      <form onSubmit={apply} className="pb-5" noValidate>
        <p className="mb-3 text-[12.5px] text-muted">Entre {formatPrice(range[0])} y {formatPrice(range[1])}</p>
        <div className="flex items-end gap-2">
          <label className="flex-1"><span className="field-label !text-[10.5px]">Desde</span><input inputMode="numeric" pattern="[0-9]*" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} className="field-input !min-h-11 !text-[14px]" placeholder={String(range[0])} aria-invalid={!!error} /></label>
          <label className="flex-1"><span className="field-label !text-[10.5px]">Hasta</span><input inputMode="numeric" pattern="[0-9]*" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} className="field-input !min-h-11 !text-[14px]" placeholder={String(range[1])} aria-invalid={!!error} /></label>
        </div>
        {error && <p className="field-error mt-2" role="alert">{error}</p>}
        <button type="submit" className="btn btn-secondary btn-sm mt-3 w-full">Aplicar precio</button>
      </form>
    </details>
  );
}

/** Subcategorías como índice editorial con subrayado activo. */
export function CategoryChips({ items }: { items: { label: string; href: string; active: boolean }[] }) {
  if (items.length < 2) return null;
  return (
    <nav aria-label="Categorías" className="no-scrollbar -mx-[var(--container-pad)] mt-10 flex gap-7 overflow-x-auto px-[var(--container-pad)] sm:gap-9">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.active ? "page" : undefined}
          className={cx("relative shrink-0 whitespace-nowrap pb-2.5 font-display text-[1.25rem] leading-none t-ui transition-opacity sm:text-[1.4rem]",
            i.active ? "opacity-100" : "opacity-45 hover:opacity-100")}>
          {i.label}
          <span aria-hidden className={cx("absolute inset-x-0 bottom-0 h-px origin-left bg-current transition-transform duration-500 ease-[var(--ease-out-expo)]", i.active ? "scale-x-100" : "scale-x-0")} />
        </Link>
      ))}
    </nav>
  );
}
