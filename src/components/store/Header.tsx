"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/client/store";
import { cx } from "@/lib/utils";
import { IconBag, IconChevronDown, IconHeart, IconMenu, IconSearch, IconUser } from "../ui/icons";
import { Drawer } from "../ui/Drawer";
import { SearchPanel } from "./SearchPanel";

export interface NavMega {
  key: string; label: string; href: string;
  columns: { title: string; links: { label: string; href: string }[] }[];
  image?: { src: string; alt: string; caption: string; href: string };
}
export interface NavItem { key: string; label: string; href: string; mega?: NavMega; wide?: boolean }

export function Header({ nav, customerName }: { nav: NavItem[]; customerName: string | null }) {
  const pathname = usePathname();
  const { count, openBag, hydrated, fav } = useStore();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const headerRef = useRef<HTMLElement>(null);

  // Cerrar paneles al navegar
  useEffect(() => {
    setOpenKey(null);
    setMobileOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  const openWithIntent = (key: string) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpenKey(key), openKey ? 0 : 110);
  };
  const closeWithIntent = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpenKey(null), 160);
  };
  const closeNow = useCallback(() => {
    window.clearTimeout(timer.current);
    setOpenKey(null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openKey) {
        const trigger = headerRef.current?.querySelector<HTMLElement>(`[data-nav="${openKey}"]`);
        closeNow();
        trigger?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openKey, closeNow]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <header ref={headerRef} className="sticky top-0 z-40 border-b border-line bg-ivory/95 backdrop-blur-[2px] supports-[backdrop-filter]:bg-ivory/90">
        <div className="container-x flex h-[var(--header-h)] items-center gap-3">
          {/* Móvil: menú */}
          <button type="button" className="-ml-2 grid size-11 place-items-center lg:hidden" aria-label="Abrir menú" aria-haspopup="dialog" onClick={() => setMobileOpen(true)}>
            <IconMenu size={22} />
          </button>

          <Link href="/" className="flex-1 text-center lg:flex-none lg:text-left" aria-label="Polo Ralph Lauren Uruguay — inicio">
            <span className="font-display text-[15px] tracking-[0.2em] text-navy-900 sm:text-[17px] lg:text-[18px] whitespace-nowrap">POLO RALPH LAUREN</span>
          </Link>

          {/* Escritorio: navegación principal */}
          <nav aria-label="Principal" className="hidden flex-1 justify-center lg:flex" onMouseLeave={closeWithIntent}>
            <ul className="flex items-stretch gap-1 xl:gap-3">
              {nav.map((item) => (
                <li key={item.key} className={cx("flex", item.wide && "hidden xl:flex")}
                  onMouseEnter={() => (item.mega ? openWithIntent(item.key) : closeWithIntent())}
                  onBlur={(e) => { if (item.mega && !e.currentTarget.contains(e.relatedTarget as Node)) closeWithIntent(); }}>
                  <Link
                    href={item.href}
                    data-nav={item.key}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    aria-expanded={item.mega ? openKey === item.key : undefined}
                    aria-controls={item.mega ? `mega-${item.key}` : undefined}
                    onFocus={() => item.mega && setOpenKey(item.key)}
                    onClick={closeNow}
                    className="flex h-[var(--header-h)] items-center px-2 text-[12px] font-semibold uppercase tracking-[0.13em] text-ink"
                  >
                    <span className={cx("link-underline py-1", (openKey === item.key || isActive(item.href)) && "!bg-[length:100%_1px]")}>{item.label}</span>
                  </Link>
                  {item.mega && (
                    <div
                      id={`mega-${item.key}`}
                      hidden={openKey !== item.key}
                      onMouseEnter={() => window.clearTimeout(timer.current)}
                      className="absolute inset-x-0 top-full border-b border-line bg-ivory anim-fade"
                    >
                      <div className="container-x grid grid-cols-12 gap-8 py-10">
                        {item.mega.columns.map((col) => (
                          <div key={col.title} className="col-span-3">
                            <p className="eyebrow text-muted">{col.title}</p>
                            <ul className="mt-4 space-y-2.5">
                              {col.links.map((l) => (
                                <li key={l.href}>
                                  <Link href={l.href} onClick={closeNow} className="link-underline text-[15px] text-ink">{l.label}</Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        {item.mega.image && (
                          <Link href={item.mega.image.href} onClick={closeNow} className="group col-span-4 col-start-9 block">
                            <div className="img-hover-zoom relative aspect-[4/3] overflow-hidden bg-cream">
                              <Image src={item.mega.image.src} alt={item.mega.image.alt} fill sizes="(min-width:1024px) 30vw, 0px" className="object-cover" />
                            </div>
                            <p className="mt-3 font-display text-xl text-ink">{item.mega.image.caption}</p>
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          {/* Utilidades */}
          <div className="-mr-2 flex items-center">
            <button type="button" className="grid size-11 place-items-center hover:text-navy-700 t-micro transition-colors" aria-label="Buscar" aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)}>
              <IconSearch />
            </button>
            <Link href={customerName ? "/cuenta" : "/cuenta/ingresar"} className="hidden size-11 place-items-center hover:text-navy-700 sm:grid" aria-label={customerName ? `Mi cuenta (${customerName})` : "Ingresar a mi cuenta"}>
              <IconUser />
            </Link>
            <Link href="/favoritos" className="relative hidden size-11 place-items-center hover:text-navy-700 sm:grid" aria-label={`Favoritos${hydrated && fav.length ? ` (${fav.length})` : ""}`}>
              <IconHeart filled={hydrated && fav.length > 0} />
            </Link>
            <button type="button" onClick={openBag} className="relative grid size-11 place-items-center hover:text-navy-700" aria-label={`Bolsa de compras${hydrated ? `, ${count} ${count === 1 ? "producto" : "productos"}` : ""}`} aria-haspopup="dialog">
              <IconBag />
              {hydrated && count > 0 && (
                <span className="absolute right-1 top-1.5 grid min-w-[17px] place-items-center rounded-full bg-navy-900 px-1 text-[10px] font-semibold leading-[17px] text-ivory tabular" aria-hidden>{count}</span>
              )}
            </button>
          </div>
        </div>
        {searchOpen && <SearchPanel onClose={() => setSearchOpen(false)} />}
      </header>

      {/* Velo bajo el mega menú */}
      {openKey && <div className="fixed inset-0 top-[var(--header-h)] z-30 hidden bg-ink/15 anim-fade lg:block" aria-hidden onClick={closeNow} />}

      {/* Menú móvil */}
      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} side="left" title="Menú" labelledBy="menu-movil-titulo">
        <nav aria-label="Principal (móvil)" className="px-5 pb-8 pt-2">
          <ul className="divide-y divide-line">
            {nav.map((item) => (
              <li key={item.key}>
                {item.mega ? (
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[13px] font-semibold uppercase tracking-[0.13em] [&::-webkit-details-marker]:hidden">
                      {item.label}
                      <IconChevronDown size={18} className="t-micro transition-transform group-open:rotate-180" />
                    </summary>
                    <ul className="space-y-1 pb-4">
                      <li><Link href={item.href} className="block py-2 text-[15px] font-medium">Ver todo {item.label}</Link></li>
                      {item.mega.columns.flatMap((c) => c.links).filter((l, i, arr) => arr.findIndex((x) => x.href === l.href) === i).map((l) => (
                        <li key={l.href}><Link href={l.href} className="block py-2 text-[15px] text-ink-soft">{l.label}</Link></li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  <Link href={item.href} className="block py-4 text-[13px] font-semibold uppercase tracking-[0.13em]">{item.label}</Link>
                )}
              </li>
            ))}
          </ul>
          <ul className="mt-6 space-y-1 border-t border-line pt-6 text-[15px]">
            <li><Link href={customerName ? "/cuenta" : "/cuenta/ingresar"} className="flex items-center gap-3 py-2"><IconUser size={18} />{customerName ? `Mi cuenta · ${customerName}` : "Ingresar o crear cuenta"}</Link></li>
            <li><Link href="/favoritos" className="flex items-center gap-3 py-2"><IconHeart size={18} />Favoritos</Link></li>
            <li><Link href="/pedidos/seguimiento" className="py-2 block pl-[30px]">Seguimiento de pedido</Link></li>
            <li><Link href="/atencion-al-cliente" className="py-2 block pl-[30px]">Atención al cliente</Link></li>
          </ul>
        </nav>
      </Drawer>
    </>
  );
}
