import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentCustomer } from "@/lib/server/services/auth";
import { RegisterForm } from "@/components/account/AccountForms";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

export default async function Page(props: PageProps<"/cuenta/registro">) {
  const sp = await props.searchParams;
  const v = typeof sp.volver === "string" && sp.volver.startsWith("/") && !sp.volver.startsWith("//") ? sp.volver : "/cuenta";
  if (await currentCustomer()) redirect(v);
  return (
    <div className="container-narrow pt-12">
      <h1 className="display-md">Crear cuenta</h1>
      <p className="mt-3 text-ink-soft">¿Ya tenés cuenta? <Link href={`/cuenta/ingresar?volver=${encodeURIComponent(v)}`} className="link-text text-ink">Ingresá</Link>.</p>
      <div className="mt-8 max-w-xl"><RegisterForm volver={v} /></div>
      <p className="mt-8 max-w-xl text-[12.5px] text-muted">Tratamos tus datos según la Ley 18.331 de Protección de Datos Personales. Podés ejercer tus derechos de acceso, rectificación, actualización y supresión desde <Link href="/contacto?motivo=datos" className="link-text">Contacto</Link>.</p>
    </div>
  );
}
