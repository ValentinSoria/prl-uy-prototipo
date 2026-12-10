"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Product, ProductImage } from "@/lib/commerce/types";
import { useStore } from "@/lib/client/store";
import { track } from "@/lib/client/analytics";
import { cx, formatPrice } from "@/lib/utils";
import { Drawer } from "../ui/Drawer";
import { IconChevronDown, IconChevronLeft, IconChevronRight, IconHeart, IconRuler, IconStore, IconTruck, IconZoom } from "../ui/icons";

export interface PdpSettings {
  pickupEnabled: boolean; pickupFree: boolean; readyFromStoreText: string; readyFromWarehouseText: string; storeName: string;
  exchangeDays: number; freeShippingThreshold: number | null; minShippingCost: number | null; interestFree: number;
}

export function ProductDetail({ product, initialColor, settings, sizeGuide, accordions }: {
  product: Product; initialColor?: string; settings: PdpSettings; sizeGuide: ReactNode; accordions: { title: string; content: ReactNode; open?: boolean }[];
}) {
  const { addToCart, openBag, toggleFavorite, isFavorite, hydrated, cart, toast, addRecent } = useStore();
  const [colorCode, setColorCode] = useState(() => product.colors.find((c) => c.code === initialColor)?.code ?? product.colors.find((c) => product.variants.some((v) => v.colorId === c.id && v.available > 0))?.code ?? product.colors[0].code);
  const color = product.colors.find((c) => c.code === colorCode) ?? product.colors[0];
  const variants = useMemo(() => product.variants.filter((v) => v.colorId === color.id && v.active).sort((a, b) => a.sizeSort - b.sizeSort), [product.variants, color.id]);
  const single = variants.length === 1;
  const [size, setSize] = useState<string | null>(single ? variants[0].size : null);
  const variant = variants.find((v) => v.size === size) ?? null;
  const [sizeError, setSizeError] = useState(false);
  const [adding, setAdding] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);
  const [showSticky, setShowSticky] = useState(false);
  const buyRef = useRef<HTMLDivElement>(null);
  const sizesRef = useRef<HTMLFieldSetElement>(null);
  const fav = hydrated && isFavorite(product.id);
  const price = variant?.price ?? product.price;
  const colorAvailable = variants.some((v) => v.available > 0);

  useEffect(() => {
    addRecent(product.id);
    track("view_item", { currency: "UYU", value: product.price, items: [{ item_id: product.id, item_name: product.name, item_category: product.categoryName, price: product.price }] });
  }, [product.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // El color elegido queda en la URL (compartible) sin recargar la página.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("color") !== colorCode) {
      url.searchParams.set("color", colorCode);
      window.history.replaceState(null, "", url.toString());
    }
  }, [colorCode]);

  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowSticky(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const chooseColor = (code: string) => {
    setColorCode(code);
    setSlide(0);
    const next = product.colors.find((c) => c.code === code)!;
    const same = product.variants.find((v) => v.colorId === next.id && v.size === size);
    if (!same) setSize(product.variants.filter((v) => v.colorId === next.id).length === 1 ? product.variants.find((v) => v.colorId === next.id)!.size : null);
    track("select_variant", { item_id: product.id, color: code });
  };

  const add = () => {
    if (!variant) {
      setSizeError(true);
      sizesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      sizesRef.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus({ preventScroll: true });
      return;
    }
    if (variant.available <= 0) return;
    const inCart = cart.find((l) => l.variantId === variant.id)?.qty ?? 0;
    if (inCart >= Math.min(10, variant.available)) {
      toast({ message: "Ya tenés en la bolsa todas las unidades disponibles de este talle.", tone: "error" });
      return;
    }
    setAdding(true);
    addToCart(variant.id, 1, { name: product.name, price: variant.price, productId: product.id });
    window.setTimeout(() => { setAdding(false); openBag(); }, 220);
  };

  const images = color.images;
  const lowStock = variant && variant.available > 0 && variant.available <= 3;

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Galería */}
        <section aria-label="Imágenes del producto" className="lg:col-span-7">
          {/* Móvil: carrusel */}
          <div className="relative -mx-5 lg:hidden">
            <ul className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto" onScroll={(e) => { const el = e.currentTarget; setSlide(Math.round(el.scrollLeft / el.clientWidth)); }}>
              {images.map((img, i) => (
                <li key={img.url} className="w-full shrink-0 snap-center bg-cream">
                  <button type="button" className="block w-full" onClick={() => setZoom(i)} aria-label={`Ampliar imagen ${i + 1} de ${images.length}`}>
                    <img src={img.url} alt={img.alt} width={800} height={1000} className="aspect-[4/5] w-full object-contain" loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} />
                  </button>
                </li>
              ))}
            </ul>
            <p className="absolute bottom-3 right-5 bg-paper/90 px-2 py-0.5 text-[12px] tabular" aria-hidden>{slide + 1} / {images.length}</p>
          </div>
          {/* Escritorio: composición editorial */}
          <ul className="hidden grid-cols-2 gap-2 lg:grid">
            {images.map((img, i) => (
              <li key={img.url} className={cx("bg-cream", i === 0 && "col-span-2")}>
                <button type="button" onClick={() => setZoom(i)} className="group relative block w-full cursor-zoom-in" aria-label={`Ampliar: ${img.alt}`}>
                  <img src={img.url} alt={img.alt} width={800} height={1000} className={cx("w-full object-contain", i === 0 ? "aspect-[5/5]" : "aspect-[4/5]")} loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} />
                  <span className="absolute bottom-3 right-3 grid size-9 place-items-center bg-paper/90 opacity-0 t-micro transition-opacity group-hover:opacity-100"><IconZoom size={18} /></span>
                </button>
              </li>
            ))}
          </ul>
          {product.isDemo && <p className="tiny mt-3 text-muted">Ilustraciones técnicas de demostración. Se reemplazan por la fotografía oficial del producto.</p>}
        </section>

        {/* Compra */}
        <section aria-labelledby="pdp-nombre" className="lg:col-span-5">
          <div className="lg:sticky lg:top-[calc(var(--header-h)+24px)]">
            {product.isNew && <p className="eyebrow text-muted">Nuevo</p>}
            <h1 id="pdp-nombre" className="display-md mt-2">{product.name}</h1>
            {product.fit && <p className="mt-1 text-[15px] text-muted">{product.fit}</p>}
            <p className="mt-4 text-[18px] tabular" aria-live="polite">{formatPrice(price)}</p>
            {settings.interestFree > 1 && <p className="mt-1 text-[13px] text-muted">Hasta {settings.interestFree} cuotas sin recargo de {formatPrice(Math.ceil(price / settings.interestFree))} con tarjetas seleccionadas.</p>}

            {/* Color */}
            <fieldset className="mt-8">
              <legend className="label-caps">Color: <span className="font-normal normal-case tracking-normal text-ink-soft">{color.name}</span></legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.colors.map((c) => {
                  const any = product.variants.some((v) => v.colorId === c.id && v.available > 0);
                  return (
                    <label key={c.code} className={cx("relative grid size-11 cursor-pointer place-items-center rounded-full border t-micro transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2", c.code === colorCode ? "border-ink" : "border-transparent hover:border-line-strong")} title={`${c.name}${any ? "" : " (agotado)"}`}>
                      <input type="radio" name="color" value={c.code} checked={c.code === colorCode} onChange={() => chooseColor(c.code)} className="sr-only" />
                      <span className="size-8 rounded-full border border-black/15" style={{ background: c.hex2 ? `linear-gradient(90deg, ${c.hex} 50%, ${c.hex2} 50%)` : c.hex }} />
                      {!any && <span className="absolute h-px w-9 rotate-45 bg-ink/60" aria-hidden />}
                      <span className="sr-only">{c.name}{any ? "" : ", agotado"}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Talle */}
            {!single ? (
              <fieldset ref={sizesRef} className="mt-7" aria-describedby={sizeError ? "talle-error" : undefined}>
                <div className="flex items-baseline justify-between">
                  <legend className="label-caps">Talle{size && <span className="font-normal normal-case tracking-normal text-ink-soft">: {size}</span>}</legend>
                  <button type="button" onClick={() => { setGuideOpen(true); track("size_guide_open", { item_id: product.id }); }} className="flex items-center gap-1.5 text-[13px] underline underline-offset-4"><IconRuler size={16} />Guía de talles</button>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                  {variants.map((v) => {
                    const out = v.available <= 0;
                    return (
                      <label key={v.id} className={cx("relative grid h-11 cursor-pointer place-items-center border text-[14px] t-micro transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2",
                        v.size === size ? "border-ink bg-ink text-ivory" : out ? "border-line text-muted" : "border-line-strong hover:border-ink")}>
                        <input type="radio" name="talle" value={v.size} checked={v.size === size} onChange={() => { setSize(v.size); setSizeError(false); track("select_variant", { item_id: product.id, item_variant: v.id }); }} className="sr-only" />
                        <span className={cx(out && "line-through decoration-1")}>{v.size}</span>
                        <span className="sr-only">{out ? ", agotado" : v.available <= 3 ? ", pocas unidades" : ""}</span>
                      </label>
                    );
                  })}
                </div>
                {sizeError && <p id="talle-error" className="field-error mt-3" role="alert">Elegí un talle para agregar el producto a la bolsa.</p>}
                {product.fitNotes && <p className="mt-3 text-[13px] text-muted">{product.fitNotes}</p>}
              </fieldset>
            ) : (
              <p className="mt-7 text-[14px] text-ink-soft">Talle único</p>
            )}

            {/* Disponibilidad y acciones */}
            <div ref={buyRef} className="mt-7">
              {variant && (
                <div className="mb-4 space-y-2 text-[13.5px]" aria-live="polite">
                  {variant.available <= 0 ? (
                    <p className="text-error">Este talle está agotado.</p>
                  ) : (
                    <>
                      {lowStock && <p className="text-warning">Quedan pocas unidades.</p>}
                      {settings.pickupEnabled && (
                        <p className="flex gap-2 text-ink-soft"><IconStore size={18} className="shrink-0" />
                          {variant.pickupAvailable > 0 ? <span>Disponible para retirar en {settings.storeName}. {settings.readyFromStoreText}.</span> : <span>Retiro en {settings.storeName}: {settings.readyFromWarehouseText.toLowerCase()}.</span>}
                        </p>
                      )}
                      <p className="flex gap-2 text-ink-soft"><IconTruck size={18} className="shrink-0" />Envío a todo el país{settings.freeShippingThreshold ? `, sin costo desde ${formatPrice(settings.freeShippingThreshold)}` : ""}.</p>
                    </>
                  )}
                </div>
              )}

              {variant && variant.available <= 0 ? (
                <RestockForm variantId={variant.id} label={`${product.name} · ${color.name} · ${variant.size}`} />
              ) : !colorAvailable ? (
                <>
                  <p className="mb-3 text-[13.5px] text-error">Este color está agotado en todos los talles.</p>
                  {variants[0] && <RestockForm variantId={variants[0].id} label={`${product.name} · ${color.name}`} />}
                </>
              ) : (
                <div className="flex gap-2">
                  <button type="button" onClick={add} className="btn btn-primary flex-1" data-loading={adding} disabled={adding}>
                    {adding ? "Agregando…" : "Agregar a la bolsa"}
                  </button>
                  <FavButton fav={fav} onClick={() => { const a = toggleFavorite(product.id, product.name); toast({ message: a ? "Guardado en favoritos." : "Quitado de favoritos.", action: a ? { label: "Ver", href: "/favoritos" } : undefined }); }} name={product.name} />
                </div>
              )}
              {variant && <p className="mt-4 text-[12px] text-muted">SKU {variant.sku}</p>}
            </div>

            {/* Información */}
            <div className="mt-8 divide-y divide-line border-y border-line">
              {accordions.map((a) => (
                <details key={a.title} className="group" open={a.open}>
                  <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-[12px] font-semibold uppercase tracking-[0.12em] [&::-webkit-details-marker]:hidden">
                    {a.title}<IconChevronDown size={16} className="t-micro transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="pb-5 text-[14.5px] leading-relaxed text-ink-soft">{a.content}</div>
                </details>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Barra fija en móvil */}
      <div className={cx("fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/97 px-4 py-3 t-panel transition-transform safe-bottom lg:hidden", showSticky ? "translate-y-0" : "translate-y-full")} aria-hidden={!showSticky}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px]">{product.name}</p>
            <p className="text-[13px] text-muted tabular">{formatPrice(price)}{size ? ` · Talle ${size}` : ""}</p>
          </div>
          <button type="button" tabIndex={showSticky ? 0 : -1} onClick={add} disabled={!!variant && variant.available <= 0} className="btn btn-primary btn-sm !min-h-11">
            {variant ? (variant.available <= 0 ? "Agotado" : "Agregar") : "Elegir talle"}
          </button>
        </div>
      </div>

      <Drawer open={guideOpen} onClose={() => setGuideOpen(false)} side="right" title="Guía de talles" labelledBy="guia-titulo">
        <div className="px-5 py-6 sm:px-6">{sizeGuide}</div>
      </Drawer>

      <Zoom images={images} index={zoom} onClose={() => setZoom(null)} onIndex={setZoom} />
    </>
  );
}

function FavButton({ fav, onClick, name }: { fav: boolean; onClick: () => void; name: string }) {
  const [pop, setPop] = useState(false);
  return (
    <button type="button" onClick={() => { setPop(!fav); onClick(); }} aria-pressed={fav} aria-label={fav ? `Quitar ${name} de favoritos` : `Guardar ${name} en favoritos`}
      className="grid size-[52px] shrink-0 place-items-center border border-ink hover:bg-cream t-micro transition-colors">
      <IconHeart filled={fav} className={pop ? "anim-heart" : ""} onAnimationEnd={() => setPop(false)} />
    </button>
  );
}

function RestockForm({ variantId, label }: { variantId: string; label: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setState("sending");
    const r = await fetch("/api/restock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ variantId, email }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) { setErr(d?.error ?? "No pudimos registrar el aviso."); setState("idle"); return; }
    track("restock_request", { item_variant: variantId });
    setState("done");
  };
  if (state === "done") return <p className="border border-success/30 bg-success-bg p-4 text-[14px] text-success" role="status">Listo. Te avisamos por correo cuando vuelva a estar disponible.</p>;
  return (
    <form onSubmit={submit} className="border border-line bg-paper p-4" noValidate>
      <p className="text-[14px]">Avisame cuando vuelva</p>
      <p className="mt-1 text-[12.5px] text-muted">{label}</p>
      <div className="mt-3 flex gap-2">
        <label htmlFor={`restock-${variantId}`} className="sr-only">Correo electrónico</label>
        <input id={`restock-${variantId}`} type="email" required autoComplete="email" placeholder="Tu correo" value={email} onChange={(e) => setEmail(e.target.value)} className="field-input !min-h-11 flex-1" aria-invalid={!!err} />
        <button type="submit" className="btn btn-primary btn-sm !min-h-11" disabled={state === "sending"}>{state === "sending" ? "…" : "Avisarme"}</button>
      </div>
      {err && <p className="field-error" role="alert">{err}</p>}
    </form>
  );
}

function Zoom({ images, index, onClose, onIndex }: { images: ProductImage[]; index: number | null; onClose: () => void; onIndex: (i: number) => void }) {
  const [origin, setOrigin] = useState("50% 50%");
  const [zoomed, setZoomed] = useState(false);
  const i = index ?? 0;
  useEffect(() => { setZoomed(false); }, [index]);
  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onIndex((i + 1) % images.length);
      if (e.key === "ArrowLeft") onIndex((i - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, i, images.length, onIndex]);
  const img = images[i];
  return (
    <Drawer open={index !== null} onClose={onClose} side="center" wide title={`Imagen ${i + 1} de ${images.length}`} labelledBy="zoom-titulo" className="!max-w-5xl">
      {img && (
        <div className="relative bg-cream">
          <div className="overflow-hidden" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`); }}>
            <button type="button" className={cx("block w-full", zoomed ? "cursor-zoom-out" : "cursor-zoom-in")} onClick={() => setZoomed((z) => !z)} aria-label={zoomed ? "Alejar" : "Acercar"}>
              <img src={img.url} alt={img.alt} className="mx-auto max-h-[72dvh] w-auto object-contain t-panel transition-transform" style={{ transform: zoomed ? "scale(2.2)" : "none", transformOrigin: origin }} />
            </button>
          </div>
          {images.length > 1 && (
            <>
              <button type="button" onClick={() => onIndex((i - 1 + images.length) % images.length)} className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center bg-paper/90" aria-label="Imagen anterior"><IconChevronLeft /></button>
              <button type="button" onClick={() => onIndex((i + 1) % images.length)} className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center bg-paper/90" aria-label="Imagen siguiente"><IconChevronRight /></button>
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}

export function RecentlyViewed({ excludeId }: { excludeId: string }) {
  const { recent, hydrated } = useStore();
  const ids = recent.filter((r) => r !== excludeId).slice(0, 6);
  const [items, setItems] = useState<{ id: string; slug: string; name: string; price: number; image: string }[]>([]);
  const key = ids.join(",");
  useEffect(() => {
    if (!hydrated || !key) { setItems([]); return; }
    fetch(`/api/products/by-ids?ids=${encodeURIComponent(key)}`).then((r) => r.json()).then((d) => setItems((d.products ?? []).map((p: { id: string; slug: string; name: string; price: number; colors: { image: string }[] }) => ({ id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.colors[0]?.image ?? "" })))).catch(() => undefined);
  }, [key, hydrated]);
  if (!items.length) return null;
  return (
    <section aria-labelledby="vistos" className="container-x pt-20">
      <h2 id="vistos" className="display-sm">Vistos recientemente</h2>
      <ul className="no-scrollbar -mx-5 mt-6 flex gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 lg:grid-cols-6">
        {items.map((p) => (
          <li key={p.id} className="w-[40%] shrink-0 sm:w-auto">
            <Link href={`/producto/${p.slug}`} className="group block">
              <img src={p.image} alt="" className="aspect-[4/5] w-full bg-cream object-contain" loading="lazy" />
              <p className="mt-2 text-[13.5px] group-hover:underline underline-offset-4">{p.name}</p>
              <p className="text-[13px] text-muted tabular">{formatPrice(p.price)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
