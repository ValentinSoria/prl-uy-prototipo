import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { getContent, getSettings, listLocations } from "@/lib/server/repositories/settings";
import { getSummariesByIds } from "@/lib/server/repositories/catalog";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ShopTheLook } from "@/components/home/ShopTheLook";
import { StoreFacade } from "@/components/home/StoreFacade";
import { HeroCampaigns, type Campaign } from "@/components/home/HeroCampaigns";
import { ScrollStory, type Chapter } from "@/components/home/ScrollStory";
import { EditorialCarousel } from "@/components/home/EditorialCarousel";
import { ThemeScroller } from "@/components/motion/ThemeScroller";
import { EditorialImage } from "@/components/motion/EditorialImage";
import { RevealText } from "@/components/motion/RevealText";
import { IconReturn, IconStore, IconTruck, IconLock } from "@/components/ui/icons";
import { formatPrice } from "@/lib/utils";
import { q } from "@/lib/server/db/client";
import type { Metadata } from "next";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const delay = (ms: number) => ({ "--rv-delay": `${ms}ms` }) as CSSProperties;

/** Flecha editorial (línea que se estira al pasar el cursor) */
function Arrow({ children }: { children: ReactNode }) {
  return <>{children}<span className="la-line" aria-hidden /></>;
}

