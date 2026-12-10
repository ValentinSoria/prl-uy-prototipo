import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { providerReadiness } from "@/lib/server/integrations/payments/providers";

export const metadata: Metadata = { title: "Acerca del prototipo", robots: { index: false, follow: false } };

const LEVELS: { level: string; title: string; items: string[] }[] = [
  { level: "A", title: "Implementado y funcionando", items: [
    "Catálogo con filtros combinables, orden, búsqueda predictiva, URLs compartibles y estados vacíos.",
    "Ficha de producto con variantes, disponibilidad por talle y color, guía de talles, zoom y aviso de reposición.",
    "Bolsa persistente, guardado para más tarde, favoritos, código de descuento y revalidación de precios y stock en el servidor.",
    "Checkout como invitado o con cuenta: contacto, entrega (envío o retiro), facturación con RUT, pago, revisión y confirmación.",
    "Reserva de stock con vencimiento, prevención de sobreventa e idempotencia en la creación de pedidos y en los webhooks.",
    "Retiro en tienda con código, cuenta de cliente, seguimiento de invitados, cambios, devoluciones y botón de arrepentimiento.",
    "Panel de administración con roles: pedidos, retiros, inventario, productos, contenido y configuración comercial.",
  ] },
  { level: "B", title: "Funciona en modo de prueba (sandbox)", items: [
    "Pasarela de pagos simulada: aprobado, rechazado, cancelado y pago en efectivo con código (Abitab/Redpagos), con webhook firmado.",
    "Correos transaccionales: se generan y se guardan en una bandeja de salida visible en el panel; no se envían.",
    "Catálogo, precios, stock, pedidos y métricas: datos de demostración, identificados como tales.",
  ] },
  { level: "C", title: "Pendiente de integración o aprobación", items: [
    "Credenciales reales de la pasarela (adaptador de Mercado Pago preparado, sin probar contra la API).",
    "Facturación electrónica (CFE) con un proveedor habilitado por DGI.",
    "Operadores logísticos y tarifas reales; ERP o sistema de stock de la tienda.",
    "Fotografía oficial de producto y campañas, textos legales revisados y políticas comerciales aprobadas.",
  ] },
];

export default function Page() {
  const providers = providerReadiness();
  return (
    <div className="container-narrow pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Acerca del prototipo" }]} />
      <h1 className="display-lg mt-8">Acerca del prototipo</h1>
      <p className="body-lg mt-5 text-ink-soft">Este sitio es un <strong className="text-ink">prototipo comercial privado</strong>, preparado como propuesta para la tienda de Polo Ralph Lauren en Boulevard Punta Carretas. No es la tienda oficial, no está autorizado por Ralph Lauren Corporation y no procesa cobros reales. Los buscadores no lo indexan.</p>
      {LEVELS.map((l) => (
        <section key={l.level} className="mt-12" aria-labelledby={`n-${l.level}`}>
          <h2 id={`n-${l.level}`} className="flex items-baseline gap-3"><span className="font-display text-[40px] leading-none">{l.level}</span><span className="label-caps">{l.title}</span></h2>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-[15px] text-ink-soft">{l.items.map((i) => <li key={i}>{i}</li>)}</ul>
        </section>
      ))}
      <section className="mt-12 border-t border-line pt-10" aria-labelledby="estado">
        <h2 id="estado" className="label-caps">Estado de los proveedores de pago</h2>
        <ul className="mt-4 space-y-2 text-[14px]">{providers.map((p) => <li key={p.id}><strong>{p.label}</strong> · {p.status}</li>)}</ul>
      </section>
      <section className="mt-12 border-t border-line pt-10 text-[14px] text-ink-soft" aria-labelledby="recursos">
        <h2 id="recursos" className="label-caps text-ink">Recursos visuales</h2>
        <p className="mt-4">Fotografías editoriales de Pexels (licencia libre, sin productos de la marca). Las imágenes de producto son ilustraciones vectoriales genéricas generadas para el prototipo: no representan productos reales. Tipografías Libre Caslon y Hanken Grotesk (SIL Open Font License).</p>
        <p className="mt-4">Más información en <Link href="/atencion-al-cliente" className="link-text text-ink">Atención al cliente</Link>.</p>
      </section>
    </div>
  );
}
