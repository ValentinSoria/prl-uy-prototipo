import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ReturnRequestForm } from "@/components/forms/ServiceForms";
import { OrderLookupForm } from "@/components/account/OrderLookupForm";
import { getOrderByToken, getOrderDetail } from "@/lib/server/services/orders";
import { getSettings } from "@/lib/server/repositories/settings";

export const metadata: Metadata = { title: "Cambios y devoluciones · Solicitud", robots: { index: false } };

export default async function Page(props: PageProps<"/solicitudes">) {
  const [sp, settings] = await Promise.all([props.searchParams, getSettings()]);
  const token = typeof sp.t === "string" ? sp.t : "";
  const order = token ? await getOrderByToken(token) : null;
  const items = order ? (await getOrderDetail(order.id)).items : [];
  const eligible = order && ["delivered", "picked_up"].includes(order.status);
  return (
    <div className="container-narrow pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Cambios y devoluciones", href: "/cambios-y-devoluciones" }, { label: "Solicitud" }]} />
      <h1 className="display-lg mt-8">Solicitar un cambio o una devolución</h1>
      <p className="body-lg mt-4 text-ink-soft">Tenés {settings.policies.exchangeDays} días desde que recibiste o retiraste tu pedido. También podés cambiar directamente en la tienda de Boulevard Punta Carretas con tu número de pedido.</p>
      {!order ? (
        <>
          {token && <p className="mt-6 text-[14px] text-error" role="alert">El enlace no es válido. Buscá tu pedido con el número y el correo.</p>}
          <OrderLookupForm next="solicitudes" cta="Continuar" />
        </>
      ) : !eligible ? (
        <div className="mt-8 border border-line bg-paper p-6 text-[14.5px]">
          <p>El pedido <strong>{order.number}</strong> todavía no fue entregado o retirado. Vas a poder pedir un cambio cuando lo recibas.</p>
          <p className="mt-3 text-ink-soft">Si querés desistir de la compra, usá el <Link href={`/arrepentimiento?pedido=${order.number}`} className="link-text text-ink">Botón de arrepentimiento</Link>.</p>
        </div>
      ) : (
        <>
          <p className="mt-6 text-[14px] text-muted">Pedido {order.number}</p>
          <ReturnRequestForm orderNumber={order.number} email={order.email} items={items.map((i) => ({ id: i.id, name: i.name, color: i.color_name, size: i.size, qty: i.qty, image: i.image }))} />
        </>
      )}
    </div>
  );
}
