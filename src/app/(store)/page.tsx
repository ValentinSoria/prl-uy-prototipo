import Image from "next/image";
import Link from "next/link";
import { getContent, getSettings, listLocations } from "@/lib/server/repositories/settings";
import { getSummariesByIds } from "@/lib/server/repositories/catalog";
import { ProductRail } from "@/components/catalog/ProductRail";
import { ShopTheLook } from "@/components/home/ShopTheLook";
import { StoreFacade } from "@/components/home/StoreFacade";
import { IconArrowRight, IconReturn, IconStore, IconTruck, IconLock } from "@/components/ui/icons";
import { formatPrice } from "@/lib/utils";
import { q } from "@/lib/server/db/client";
import type { Metadata } from "next";

export const metadata: Metadata = { alternates: { canonical: "/" } };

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
  const maxInstallments = Math.max(...settings.payments.methods.filter((m) => m.enabled).map((m) => m.installments?.interestFree ?? 1));

  return (
    <>
      {/* 1 · Hero */}
      <section aria-labelledby="hero-titulo" className="relative">
        <div className="grid h-[min(88svh,860px)] min-h-[520px] grid-cols-1 md:grid-cols-2">
          <div className="relative overflow-hidden bg-cream">
            <Image src={h.imageLeft} alt={h.imageLeftAlt} fill priority sizes="(min-width: 768px) 50vw, 100vw" quality={80} className="object-cover object-[50%_35%]" />
          </div>
          <div className="relative hidden overflow-hidden bg-cream md:block">
            <Image src={h.imageRight} alt={h.imageRightAlt} fill priority sizes="50vw" quality={80} className="object-cover object-[50%_30%]" />
          </div>
        </div>
        {/* Velo inferior: garantiza contraste AA del texto aunque la foto tenga zonas claras (camisas blancas, cielo). */}
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(7_18_38/0.86)_0%,rgb(7_18_38/0.68)_55%,rgb(7_18_38/0.2)_75%,transparent_90%)] sm:bg-[linear-gradient(to_top,rgb(7_18_38/0.86)_0%,rgb(7_18_38/0.66)_38%,rgb(7_18_38/0.22)_60%,transparent_80%)]" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 pb-12 text-center text-ivory on-dark sm:pb-16">
          <div className="container-x">
            <p className="eyebrow anim-rise">{h.eyebrow}</p>
            <h1 id="hero-titulo" className="display-xl mx-auto mt-4 max-w-3xl anim-rise [animation-delay:80ms]">{h.title}</h1>
            <p className="body-lg mx-auto mt-4 max-w-xl text-ivory/90 anim-rise [animation-delay:140ms]">{h.subtitle}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 anim-rise [animation-delay:200ms]">
              {h.ctas.map((c, i) => <Link key={c.href} href={c.href} className={`btn ${i === 0 ? "btn-light" : "btn-outline-light"}`}>{c.label}</Link>)}
            </div>
          </div>
        </div>
      </section>

      {/* 2 · Discover Polo */}
      <section aria-labelledby="descubri" className="container-x pt-20 sm:pt-28">
        <div className="reveal flex items-end justify-between gap-6">
          <h2 id="descubri" className="display-lg">Descubrí Polo</h2>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-3 sm:gap-5">
          {content.discover.map((d, i) => (
            <li key={d.href} className="reveal" style={{ transitionDelay: `${i * 70}ms` }}>
              <Link href={d.href} className="group block">
                <div className="img-hover-zoom relative aspect-[4/5] overflow-hidden bg-cream">
                  <Image src={d.image} alt={d.alt} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />
                </div>
                <p className="mt-4 flex items-center justify-between font-display text-2xl">
                  {d.label}
                  <IconArrowRight size={20} className="t-micro transition-transform group-hover:translate-x-1" />
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 3 · The Polo Icons */}
      {icons.length > 0 && (
        <section aria-labelledby="iconos" className="container-x pt-24 sm:pt-32">
          <div className="reveal grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <p className="eyebrow text-muted">The Polo Icons</p>
              <h2 id="iconos" className="display-lg mt-3">{content.icons.title}</h2>
            </div>
            <div className="lg:col-span-5 lg:col-start-8">
              <p className="text-muted">{content.icons.text}</p>
              <Link href="/polo-classics" className="link-underline mt-4 inline-block label-caps">Ver Polo Classics</Link>
            </div>
          </div>
          <ProductRail products={icons} listName="Polo Icons" cols={6} className="mt-10" />
        </section>
      )}

      {/* 4 · Nueva colección */}
      <section aria-labelledby="coleccion" className="mt-24 bg-cream py-20 sm:mt-32 sm:py-28">
        <div className="container-x grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="reveal lg:col-span-7">
            <div className="img-hover-zoom relative aspect-[4/5] overflow-hidden bg-sand sm:aspect-[5/4]">
              <Image src={content.editorial.imageMain} alt={content.editorial.imageMainAlt} fill sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover" />
            </div>
          </div>
          <div className="flex flex-col lg:col-span-5">
            <div className="reveal">
              <p className="eyebrow text-muted">{content.editorial.eyebrow}</p>
              <h2 id="coleccion" className="display-lg mt-3">{content.editorial.title}</h2>
              <p className="body-lg mt-5 text-ink-soft">{content.editorial.text}</p>
              <Link href={content.editorial.href} className="btn btn-primary mt-8">Ver la colección</Link>
            </div>
            <div className="reveal relative mt-10 hidden aspect-[4/3] overflow-hidden bg-sand lg:block">
              <Image src={content.editorial.imageSide} alt={content.editorial.imageSideAlt} fill sizes="40vw" className="object-cover" />
            </div>
          </div>
        </div>
        {editorialProducts.length > 0 && (
          <div className="container-x mt-16">
            <ProductRail products={editorialProducts} listName="Nueva colección" />
          </div>
        )}
      </section>

      {/* 5 · Shop the Look */}
      {looks.length > 0 && (
        <section aria-labelledby="looks" className="container-x pt-24 sm:pt-32">
          <h2 id="looks" className="display-lg reveal">Shop the Look</h2>
          <div className="mt-8"><ShopTheLook looks={looks} /></div>
        </section>
      )}

      {/* 6 · Selección de productos */}
      {featured.length > 0 && (
        <section aria-labelledby="novedades" className="container-x pt-24 sm:pt-32">
          <div className="reveal flex items-end justify-between gap-6">
            <h2 id="novedades" className="display-lg">{content.featured.title}</h2>
            <Link href="/novedades" className="link-underline label-caps shrink-0">Ver todo</Link>
          </div>
          <ProductRail products={featured} listName="Novedades inicio" className="mt-10" />
        </section>
      )}

      {/* 7 · The World of Polo */}
      <section aria-labelledby="mundo" className="mt-24 bg-navy-900 py-20 text-ivory on-dark sm:mt-32 sm:py-28">
        <div className="container-x grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="reveal relative aspect-[4/5] overflow-hidden lg:col-span-6 lg:aspect-auto lg:min-h-[640px]">
            <Image src={content.world.imageMain} alt={content.world.imageMainAlt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="flex flex-col justify-between gap-10 lg:col-span-5 lg:col-start-8">
            <div className="reveal">
              <p className="eyebrow text-navy-100/75">{content.world.eyebrow}</p>
              <h2 id="mundo" className="display-lg mt-3">{content.world.title}</h2>
              <p className="body-lg mt-5 text-navy-100/90">{content.world.text}</p>
              <Link href={content.world.href} className="btn btn-outline-light mt-8">Historia de la marca</Link>
            </div>
            <div className="reveal grid grid-cols-2 gap-4">
              <div className="relative aspect-[3/4] overflow-hidden"><Image src={content.world.imageA} alt={content.world.imageAAlt} fill sizes="25vw" className="object-cover" /></div>
              <div className="relative aspect-[3/4] overflow-hidden"><Image src={content.world.imageB} alt={content.world.imageBAlt} fill sizes="25vw" className="object-cover" /></div>
            </div>
          </div>
        </div>
      </section>

      {/* 8 · Polo Ralph Lauren en Uruguay */}
      <section aria-labelledby="tienda" className="container-x pt-24 sm:pt-32">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="reveal lg:col-span-6">
            <StoreFacade className="h-auto w-full" title="Ilustración de la fachada de una tienda Polo Ralph Lauren (no es una fotografía del local)" />
            <p className="tiny mt-2 text-muted">Ilustración. Reemplazar por fotografía oficial del local.</p>
          </div>
          <div className="reveal lg:col-span-5 lg:col-start-8">
            <p className="eyebrow text-muted">Boulevard Punta Carretas</p>
            <h2 id="tienda" className="display-lg mt-3">{content.store.title}</h2>
            <p className="body-lg mt-5 text-ink-soft">{content.store.text}</p>
            {store && (
              <dl className="mt-8 grid gap-5 border-t border-line pt-6 text-[14.5px] sm:grid-cols-2">
                <div><dt className="label-caps text-muted">Dirección</dt><dd className="mt-2">{store.address}<br />{store.city}</dd></div>
                <div><dt className="label-caps text-muted">Horario</dt><dd className="mt-2">{store.hours.map((hr) => <span key={hr.days} className="block">{hr.days}: {hr.hours}{!hr.confirmed && !/confirmar/i.test(hr.hours) && <span className="text-muted"> (a confirmar)</span>}</span>)}</dd></div>
              </dl>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/nuestra-tienda" className="btn btn-primary">Conocé la tienda</Link>
              <Link href="/envios-y-retiros#retiro-en-tienda" className="btn btn-secondary">Retiro en tienda</Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9 · Servicios */}
      <section aria-labelledby="servicios" className="container-x pt-24 sm:pt-32">
        <h2 id="servicios" className="sr-only">Servicios</h2>
        <ul className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: <IconStore size={26} />, title: "Retiro en tienda", text: settings.pickup.free ? "Sin costo en Boulevard Punta Carretas." : `Costo ${formatPrice(settings.pickup.cost)}.`, href: "/envios-y-retiros#retiro-en-tienda" },
            { icon: <IconTruck size={26} />, title: "Envíos a todo el país", text: settings.shipping.freeShippingThreshold ? `Sin costo desde ${formatPrice(settings.shipping.freeShippingThreshold)}.` : "Montevideo, área metropolitana e interior.", href: "/envios-y-retiros" },
            { icon: <IconReturn size={26} />, title: "Cambios", text: `Hasta ${settings.policies.exchangeDays} días, online o en la tienda.`, href: "/cambios-y-devoluciones" },
            { icon: <IconLock size={26} />, title: "Pago seguro", text: `Hasta ${maxInstallments} cuotas sin recargo con tarjetas seleccionadas.`, href: "/preguntas-frecuentes#pagos" },
          ].map((s) => (
            <li key={s.title} className="bg-ivory">
              <Link href={s.href} className="group flex h-full flex-col gap-3 p-7 hover:bg-paper t-micro transition-colors">
                <span className="text-navy-800">{s.icon}</span>
                <span className="label-caps">{s.title}</span>
                <span className="text-[14px] text-muted">{s.text}</span>
              </Link>
            </li>
          ))}
        </ul>
        {!(settings.shipping.confirmed && settings.policies.confirmed && settings.payments.confirmed) && (
          <p className="tiny mt-3 text-muted">Condiciones comerciales de demostración, pendientes de confirmación por la marca.</p>
        )}
      </section>
      {store && <StoreJsonLd store={store} />}
    </>
  );
}

/** Datos estructurados de la tienda física (schema.org/ClothingStore). Solo datos cargados en el panel. */
function StoreJsonLd({ store }: { store: Awaited<ReturnType<typeof listLocations>>[number] }) {
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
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