export default async function HomePage() {
  const [content, settings, locations] = await Promise.all([getContent(), getSettings(), listLocations(true)]);
  const store = locations.find((l) => l.kind === "store");
  const [icons, editorialProducts, featured, ...looksProducts] = await Promise.all([
    getSummariesByIds(content.icons.productIds),
    getSummariesByIds(content.editorial.productIds),
    // Novedades: selección editorial o, si está vacía, los últimos productos publicados
    content.featured.productIds.length
      ? getSummariesByIds(content.featured.productIds.slice(0, 8))
      : q<{ id: string }>("select id from products where status = 'active' order by is_new desc, created_at desc limit 8").then((r) => getSummariesByIds(r.map((x) => x.id))),
    ...content.looks.map((l) => getSummariesByIds(l.productIds)),
  ]);
  const looks = content.looks.map((l, i) => ({ id: l.id, title: l.title, subtitle: l.subtitle, products: looksProducts[i] })).filter((l) => l.products.length);
  const h = content.hero;
  const ed = content.editorial;
  const world = content.world;
  const maxInstallments = Math.max(...settings.payments.methods.filter((m) => m.enabled).map((m) => m.installments?.interestFree ?? 1));

  const campaigns: Campaign[] = [
    {
      id: "temporada", eyebrow: h.eyebrow, title: h.title, accent: ["lino"], text: h.subtitle, ctas: h.ctas,
      images: [{ src: h.imageLeft, alt: h.imageLeftAlt, position: "50% 28%" }, { src: h.imageRight, alt: h.imageRightAlt, position: "50% 26%" }],
    },
    {
      id: "costa", eyebrow: ed.eyebrow, title: "Rumbo a la costa", accent: ["costa"], text: "Lino, piqué y rayas finas para los días junto al mar.",
      ctas: [{ label: "Ver la colección", href: ed.href }],
      images: [{ src: ed.imageMain, alt: ed.imageMainAlt, position: "38% 45%" }],
    },
    {
      id: "mundo", eyebrow: world.eyebrow, title: "Tradición ecuestre", accent: ["ecuestre"], text: "Del campo de juego al guardarropa: la paleta y los materiales nobles de la marca.",
      ctas: [{ label: "Historia de la marca", href: world.href }],
      images: [{ src: "/media/editorial/polo-chukka.jpg", alt: "Jugadores de polo a caballo durante un chukker, con árboles de fondo", position: "62% 55%" }],
    },
  ];

  const chapters: Chapter[] = [
    { id: "lino", title: "Lino *liviano*", text: "Camisas y pantalones de lino para los días de calor: frescos, con la caída natural de la fibra.", image: { src: ed.imageMain, alt: ed.imageMainAlt, position: "40% 50%" } },
    { id: "rayas", title: "Rayas *finas*", text: "Oxford a rayas y popelina en tonos claros. Los clásicos de siempre, con la liviandad del verano.", image: { src: "/media/editorial/rayas-detalle.jpg", alt: "Detalle de manos abrochando una camisa a rayas finas", position: "50% 50%" } },
    { id: "mar", title: "Junto al *mar*", text: "Shorts de baño, bermudas y un bolso de lona para ir de la ciudad a la costa sin cambiar de ritmo.", image: { src: ed.imageSide, alt: ed.imageSideAlt, position: "50% 40%" } },
  ];

  return (
    <ThemeScroller>
      {/* ── Hero: campañas a pantalla completa ─────────────────── */}
      <HeroCampaigns campaigns={campaigns} />

      {/* ── 01 · Manifiesto ────────────────────────────────────── */}
      <section data-tone="ivory" aria-labelledby="manifiesto" className="container-x py-24 sm:py-36 lg:py-44">
        <div className="grid gap-10 lg:grid-cols-12">
          <p className="index-label text-muted lg:col-span-12" data-index="01" data-reveal="fade"><span>Polo Ralph Lauren · Uruguay</span></p>
          <h2 id="manifiesto" data-reveal="lines" className="display-xl lg:col-span-11 lg:text-[clamp(3rem,1rem+4.6vw,6.4rem)]">
            <Chip i={0} text="Piezas" /> <Chip i={1} text="clásicas" />{" "}
            <ImgChip i={2} src="/media/editorial/tejidos-apilados.jpg" />{" "}
            <Chip i={3} text="para" /> <Chip i={4} text="la" /> <Chip i={5} text="ciudad," /> <Chip i={6} text="el" /> <Chip i={7} text="club" />{" "}
            <ImgChip i={8} src="/media/editorial/polo-chukka.jpg" position="62% 50%" />{" "}
            <Chip i={9} text="y" /> <Chip i={10} text="la" /> <Chip i={11} text="costa" em />{" "}
            <ImgChip i={12} src="/media/editorial/punta-del-este.jpg" />
          </h2>
          <div className="lg:col-span-4 lg:col-start-8">
            <p data-reveal="fade" style={delay(300)} className="lede text-ink-soft">Piqué, lino, oxford y punto: un guardarropa de piezas nobles que se combinan entre sí, temporada tras temporada.</p>
            <Link href="/historia" data-reveal="fade" style={delay(420)} className="link-arrow mt-8"><Arrow>Nuestra historia</Arrow></Link>
          </div>
        </div>
      </section>

      {/* ── 02 · Descubrí Polo: composición asimétrica ─────────── */}
      <section data-tone="ivory" aria-labelledby="descubri" className="pb-24 sm:pb-36">
        <div className="container-x flex items-end justify-between gap-6">
          <div>
            <p className="index-label text-muted" data-index="02" data-reveal="fade"><span>Descubrí Polo</span></p>
            <RevealText id="descubri" text="Hombre, mujer *y* accesorios" className="display-lg mt-5 max-w-[14ch]" />
          </div>
        </div>
        <ul className="no-scrollbar container-x mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto sm:mt-16 md:grid md:grid-cols-12 md:gap-6 md:overflow-visible">
          {content.discover.map((d, i) => {
            const layout = [
              "md:col-span-5",
              "md:col-span-4 md:mt-32",
              "md:col-span-3 md:mt-64",
            ][i] ?? "md:col-span-4";
            const ratio = ["aspect-[4/5]", "aspect-[3/4]", "aspect-[4/5]"][i] ?? "aspect-[4/5]";
            return (
              <li key={d.href} className={`w-[78%] shrink-0 snap-start md:w-auto ${layout}`}>
                <div data-depth={i > 0 ? "" : undefined} style={{ "--depth": `${i * 28}px` } as CSSProperties}>
                  <Link href={d.href} className="group block">
                    <EditorialImage src={d.image} alt={d.alt} sizes="(min-width: 768px) 40vw, 80vw" className={ratio} delay={i * 120} />
                    <div className="mt-5 flex items-baseline justify-between gap-4 border-b border-line pb-4">
                      <span className="font-display text-[clamp(1.75rem,1.2rem+1.4vw,2.75rem)] leading-none">{d.label}</span>
                      <span className="link-arrow text-ink-soft"><Arrow>Ver</Arrow></span>
                    </div>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── 03 · Temporada: relato por capítulos ───────────────── */}
      <section data-tone="porcelain" aria-labelledby="coleccion" className="pb-24 pt-8 sm:pb-36">
        <div className="container-x">
          <div className="grid gap-8 border-t border-line pt-10 lg:grid-cols-12 lg:pt-14">
            <div className="lg:col-span-7">
              <p className="index-label text-muted" data-index="03" data-reveal="fade"><span>{ed.eyebrow}</span></p>
              <RevealText id="coleccion" text={ed.title} className="display-xxl mt-6" />
            </div>
            <div className="flex flex-col justify-end lg:col-span-4 lg:col-start-9">
              <p data-reveal="fade" style={delay(200)} className="lede text-ink-soft">{ed.text}</p>
              <Link href={ed.href} data-reveal="fade" style={delay(320)} className="btn btn-primary mt-8 self-start">Ver la colección</Link>
            </div>
          </div>
          <div className="mt-10 lg:mt-4">
            <ScrollStory chapters={chapters} label={ed.title} />
          </div>
          {editorialProducts.length > 0 && (
            <div className="mt-16 lg:mt-24">
              <div className="flex items-end justify-between gap-6">
                <h3 className="font-display text-[clamp(1.6rem,1.2rem+1vw,2.25rem)]" data-reveal="fade">La selección de la temporada</h3>
                <Link href={ed.href} className="link-arrow hidden sm:inline-flex"><Arrow>Ver todo</Arrow></Link>
              </div>
              <ul data-reveal="stagger" className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-12 sm:overflow-visible sm:px-0 lg:grid-cols-4">
                {editorialProducts.map((p, i) => (
                  <li key={p.id} className="w-[68%] shrink-0 snap-start sm:w-auto"><ProductCard product={p} listName="Temporada inicio" index={i} /></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ── 04 · The Polo Icons: sección oscura que se expande ─── */}
      {icons.length > 0 && (
        <section aria-labelledby="iconos" className="bg-navy-950 py-24 text-ivory on-dark sm:py-36" data-expand>
          <div className="container-x grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="index-label text-navy-100/80" data-index="04" data-reveal="fade"><span>The Polo Icons</span></p>
              <RevealText id="iconos" text={content.icons.title} accent="Classics" className="display-xxl mt-6" />
            </div>
            <div className="lg:col-span-4 lg:col-start-9">
              <p data-reveal="fade" style={delay(200)} className="lede text-navy-100/85">{content.icons.text}</p>
              <Link href="/polo-classics" data-reveal="fade" style={delay(300)} className="link-arrow mt-6"><Arrow>Ver Polo Classics</Arrow></Link>
            </div>
          </div>
          <div className="mt-14 sm:mt-20">
            <EditorialCarousel label="Polo Classics" tone="dark">
              {icons.map((p, i) => <ProductCard key={p.id} product={p} listName="Polo Icons" index={i} tone="dark" />)}
            </EditorialCarousel>
          </div>
        </section>
      )}

      {/* ── 05 · Shop the Look ─────────────────────────────────── */}
      {looks.length > 0 && (
        <section data-tone="bone" aria-labelledby="looks" className="container-x py-24 sm:py-36">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="index-label text-muted" data-index="05" data-reveal="fade"><span>Shop the Look</span></p>
              <RevealText id="looks" text="Armá el *look* completo" className="display-xl mt-6" />
            </div>
            <p data-reveal="fade" style={delay(200)} className="text-ink-soft lg:col-span-4 lg:col-start-9">Tocá cada número para ver la prenda, elegir color y talle, y sumarla a la bolsa sin salir de la página.</p>
          </div>
          <div className="mt-12"><ShopTheLook looks={looks} /></div>
        </section>
      )}

      {/* ── 06 · The World of Polo ─────────────────────────────── */}
      <section aria-labelledby="mundo" className="bg-navy-950 text-ivory on-dark">
        <div className="relative h-[86svh] min-h-[520px] overflow-hidden">
          <div className="absolute inset-0" data-scroll-zoom>
            <Image src={world.imageMain} alt={world.imageMainAlt} fill sizes="100vw" quality={78} className="object-cover object-[50%_45%]" />
          </div>
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(7_18_38/0.92)_0%,rgb(7_18_38/0.45)_40%,rgb(7_18_38/0.1)_70%)]" />
          <div className="absolute inset-x-0 bottom-0 pb-14 sm:pb-20">
            <div className="container-x">
              <p className="index-label text-ivory/85" data-index="06" data-reveal="fade"><span>{world.eyebrow}</span></p>
              <RevealText as="p" text="The World *of* Polo" className="display-hero mt-6" />
            </div>
          </div>
        </div>
        <div className="container-x grid gap-14 py-20 sm:py-28 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <RevealText id="mundo" text={world.title} accent="campo" className="display-lg" />
            <p data-reveal="fade" style={delay(200)} className="lede mt-7 text-navy-100/85">{world.text}</p>
            <Link href={world.href} data-reveal="fade" style={delay(300)} className="btn btn-outline-light mt-9">Historia de la marca</Link>
          </div>
          <div className="relative lg:col-span-6 lg:col-start-7">
            <EditorialImage src={world.imageA} alt={world.imageAAlt} sizes="(min-width: 1024px) 45vw, 100vw" className="aspect-[4/3] w-full lg:w-[88%]" />
            <div data-depth="" style={{ "--depth": "70px" } as CSSProperties} className="relative -mt-16 ml-auto w-[58%] sm:-mt-24 lg:w-[52%]">
              <EditorialImage src={world.imageB} alt={world.imageBAlt} sizes="(min-width: 1024px) 26vw, 58vw" className="aspect-[4/5] outline outline-8 outline-navy-950" reveal="mask-x" delay={200} />
            </div>
          </div>
        </div>
      </section>

      {/* ── 07 · Novedades: grilla asimétrica con pieza editorial ─ */}
      {featured.length > 0 && (
        <section data-tone="ivory" aria-labelledby="novedades" className="container-x py-24 sm:py-36">
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="index-label text-muted" data-index="07" data-reveal="fade"><span>Recién llegados</span></p>
              <RevealText id="novedades" text={content.featured.title} className="display-xl mt-6" />
            </div>
            <Link href="/novedades" className="link-arrow shrink-0"><Arrow>Ver todo</Arrow></Link>
          </div>
          <ul data-reveal="stagger" className="mt-12 grid grid-cols-2 gap-x-3 gap-y-12 sm:mt-16 sm:gap-x-6 lg:grid-cols-4">
            <li className="col-span-2 lg:row-span-2">
              <Link href="/novedades" className="group relative block h-full min-h-[420px]">
                <div className="absolute inset-0">
                  <EditorialImage src="/media/editorial/tenis-mujer.jpg" alt="Mujer con vestido blanco y raqueta en una cancha de tenis" sizes="(min-width: 1024px) 50vw, 100vw" className="h-full" position="50% 35%" />
                </div>
                <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(7_18_38/0.7),transparent_55%)]" />
                <div className="absolute inset-x-0 bottom-0 p-7 text-ivory sm:p-10">
                  <p className="font-display text-[clamp(2rem,1.4rem+2vw,3.5rem)] leading-[0.95]">Para la <em className="font-serif">cancha</em><br />y la ciudad</p>
                  <span className="link-arrow mt-5 text-ivory"><Arrow>Descubrí las novedades</Arrow></span>
                </div>
              </Link>
            </li>
            {featured.map((p, i) => (
              <li key={p.id}><ProductCard product={p} listName="Novedades inicio" index={i} /></li>
            ))}
          </ul>
        </section>
      )}

      {/* ── 08 · La tienda ─────────────────────────────────────── */}
      <section data-tone="cream" aria-labelledby="tienda" className="container-x py-24 sm:py-36">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div data-reveal="mask" className="overflow-hidden">
              <StoreFacade className="h-auto w-full" title="Ilustración de la fachada de una tienda Polo Ralph Lauren (no es una fotografía del local)" />
            </div>
            <p className="tiny mt-2 text-muted">Ilustración. Reemplazar por fotografía oficial del local.</p>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <p className="index-label text-muted" data-index="08" data-reveal="fade"><span>Boulevard Punta Carretas</span></p>
            <RevealText id="tienda" text={content.store.title} accent="Uruguay" className="display-lg mt-6" />
            <p data-reveal="fade" style={delay(200)} className="mt-6 text-ink-soft">{content.store.text}</p>
            {store && (
              <dl data-reveal="stagger" className="mt-9 grid gap-6 text-[14.5px]">
                <div className="border-t border-line-strong pt-4"><dt className="eyebrow text-muted">Dirección</dt><dd className="mt-2">{store.address}, {store.city}</dd></div>
                <div className="border-t border-line-strong pt-4"><dt className="eyebrow text-muted">Horario</dt><dd className="mt-2">{store.hours.map((hr) => <span key={hr.days} className="block">{hr.days}: {hr.hours}{!hr.confirmed && !/confirmar/i.test(hr.hours) && <span className="text-muted"> (a confirmar)</span>}</span>)}</dd></div>
              </dl>
            )}
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/nuestra-tienda" className="btn btn-primary">Conocé la tienda</Link>
              <Link href="/envios-y-retiros#retiro-en-tienda" className="btn btn-secondary">Retiro en tienda</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 09 · Servicios ─────────────────────────────────────── */}
      <section data-tone="ivory" aria-labelledby="servicios" className="container-x py-20 sm:py-28">
        <h2 id="servicios" className="sr-only">Servicios</h2>
        <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: <IconStore size={24} />, title: "Retiro en tienda", text: settings.pickup.free ? "Sin costo en Boulevard Punta Carretas." : `Costo ${formatPrice(settings.pickup.cost)}.`, href: "/envios-y-retiros#retiro-en-tienda" },
            { icon: <IconTruck size={24} />, title: "Envíos a todo el país", text: settings.shipping.freeShippingThreshold ? `Sin costo desde ${formatPrice(settings.shipping.freeShippingThreshold)}.` : "Montevideo, área metropolitana e interior.", href: "/envios-y-retiros" },
            { icon: <IconReturn size={24} />, title: "Cambios", text: `Hasta ${settings.policies.exchangeDays} días, online o en la tienda.`, href: "/cambios-y-devoluciones" },
            { icon: <IconLock size={24} />, title: "Pago seguro", text: `Hasta ${maxInstallments} cuotas sin recargo con tarjetas seleccionadas.`, href: "/preguntas-frecuentes#pagos" },
          ].map((s, i) => (
            <li key={s.title}>
              <span data-reveal="rule" style={delay(i * 120)} className="block h-px bg-ink" aria-hidden />
              <Link href={s.href} className="group flex h-full flex-col gap-3 pt-6">
                <span className="text-navy-800 t-ui transition-transform group-hover:-translate-y-0.5">{s.icon}</span>
                <span className="font-display text-[1.6rem] leading-tight">{s.title}</span>
                <span className="text-[14px] text-muted">{s.text}</span>
                <span className="link-arrow mt-1 text-ink-soft"><Arrow>Más información</Arrow></span>
              </Link>
            </li>
          ))}
        </ul>
        {!(settings.shipping.confirmed && settings.policies.confirmed && settings.payments.confirmed) && (
          <p className="tiny mt-8 text-muted">Condiciones comerciales de demostración, pendientes de confirmación por la marca.</p>
        )}
      </section>
      {store && <StoreJsonLd store={store} />}
    </ThemeScroller>
  );
}

