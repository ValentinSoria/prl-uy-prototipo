import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { WithdrawalForm } from "@/components/forms/ServiceForms";
import { getSettings } from "@/lib/server/repositories/settings";

export const metadata: Metadata = { title: "Botón de arrepentimiento", description: "Ejercé tu derecho de arrepentimiento sobre una compra online.", alternates: { canonical: "/arrepentimiento" } };

export default async function Page(props: PageProps<"/arrepentimiento">) {
  const [sp, settings] = await Promise.all([props.searchParams, getSettings()]);
  return (
    <div className="container-narrow pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Botón de arrepentimiento" }]} />
      <h1 className="display-lg mt-8">Botón de arrepentimiento</h1>
      <p className="body-lg mt-4 text-ink-soft">Si compraste online, podés arrepentirte de la compra dentro del plazo legal sin indicar el motivo. No necesitás tener cuenta.</p>
      {!settings.policies.confirmed && (
        <p className="mt-6 border border-warning/30 bg-warning-bg p-4 text-[13.5px] text-warning">Prototipo: el plazo y el procedimiento deben validarse con asesoría legal según la Ley 17.250 y sus modificaciones. Ver <Link href="/cambios-y-devoluciones#derecho-de-arrepentimiento" className="underline">Cambios y devoluciones</Link>.</p>
      )}
      <WithdrawalForm initialOrder={typeof sp.pedido === "string" ? sp.pedido : ""} days={settings.policies.withdrawalDays} />
    </div>
  );
}
