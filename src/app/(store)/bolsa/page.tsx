import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { BagView } from "@/components/cart/BagView";
import { getSettings } from "@/lib/server/repositories/settings";

export const metadata: Metadata = { title: "Bolsa de compras", robots: { index: false } };

export default async function Page() {
  const settings = await getSettings();
  return (
    <div className="container-x pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Bolsa" }]} />
      <h1 className="display-lg mt-8">Tu bolsa</h1>
      <BagView payments={settings.payments.methods.filter((m) => m.enabled).map((m) => m.label)} />
    </div>
  );
}
