import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { IconMail, IconReturn, IconRuler, IconSearch, IconStore, IconTruck, IconInfo, IconAlert } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Atención al cliente", description: "Pedidos, envíos, retiros, cambios y contacto.", alternates: { canonical: "/atencion-al-cliente" } };

const CARDS = [
  { href: "/pedidos/seguimiento", icon: IconSearch, title: "Seguimiento de pedido", text: "Con el número de pedido y tu correo, sin necesidad de cuenta." },
  { href: "/envios-y-retiros", icon: IconTruck, title: "Envíos y retiros", text: "Zonas, costos, plazos y retiro en Boulevard Punta Carretas." },
  { href: "/cambios-y-devoluciones", icon: IconReturn, title: "Cambios y devoluciones", text: "Plazos, condiciones y cómo iniciar un cambio online o en la tienda." },
  { href: "/guia-de-talles", icon: IconRuler, title: "Guía de talles", text: "Cómo medir y equivalencias por tipo de prenda." },
  { href: "/preguntas-frecuentes", icon: IconInfo, title: "Preguntas frecuentes", text: "Pagos, cuotas, facturación con RUT y más." },
  { href: "/nuestra-tienda", icon: IconStore, title: "Nuestra tienda", text: "Dirección, horarios y servicios en Punta Carretas." },
  { href: "/contacto", icon: IconMail, title: "Contacto", text: "Escribinos y te respondemos por correo." },
  { href: "/arrepentimiento", icon: IconAlert, title: "Botón de arrepentimiento", text: "Desistí de una compra online dentro del plazo legal." },
];

export default function Page() {
  return (
    <div className="container-x pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Atención al cliente" }]} />
      <h1 className="display-lg mt-8">Atención al cliente</h1>
      <p className="body-lg mt-4 max-w-2xl text-ink-soft">Todo lo que necesitás antes y después de tu compra.</p>
      <ul className="mt-10 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map(({ href, icon: Icon, title, text }) => (
          <li key={href} className="bg-ivory">
            <Link href={href} className="group flex h-full flex-col p-6 transition-colors hover:bg-paper">
              <Icon size={24} className="text-navy-800" />
              <span className="mt-5 font-display text-[22px] leading-tight">{title}</span>
              <span className="mt-2 text-[14px] text-ink-soft">{text}</span>
              <span className="mt-auto pt-5 text-[12px] font-semibold uppercase tracking-[0.12em] group-hover:underline">Ver</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
