import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { StoreFacade } from "@/components/home/StoreFacade";
import { getPickupLocations, getSettings } from "@/lib/server/repositories/settings";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Nuestra tienda · Boulevard Punta Carretas",
  description: "Polo Ralph Lauren en Boulevard Punta Carretas Shopping, Montevideo: dirección, horarios y servicios.",
  alternates: { canonical: "/nuestra-tienda" },
};

export default async function Page() {
  const [[loc], settings] = await Promise.all([getPickupLocations(), getSettings()]);
  const maps = loc ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${loc.address ?? ""} ${loc.city ?? ""} Uruguay`)}` : null;
  const o = settings.omnichannel;
  const services = [
    { title: "Retiro de compras online", text: `${settings.pickup.free ? "Sin costo" : formatPrice(settings.pickup.cost)}. ${settings.pickup.readyFromStoreText} cuando el producto está en la tienda.`, on: settings.pickup.enabled },
    { title: "Cambios de compras online", text: "Llevá la prenda con su etiqueta y el número de pedido.", on: o.exchangeInStore },
    { title: "Asesoramiento personalizado", text: "Consultá talles, combinaciones y disponibilidad con el equipo.", on: o.assistedSales },
    { title: "Disponibilidad en tienda", text: "En cada producto ves si hay stock en Punta Carretas.", on: o.storeAvailabilityOnProduct },
  ].filter((s) => s.on);
  return (
    <div className="pt-8">
      <div className="container-x"><Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Nuestra tienda" }]} /></div>
      <section className="container-x mt-8 grid items-center gap-10 lg:grid-cols-2">
        <div>
          <p className="eyebrow text-muted">Montevideo</p>
          <h1 className="display-lg mt-3">Polo Ralph Lauren en Boulevard Punta Carretas</h1>
          <p className="body-lg mt-5 text-ink-soft">Las colecciones de hombre y mujer, accesorios y los clásicos de siempre, en el nuevo sector Boulevard del shopping.</p>
          {loc && (
            <dl className="mt-8 grid gap-6 text-[15px] sm:grid-cols-2">
              <div><dt className="label-caps text-muted">Dirección</dt><dd className="mt-2">{loc.address}<br />{loc.city}</dd></div>
              <div><dt className="label-caps text-muted">Horario</dt><dd className="mt-2">{loc.hours.map((h) => <span key={h.days} className="block">{h.days}: {h.hours}{!h.confirmed && !/confirmar/i.test(h.hours) && <span className="text-muted"> (a confirmar)</span>}</span>)}</dd></div>
            </dl>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Cómo llegar<span className="sr-only"> (abre Google Maps en otra pestaña)</span></a>}
            <Link href="/envios-y-retiros#retiro-en-tienda" className="btn btn-secondary">Retiro en tienda</Link>
          </div>
        </div>
        <figure className="bg-cream">
          <StoreFacade className="w-full" title="Ilustración de la fachada de la tienda" />
          <figcaption className="px-4 py-3 text-[12px] text-muted">Ilustración de referencia. Reemplazar por fotografía oficial de la tienda.</figcaption>
        </figure>
      </section>

      <section className="container-x mt-20" aria-labelledby="servicios">
        <h2 id="servicios" className="display-sm">En la tienda</h2>
        <ul className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => <li key={s.title} className="bg-ivory p-6"><p className="font-display text-[21px] leading-tight">{s.title}</p><p className="mt-2 text-[14px] text-ink-soft">{s.text}</p></li>)}
        </ul>
        {!o.confirmed && <p className="tag tag-demo mt-4">Servicios propuestos · pendientes de aprobación</p>}
      </section>

      <section className="mt-20 grid lg:grid-cols-2" aria-label="Inspiración">
        <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[520px]"><Image src="/media/editorial/sweater-marfil.jpg" alt="Mujer con sweater de punto acanalado color marfil" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div>
        <div className="flex flex-col justify-center bg-navy-900 px-8 py-14 text-ivory sm:px-14">
          <p className="eyebrow text-ivory/70">Compra online, retirá en Punta Carretas</p>
          <p className="mt-4 font-display text-[clamp(1.8rem,3vw,2.6rem)] leading-tight">Elegí online y pasá a buscarlo cuando te quede cómodo.</p>
          <Link href="/novedades" className="btn btn-light mt-8 self-start">Ver novedades</Link>
        </div>
      </section>
    </div>
  );
}