/** Palabra del manifiesto con revelado enmascarado */
function Chip({ i, text, em }: { i: number; text: string; em?: boolean }) {
  return <span className="rv-w"><span style={{ "--i": i } as CSSProperties}>{em ? <em>{text}</em> : text}</span></span>;
}
/** Imagen en línea dentro del titular: una píldora fotográfica que se abre */
function ImgChip({ i, src, position }: { i: number; src: string; position?: string }) {
  return (
    <span className="rv-w align-middle" aria-hidden>
      <span style={{ "--i": i } as CSSProperties} className="relative inline-block h-[0.72em] w-[1.55em] -translate-y-[0.06em] overflow-hidden rounded-full bg-sand align-middle">
        <Image src={src} alt="" fill sizes="160px" className="object-cover" style={position ? { objectPosition: position } : undefined} />
      </span>
    </span>
  );
}

/** Datos estructurados de la tienda física (schema.org/ClothingStore). Solo datos cargados en el panel. */
function StoreJsonLd({ store }: { store: Awaited<ReturnType<typeof listLocations>>[number] }) {
  const site = siteUrl();
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: `Polo Ralph Lauren · ${store.name}`,
    url: site,
    address: { "@type": "PostalAddress", streetAddress: store.address ?? undefined, addressLocality: store.city ?? "Montevideo", addressRegion: store.department ?? "Montevideo", addressCountry: "UY" },
    ...(store.phone ? { telephone: store.phone } : {}),
    currenciesAccepted: "UYU",
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
}
