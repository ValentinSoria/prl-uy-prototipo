import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ContactForm } from "@/components/forms/ServiceForms";
import { getSettings, getPickupLocations } from "@/lib/server/repositories/settings";

export const metadata: Metadata = { title: "Contacto", description: "Escribinos por pedidos, productos, cambios o la tienda de Boulevard Punta Carretas.", alternates: { canonical: "/contacto" } };

export default async function Page(props: PageProps<"/contacto">) {
  const [sp, settings, [loc]] = await Promise.all([props.searchParams, getSettings(), getPickupLocations()]);
  const c = settings.store_contact;
  return (
    <div className="container-x pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Ayuda", href: "/atencion-al-cliente" }, { label: "Contacto" }]} />
      <div className="mt-8 grid gap-12 lg:grid-cols-12">
        <section className="lg:col-span-7" aria-labelledby="t">
          <h1 id="t" className="display-lg">Contacto</h1>
          <p className="body-lg mt-4 text-ink-soft">Contanos en qué te podemos ayudar. Si es por un pedido, sumá el número para responderte más rápido.</p>
          <ContactForm initialTopic={typeof sp.motivo === "string" ? sp.motivo : ""} initialOrder={typeof sp.pedido === "string" ? sp.pedido : ""} />
        </section>
        <aside className="lg:col-span-4 lg:col-start-9" aria-label="Otros canales">
          <div className="border border-line bg-paper p-6 text-[14px]">
            <p className="label-caps">La tienda</p>
            {loc && <p className="mt-3">{loc.name}<br /><span className="text-ink-soft">{loc.address}</span></p>}
            {loc && <p className="mt-3 text-ink-soft">{loc.hours.map((h) => <span key={h.days} className="block">{h.days}: {h.hours}</span>)}</p>}
            <p className="label-caps mt-6">Canales directos</p>
            {c.email || c.phone || c.whatsapp ? (
              <ul className="mt-3 space-y-1">
                {c.email && <li><a className="link-text" href={`mailto:${c.email}`}>{c.email}</a></li>}
                {c.phone && <li>Teléfono: {c.phone}</li>}
                {c.whatsapp && <li>WhatsApp: {c.whatsapp}</li>}
              </ul>
            ) : (
              <p className="mt-3 text-ink-soft">Correo, teléfono y WhatsApp de la tienda <span className="tag tag-demo">a confirmar</span>. Se cargan desde el panel cuando la marca los confirme.</p>
            )}
            <p className="mt-6"><Link href="/preguntas-frecuentes" className="link-text">Preguntas frecuentes</Link></p>
          </div>
        </aside>
      </div>
    </div>
  );
}
