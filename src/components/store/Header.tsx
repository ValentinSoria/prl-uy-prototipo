"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useStore } from "@/lib/client/store";
import { cx } from "@/lib/utils";
import { IconBag, IconChevronLeft, IconChevronRight, IconHeart, IconHome, IconMenu, IconSearch, IconUser } from "../ui/icons";
import { Drawer } from "../ui/Drawer";
import { SearchPanel } from "./SearchPanel";

export interface NavMega {
  key: string; label: string; href: string;
  columns: { title: string; links: { label: string; href: string }[] }[];
  images?: { src: string; alt: string; caption: string; href: string }[];
}
export interface NavItem { key: string; label: string; href: string; mega?: NavMega; wide?: boolean }

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Header inteligente:
 * · Transparente sobre el hero (páginas con [data-header-overlay]); se vuelve sólido al bajar, al pasar el cursor o al abrir un panel.
 * · Se oculta al hacer scroll hacia abajo y reaparece al subir (nunca con un panel abierto ni con el foco adentro).
 * · Mega menú editorial con fotografías; indicador que se desliza entre las secciones.
 * · Móvil: barra superior mínima + barra inferior al alcance del pulgar + menú a pantalla completa por niveles.
 */
export function Header({ nav, customerName }: { nav: NavItem[]; customerName: string | null }) {
  const pathname = usePathname();
  const { count, openBag, hydrated, fav } = useStore();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [bump, setBump] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLUListElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number; on: boolean }>({ left: 0, width: 0, on: false });

  const panelOpen = !!openKey || searchOpen || mobileOpen;
  const solid = !overlay || hovered || panelOpen;

  // Cerrar paneles al navegar
  useEffect(() => {
    setOpenKey(null);
    setMobileOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  // Estado según el scroll: transparencia sobre el hero y ocultamiento inteligente
  useIsoLayoutEffect(() => {
    let lastY = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const hero = document.querySelector<HTMLElement>("[data-header-overlay]");
      const hh = headerRef.current?.offsetHeight ?? 60;
      setOverlay(!!hero && hero.getBoundingClientRect().bottom > hh + 1);
      const dy = y - lastY;
      if (y < 240) setHidden(false);
      else if (dy > 8) setHidden(true);
      else if (dy < -8) setHidden(false);
      lastY = y;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    // La página nueva puede terminar de montarse después del cambio de ruta
    const t1 = window.setTimeout(update, 60);
    const t2 = window.setTimeout(update, 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [pathname]);

  // Altura de las barras superiores (aviso de prototipo + anuncios) para el hero a pantalla completa
  useEffect(() => {
    const bars = document.querySelector<HTMLElement>("[data-top-bars]");
    if (!bars) return;
    const set = () => document.documentElement.style.setProperty("--top-bars", `${bars.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(bars);
    return () => ro.disconnect();
  }, []);

  const isHidden = hidden && !panelOpen;
  useEffect(() => { document.documentElement.dataset.header = isHidden ? "hidden" : "shown"; }, [isHidden]);

  // Eventos globales: mostrar el header (vuelo a la bolsa) y latido del contador
  useEffect(() => {
    const show = () => setHidden(false);
    const onBump = () => setBump((b) => b + 1);
    window.addEventListener("prl:header-show", show);
    window.addEventListener("prl:bag-bump", onBump);
    return () => { window.removeEventListener("prl:header-show", show); window.removeEventListener("prl:bag-bump", onBump); };
  }, []);

  const openWithIntent = (key: string) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpenKey(key), openKey ? 0 : 120);
  };
  const closeWithIntent = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpenKey(null), 180);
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

  // Indicador de navegación: se desliza hacia el ítem señalado
  const moveIndicator = (el: HTMLElement | null) => {
    const root = headerRef.current;
    if (!root || !el) return setIndicator((i) => ({ ...i, on: false }));
    const a = el.getBoundingClientRect(), b = root.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0;
    setIndicator({ left: a.left - b.left + pad, width: a.width - pad * 2, on: true });
  };
  const resetIndicator = useCallback(() => {
    const active = navRef.current?.querySelector<HTMLElement>("[aria-current='page']");
    if (active) moveIndicator(active); else setIndicator((i) => ({ ...i, on: false }));
  }, []);
  useEffect(() => { resetIndicator(); }, [pathname, resetIndicator]);

  const left = nav.filter((n) => n.key !== "tienda");
  const store = nav.find((n) => n.key === "tienda");
  const accountHref = customerName ? "/cuenta" : "/cuenta/ingresar";
  const accountLabel = customerName ? `Mi cuenta (${customerName})` : "Ingresar a mi cuenta";
  const bagLabel = `Bolsa de compras${hydrated ? `, ${count} ${count === 1 ? "producto" : "productos"}` : ""}`;

  return (
    <>
      <header ref={headerRef} data-solid={solid ? "" : undefined}
        onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setHidden(false)}
        className={cx("site-header sticky top-0 z-40 border-b transition-[translate,background-color,color,border-color] duration-500 ease-[var(--ease-out-expo)]",
          solid ? "border-line bg-ivory text-ink" : "border-transparent bg-transparent text-ivory on-dark",
          isHidden && "-translate-y-full")}>
        <div className="container-x grid h-[var(--header-h)] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center">
          {/* Izquierda: menú (móvil) o navegación (escritorio) */}
          <div className="flex items-center">
            <button type="button" className="-ml-2 grid size-11 place-items-center lg:hidden" aria-label="Abrir menú" aria-haspopup="dialog" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
              <IconMenu size={22} />
            </button>
            <nav aria-label="Principal" className="hidden lg:block" onMouseLeave={() => { closeWithIntent(); resetIndicator(); }}>
              <ul ref={navRef} className="-ml-2.5 flex items-stretch">
                {left.map((item, i) => (
                  <li key={item.key} className={cx("flex", i >= 4 && "hidden", i === 4 && "2xl:flex", i === 5 && "min-[1760px]:flex")}
                    onMouseEnter={(e) => { moveIndicator(e.currentTarget.firstElementChild as HTMLElement); if (item.mega) openWithIntent(item.key); else closeWithIntent(); }}
                    onBlur={(e) => { if (item.mega && !e.currentTarget.contains(e.relatedTarget as Node)) closeWithIntent(); }}>
                    <Link href={item.href} data-nav={item.key}
                      aria-current={isActive(item.href) ? "page" : undefined}
                      aria-expanded={item.mega ? openKey === item.key : undefined}
                      aria-controls={item.mega ? `mega-${item.key}` : undefined}
                      onFocus={(e) => { moveIndicator(e.currentTarget); if (item.mega) setOpenKey(item.key); }}
                      onClick={closeNow}
                      className="flex h-[var(--header-h)] items-center whitespace-nowrap px-2 text-[11px] font-semibold uppercase tracking-[0.13em] xl:px-2.5 xl:text-[11.5px] xl:tracking-[0.15em]">
                      {item.label}
                    </Link>
                    {item.mega && <MegaPanel item={item} open={openKey === item.key} onPanelEnter={() => window.clearTimeout(timer.current)} onNavigate={closeNow} />}
                  </li>
                ))}
                <span aria-hidden className={cx("pointer-events-none absolute top-[calc(var(--header-h)/2+11px)] h-px bg-current transition-[left,width,opacity] duration-500 ease-[var(--ease-out-expo)]", indicator.on ? "opacity-100" : "opacity-0")}
                  style={{ left: indicator.left, width: indicator.width }} />
              </ul>
            </nav>
          </div>

          {/* Centro: logotipo */}
          <Link href="/" className="justify-self-center" aria-label="Polo Ralph Lauren Uruguay — inicio">
            <span className="whitespace-nowrap font-display text-[14.5px] tracking-[0.22em] xs:text-[16px] lg:text-[16.5px] xl:text-[19px]">POLO RALPH LAUREN</span>
          </Link>

          {/* Derecha: utilidades */}
          <div className="-mr-2 flex items-center justify-end">
            {store && (
              <Link href={store.href} aria-current={isActive(store.href) ? "page" : undefined}
                className="mr-3 hidden whitespace-nowrap text-[11.5px] font-semibold uppercase tracking-[0.15em] xl:inline-flex">
                <span className="link-underline py-1">{store.label}</span>
              </Link>
            )}
            <button type="button" className="hidden size-11 place-items-center t-ui transition-opacity hover:opacity-70 sm:grid" aria-label="Buscar" aria-expanded={searchOpen} onClick={() => { closeNow(); setSearchOpen((v) => !v); }}>
              <IconSearch />
            </button>
            <Link href={accountHref} className="hidden size-11 place-items-center t-ui transition-opacity hover:opacity-70 lg:grid" aria-label={accountLabel}>
              <IconUser />
            </Link>
            <Link href="/favoritos" className="relative hidden size-11 place-items-center t-ui transition-opacity hover:opacity-70 lg:grid" aria-label={`Favoritos${hydrated && fav.length ? ` (${fav.length})` : ""}`}>
              <IconHeart filled={hydrated && fav.length > 0} />
            </Link>
            <button type="button" onClick={openBag} data-bag-target className="relative grid size-11 place-items-center t-ui transition-opacity hover:opacity-70" aria-label={bagLabel} aria-haspopup="dialog">
              <IconBag />
              {hydrated && count > 0 && <CountBadge key={bump} n={count} solid={solid} />}
            </button>
          </div>
        </div>
        {searchOpen && <SearchPanel onClose={() => setSearchOpen(false)} />}
      </header>

      {/* Velo bajo el mega menú o la búsqueda */}
      {(openKey || searchOpen) && <div className="fixed inset-0 z-30 hidden bg-navy-950/30 anim-fade lg:block" aria-hidden onClick={() => { closeNow(); setSearchOpen(false); }} />}

      <MobileMenu nav={nav} open={mobileOpen} onClose={() => setMobileOpen(false)} accountHref={accountHref} customerName={customerName} isActive={isActive} />
      <MobileTabBar pathname={pathname} onMenu={() => setMobileOpen(true)} onSearch={() => setSearchOpen(true)} bagLabel={bagLabel} bump={bump} />
    </>
  );
}

function CountBadge({ n, solid }: { n: number; solid: boolean }) {
  return (
    <span aria-hidden className={cx("anim-bump absolute right-0.5 top-1 grid min-w-[17px] place-items-center rounded-full px-1 text-[10px] font-semibold leading-[17px] tabular",
      solid ? "bg-navy-900 text-ivory" : "bg-ivory text-navy-950")}>{n}</span>
  );
}

/** Mega menú editorial: categorías en serif grande, destacados y dos fotografías. */
function MegaPanel({ item, open, onPanelEnter, onNavigate }: { item: NavItem; open: boolean; onPanelEnter: () => void; onNavigate: () => void }) {
  const mega = item.mega!;
  const [cats, highlights] = mega.columns;
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div id={`mega-${item.key}`} hidden={!open} onMouseEnter={onPanelEnter}
      className="absolute inset-x-0 top-full border-b border-line bg-ivory text-ink [animation:mega-in_620ms_var(--ease-out-expo)_both]">
      <div className="container-x grid grid-cols-12 gap-10 pb-12 pt-10">
        <div className="col-span-4 anim-rise [animation-delay:90ms]">
          <p className="index-label text-muted" data-index="01"><span>{cats?.title ?? "Categorías"}</span></p>
          <ul className="mt-6" onMouseLeave={() => setHover(null)}>
            {cats?.links.map((l, i) => (
              <li key={l.href}>
                <Link href={l.href} onClick={onNavigate} onMouseEnter={() => setHover(i)}
                  className={cx("group/ml flex items-center gap-3 py-[3px] font-display text-[clamp(1.35rem,0.9rem+0.8vw,1.75rem)] leading-[1.25] t-ui transition-opacity",
                    hover !== null && hover !== i && "opacity-35")}>
                  <span className="t-ui transition-transform duration-500 group-hover/ml:translate-x-2">{l.label}</span>
                  <span className="h-px w-0 bg-current t-ui transition-[width] duration-500 group-hover/ml:w-8" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {highlights && (
          <div className="col-span-2 anim-rise [animation-delay:160ms]">
            <p className="index-label text-muted" data-index="02"><span>{highlights.title}</span></p>
            <ul className="mt-6 space-y-3">
              {highlights.links.map((l) => (
                <li key={l.href}><Link href={l.href} onClick={onNavigate} className="link-underline text-[14.5px]">{l.label}</Link></li>
              ))}
            </ul>
          </div>
        )}
        <div className="col-span-6 grid grid-cols-2 gap-5">
          {mega.images?.map((img, i) => (
            <Link key={img.href + i} href={img.href} onClick={onNavigate} className="group block anim-rise" style={{ animationDelay: `${220 + i * 90}ms` } as CSSProperties}>
              <div className="relative aspect-[4/5] overflow-hidden bg-cream">
                <div className="img-zoom absolute inset-0">
                  <Image src={img.src} alt={img.alt} fill sizes="(min-width:1024px) 24vw, 0px" className="object-cover" />
                </div>
              </div>
              <p className="mt-3 flex items-center justify-between gap-3 font-display text-[1.3rem] leading-tight">
                {img.caption}<span className="link-arrow !p-0" aria-hidden><span className="la-line" /></span>
              </p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Menú móvil a pantalla completa con navegación por niveles. */
function MobileMenu({ nav, open, onClose, accountHref, customerName, isActive }: {
  nav: NavItem[]; open: boolean; onClose: () => void; accountHref: string; customerName: string | null; isActive: (h: string) => boolean;
}) {
  const [level, setLevel] = useState<string | null>(null);
  useEffect(() => { if (!open) { const t = window.setTimeout(() => setLevel(null), 320); return () => window.clearTimeout(t); } return undefined; }, [open]);
  const sub = nav.find((n) => n.key === level)?.mega;
  const subLinks = sub ? sub.columns.flatMap((c) => c.links).filter((l, i, arr) => arr.findIndex((x) => x.href === l.href) === i) : [];

  return (
    <Drawer open={open} onClose={onClose} side="left" title="Menú" labelledBy="menu-movil-titulo" className="!max-w-none sm:!max-w-[480px]">
      <div className="relative overflow-hidden">
        <div className={cx("flex w-[200%] transition-transform duration-[560ms] ease-[var(--ease-out-expo)] motion-reduce:transition-none", level && "-translate-x-1/2")}>
          {/* Nivel 1 */}
          <nav aria-label="Principal (móvil)" className="w-1/2 px-5 pb-8 pt-4" inert={!!level}>
            <ul>
              {nav.map((item, i) => (
                <li key={item.key} className="border-b border-line anim-rise" style={{ animationDelay: `${80 + i * 45}ms` }}>
                  {item.mega ? (
                    <button type="button" onClick={() => setLevel(item.key)} className="flex w-full items-center justify-between py-3.5 text-left" aria-label={`${item.label}: ver categorías`}>
                      <span className="flex items-baseline gap-3"><span className="font-display text-[12px] text-muted tabular">{String(i + 1).padStart(2, "0")}</span><span className="font-display text-[1.9rem] leading-none">{item.label}</span></span>
                      <IconChevronRight size={20} className="text-muted" />
                    </button>
                  ) : (
                    <Link href={item.href} aria-current={isActive(item.href) ? "page" : undefined} className="flex items-baseline gap-3 py-3.5">
                      <span className="font-display text-[12px] text-muted tabular">{String(i + 1).padStart(2, "0")}</span><span className="font-display text-[1.9rem] leading-none">{item.label}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <ul className="mt-8 grid grid-cols-2 gap-2 text-[14px]">
              <li><Link href={accountHref} className="flex h-full items-center gap-2.5 border border-line px-3.5 py-3"><IconUser size={18} />{customerName ? "Mi cuenta" : "Ingresar"}</Link></li>
              <li><Link href="/favoritos" className="flex h-full items-center gap-2.5 border border-line px-3.5 py-3"><IconHeart size={18} />Favoritos</Link></li>
              <li><Link href="/pedidos/seguimiento" className="flex h-full items-center border border-line px-3.5 py-3">Seguir mi pedido</Link></li>
              <li><Link href="/atencion-al-cliente" className="flex h-full items-center border border-line px-3.5 py-3">Atención al cliente</Link></li>
            </ul>
          </nav>

          {/* Nivel 2 */}
          <div className="w-1/2 px-5 pb-8 pt-2" inert={!level} aria-hidden={!level}>
            {sub && (
              <>
                <button type="button" onClick={() => setLevel(null)} className="-ml-1 flex items-center gap-1.5 py-3 text-[12px] font-semibold uppercase tracking-[0.15em]">
                  <IconChevronLeft size={18} />Volver
                </button>
                {sub.images?.[0] && (
                  <Link href={sub.images[0].href} className="relative mt-2 block aspect-[16/10] overflow-hidden bg-cream">
                    <Image src={sub.images[0].src} alt={sub.images[0].alt} fill sizes="100vw" className="object-cover" />
                    <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(to_top,rgb(7_18_38/0.7),transparent)] p-4 pt-12 font-display text-[1.4rem] text-ivory">{sub.images[0].caption}</span>
                  </Link>
                )}
                <p className="mt-6 font-display text-[2.2rem] leading-none">{sub.label}</p>
                <ul className="mt-4">
                  {subLinks.map((l) => (
                    <li key={l.href} className="border-b border-line">
                      <Link href={l.href} className="flex items-center justify-between py-3.5 text-[16px]">{l.label}<IconChevronRight size={16} className="text-muted" /></Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </Drawer>
  );
}

/** Barra inferior en móvil: navegación al alcance del pulgar. No aparece en la ficha, que tiene su propia barra de compra. */
function MobileTabBar({ pathname, onMenu, onSearch, bagLabel, bump }: { pathname: string; onMenu: () => void; onSearch: () => void; bagLabel: string; bump: number }) {
  const { count, openBag, hydrated, fav, bagOpen } = useStore();
  const hide = pathname.startsWith("/producto/");
  useEffect(() => {
    const html = document.documentElement;
    if (hide) delete html.dataset.tabbar; else html.dataset.tabbar = "";
    return () => { delete html.dataset.tabbar; };
  }, [hide]);
  if (hide) return null;
  const item = "relative flex flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-medium tracking-[0.04em]";
  const dot = (on: boolean) => <span aria-hidden className={cx("absolute top-1.5 h-[3px] w-[3px] rounded-full bg-current t-ui transition-opacity", on ? "opacity-100" : "opacity-0")} />;
  return (
    <nav aria-label="Accesos rápidos" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="flex h-[58px]">
        <li className="flex flex-1"><Link href="/" className={item} aria-current={pathname === "/" ? "page" : undefined}>{dot(pathname === "/")}<IconHome size={21} />Inicio</Link></li>
        <li className="flex flex-1"><button type="button" onClick={onMenu} className={item} aria-label="Explorar el menú" aria-haspopup="dialog"><IconMenu size={21} />Explorar</button></li>
        <li className="flex flex-1"><button type="button" onClick={onSearch} className={item} aria-label="Buscar"><IconSearch size={21} />Buscar</button></li>
        <li className="flex flex-1">
          <Link href="/favoritos" className={item} aria-current={pathname === "/favoritos" ? "page" : undefined} aria-label={`Favoritos${hydrated && fav.length ? ` (${fav.length})` : ""}`}>
            {dot(pathname === "/favoritos")}<IconHeart size={21} filled={hydrated && fav.length > 0} />Favoritos
          </Link>
        </li>
        <li className="flex flex-1">
          <button type="button" onClick={openBag} data-bag-target className={item} aria-label={bagLabel} aria-haspopup="dialog" aria-expanded={bagOpen}>
            <span className="relative"><IconBag size={21} />
              {hydrated && count > 0 && <span key={bump} aria-hidden className="anim-bump absolute -right-2.5 -top-1.5 grid min-w-[16px] place-items-center rounded-full bg-navy-900 px-1 text-[9.5px] font-semibold leading-[16px] text-ivory tabular">{count}</span>}
            </span>Bolsa
          </button>
        </li>
      </ul>
    </nav>
  );
}
