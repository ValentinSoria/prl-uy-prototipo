import Link from "next/link";
import { NewsletterForm } from "./NewsletterForm";
import { CookieSettingsLink } from "./Chrome";

const COLS = [
  { title: "Ayuda", links: [
    { label: "Atención al cliente", href: "/atencion-al-cliente" },
    { label: "Seguimiento de pedido", href: "/pedidos/seguimiento" },
    { label: "Envíos y retiros", href: "/envios-y-retiros" },
    { label: "Cambios y devoluciones", href: "/cambios-y-devoluciones" },
    { label: "Preguntas frecuentes", href: "/preguntas-frecuentes" },
    { label: "Contacto", href: "/contacto" },
  ] },
  { title: "La tienda", links: [
    { label: "Nuestra tienda", href: "/nuestra-tienda" },
    { label: "Historia de la marca", href: "/historia" },
    { label: "Guía de talles", href: "/guia-de-talles" },
    { label: "Mi cuenta", href: "/cuenta" },
    { label: "Favoritos", href: "/favoritos" },
  ] },
  { title: "Legal", links: [
    { label: "Términos y condiciones", href: "/terminos" },
    { label: "Política de privacidad", href: "/privacidad" },
    { label: "Acerca del prototipo", href: "/prototipo" },
  ] },
];

export function Footer({ payments }: { payments: string[] }) {
  return (
    <footer className="mt-24 bg-navy-950 text-ivory on-dark">
      <div className="container-x grid gap-14 pb-14 pt-20 lg:grid-cols-12 lg:pb-16 lg:pt-28">
        <div className="lg:col-span-5">
          <p className="font-display text-[clamp(1.9rem,1.4rem+1.4vw,2.9rem)] leading-[1.05]">Novedades de Polo Ralph Lauren <em className="font-serif">Uruguay</em></p>
          <p className="mt-3 max-w-sm text-[14px] text-navy-100/85">Colecciones, eventos en la tienda y lanzamientos. Solo con tu consentimiento.</p>
          <div className="mt-6 max-w-md"><NewsletterForm tone="dark" /></div>
        </div>
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-7 lg:col-start-6">
          {COLS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="eyebrow text-navy-100/60">{c.title}</p>
              <ul className="mt-5 space-y-3 text-[14.5px]">
                {c.links.map((l) => <li key={l.href}><Link href={l.href} className="link-underline">{l.label}</Link></li>)}
                {c.title === "Legal" && <li><CookieSettingsLink className="link-underline text-left" /></li>}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      {/* Firma tipográfica: ocupa el ancho exacto del contenedor */}
      <div className="container-x pb-10" aria-hidden>
        <svg viewBox="0 0 1000 92" className="block w-full text-ivory/90" data-reveal="fade">
          <text x="2" y="80" textLength="996" lengthAdjust="spacing" fill="currentColor" style={{ fontFamily: "var(--font-display), Georgia, serif", fontSize: 92, letterSpacing: "0.04em" }}>POLO RALPH LAUREN</text>
        </svg>
      </div>

      <div className="border-t border-ivory/15">
        <div className="container-x flex flex-col gap-6 py-8 lg:flex-row lg:items-center lg:justify-between">
          <Link href="/arrepentimiento" className="inline-flex w-fit items-center border border-ivory/70 px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[0.12em] hover:bg-ivory hover:text-navy-900 t-micro transition-colors">
            Botón de arrepentimiento
          </Link>
          <p className="text-[12.5px] text-navy-100/80">
            Medios de pago (en prueba): {payments.join(" · ")}
          </p>
        </div>
      </div>

      <div className="border-t border-ivory/15">
        <div className="container-x space-y-2 py-6 text-[12px] leading-relaxed text-navy-100/70">
          <p>Polo Ralph Lauren · Boulevard Punta Carretas Shopping, José Ellauri 350, Local B-1, Montevideo.</p>
          <p>
            Prototipo comercial privado presentado a modo de propuesta. No es la tienda oficial ni está autorizado por Ralph Lauren Corporation.
            Polo Ralph Lauren es una marca registrada de su titular. Precios, stock, plazos y condiciones son datos de demostración.
          </p>
        </div>
      </div>
    </footer>
  );
}
