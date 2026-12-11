import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getPage, getPickupLocations, getSettings } from "@/lib/server/repositories/settings";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Prose, headingsOf } from "./Prose";
import { formatDeliveryWindow } from "@/lib/commerce/rules";
import { formatDate, formatPrice } from "@/lib/utils";

export async function infoMetadata(slug: string): Promise<Metadata> {
  const p = await getPage(slug);
  return p ? { title: p.title, description: p.summary ?? undefined, alternates: { canonical: `/${slug}` } } : {};
}

function DemoValues({ children, confirmed }: { children: ReactNode; confirmed: boolean }) {
  return (
    <section className="mt-12 border border-line bg-paper p-5 sm:p-7" aria-labelledby="valores">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="valores" className="label-caps">Valores vigentes</h2>
        {!confirmed && <span className="tag tag-demo">Propuesta · pendiente de aprobación</span>}
      </div>
      <div className="prose-rl mt-4">{children}</div>
      <p className="mt-2 text-[12.5px] text-muted">Se actualizan desde el panel de administración y son los mismos que se aplican en la compra.</p>
    </section>
  );
}

export async function InfoPage({ slug }: { slug: string }) {
  const [page, settings, locations] = await Promise.all([getPage(slug), getSettings(), getPickupLocations()]);
  if (!page) notFound();
  const toc = headingsOf(page.body);
  let extra: ReactNode = null;

  if (slug === "envios-y-retiros") {
    const loc = locations[0];
    extra = (
      <DemoValues confirmed={settings.pickup.confirmed}>
        <table>
          <thead><tr><th>Zona</th><th>Envío estándar</th><th>Envío rápido</th></tr></thead>
          <tbody>
            {settings.shipping.zones.map((z) => (
              <tr key={z.id}>
                <td>{z.name}<br /><span className="text-[12.5px] text-muted">{z.departments.includes("*") ? "Resto del país" : z.departments.join(", ")}</span></td>
                <td>{z.methods.standard.enabled ? <>{formatPrice(z.methods.standard.cost)}<br /><span className="text-[12.5px] text-muted">{formatDeliveryWindow(z.methods.standard.minDays, z.methods.standard.maxDays)}</span></> : "—"}</td>
                <td>{z.methods.express.enabled ? <>{formatPrice(z.methods.express.cost)}<br /><span className="text-[12.5px] text-muted">{formatDeliveryWindow(z.methods.express.minDays, z.methods.express.maxDays)}{z.methods.express.note ? ` · ${z.methods.express.note}` : ""}</span></> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {settings.shipping.freeShippingThreshold && <p>Envío estándar sin costo en compras desde <strong>{formatPrice(settings.shipping.freeShippingThreshold)}</strong>.</p>}
        <h3 id="retiro-valores">Retiro en tienda</h3>
        <p>{loc ? <>{loc.name}, {loc.address}. Horario: {loc.hours.map((h) => `${h.days}: ${h.hours}`).join(" · ")}{loc.hours.some((h) => !h.confirmed) && !loc.hours.some((h) => /confirmar/i.test(h.hours)) ? " (a confirmar)" : ""}.</> : "Sin tiendas habilitadas para retiro."} {settings.pickup.free ? "Sin costo." : `Costo: ${formatPrice(settings.pickup.cost)}.`} {settings.pickup.readyFromStoreText} si el producto está en la tienda; {settings.pickup.readyFromWarehouseText.toLowerCase()} si viene del depósito. Guardamos tu pedido {settings.pickup.holdDays} días.</p>
      </DemoValues>
    );
  } else if (slug === "cambios-y-devoluciones") {
    const p = settings.policies;
    extra = (
      <DemoValues confirmed={p.confirmed}>
        <table>
          <tbody>
            <tr><th scope="row">Plazo para cambios y devoluciones</th><td>{p.exchangeDays} días corridos desde la entrega o el retiro</td></tr>
            <tr><th scope="row">Derecho de arrepentimiento</th><td>{p.withdrawalDays} días corridos desde la entrega o el retiro</td></tr>
            <tr><th scope="row">Costo de envío de la devolución</th><td>{p.returnShippingPaidBy}</td></tr>
            <tr><th scope="row">Reclamos por producto con defecto</th><td>Te respondemos dentro de las {p.claimsHours} horas hábiles</td></tr>
          </tbody>
        </table>
        <p className="flex flex-wrap gap-3 not-prose"><Link href="/solicitudes" className="btn btn-secondary btn-sm !no-underline">Iniciar un cambio o devolución</Link><Link href="/arrepentimiento" className="btn btn-secondary btn-sm !no-underline">Botón de arrepentimiento</Link></p>
      </DemoValues>
    );
  } else if (slug === "preguntas-frecuentes") {
    const methods = settings.payments.methods.filter((m) => m.enabled);
    const maxFree = Math.max(1, ...methods.map((m) => m.installments?.interestFree ?? 1));
    extra = (
      <DemoValues confirmed={settings.payments.confirmed}>
        <p><strong>Medios de pago habilitados:</strong> {methods.map((m) => m.label).join(", ")}.</p>
        <p><strong>Cuotas:</strong> hasta {maxFree} cuotas sin recargo con tarjetas de crédito seleccionadas. Las cuotas con recargo dependen del emisor.</p>
        {settings.bank_promotions.items.some((b) => b.enabled) && <p><strong>Beneficios bancarios:</strong> {settings.bank_promotions.items.filter((b) => b.enabled).map((b) => `${b.bank}: ${b.description}`).join(" · ")}</p>}
      </DemoValues>
    );
  }

  return (
    <div className="container-x pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Ayuda", href: "/atencion-al-cliente" }, { label: page.title }]} />
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block" aria-label="En esta página">
          {toc.length > 2 && (
            <nav className="sticky top-32 text-[14px]">
              <p className="label-caps text-muted">En esta página</p>
              <ul className="mt-4 space-y-2.5">{toc.map((h) => <li key={h.id}><a href={`#${h.id}`} className="text-ink-soft hover:text-ink hover:underline">{h.text}</a></li>)}</ul>
            </nav>
          )}
        </aside>
        <article className="max-w-3xl lg:col-span-8">
          <h1 className="display-lg">{page.title}</h1>
          {page.summary && <p className="body-lg mt-4 text-ink-soft">{page.summary}</p>}
          {page.requires_legal_review && (
            <p className="mt-6 border border-warning/30 bg-warning-bg p-4 text-[13.5px] text-warning"><strong>Borrador sujeto a revisión legal y comercial.</strong> Este texto es una propuesta para el prototipo: no constituye la política vigente de la tienda.</p>
          )}
          <div className="mt-10"><Prose body={page.body} /></div>
          {extra}
          <p className="mt-10 text-[12.5px] text-muted">Última actualización: {formatDate(page.updated_at)}</p>
        </article>
      </div>
    </div>
  );
}
