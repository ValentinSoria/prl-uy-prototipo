import type { Metadata } from "next";
import Link from "next/link";
import { AccountShell, requireCustomer } from "@/components/account/AccountShell";
import { PasswordForm, ProfileForm } from "@/components/account/AccountForms";

export const metadata: Metadata = { title: "Datos y preferencias", robots: { index: false } };

export default async function Page() {
  const c = await requireCustomer("/cuenta/datos");
  return (
    <AccountShell active="/cuenta/datos" title="Datos y preferencias" crumb="Datos y preferencias">
      <section className="mt-8 max-w-2xl" aria-label="Datos personales">
        <ProfileForm customer={{ firstName: c.first_name ?? "", lastName: c.last_name ?? "", phone: c.phone ?? "", email: c.email, marketingOptIn: c.marketing_opt_in }} />
      </section>
      <section className="mt-12 border-t border-line pt-10" aria-labelledby="pw">
        <h2 id="pw" className="label-caps mb-6">Contraseña</h2>
        <PasswordForm />
      </section>
      <section className="mt-12 border-t border-line pt-10 text-[14px] text-ink-soft" aria-labelledby="dp">
        <h2 id="dp" className="label-caps mb-3 text-ink">Tus datos personales</h2>
        <p className="max-w-2xl">Podés pedir acceso, rectificación, actualización o supresión de tus datos (Ley 18.331). <Link href="/contacto?motivo=datos" className="link-text text-ink">Hacé tu solicitud</Link> y la respondemos dentro de los plazos legales. Detalle en la <Link href="/privacidad" className="link-text text-ink">política de privacidad</Link>.</p>
      </section>
    </AccountShell>
  );
}
