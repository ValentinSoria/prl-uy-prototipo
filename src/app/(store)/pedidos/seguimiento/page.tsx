import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { OrderLookupForm } from "@/components/account/OrderLookupForm";

export const metadata: Metadata = { title: "Seguimiento de pedido", alternates: { canonical: "/pedidos/seguimiento" } };

export default async function Page(props: PageProps<"/pedidos/seguimiento">) {
  const sp = await props.searchParams;
  return (
    <div className="container-narrow pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Seguimiento de pedido" }]} />
      <h1 className="display-lg mt-8">Seguimiento de pedido</h1>
      <p className="body-lg mt-4 text-ink-soft">Ingresá el número de pedido y el correo que usaste en la compra. No necesitás tener cuenta.</p>
      <OrderLookupForm initialNumber={typeof sp.pedido === "string" ? sp.pedido : ""} />
    </div>
  );
}
