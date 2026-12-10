import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/account/AccountForms";

export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false }, referrer: "no-referrer" };

export default async function Page(props: PageProps<"/cuenta/restablecer">) {
  const sp = await props.searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  return (
    <div className="container-narrow pt-12">
      <h1 className="display-md">Nueva contraseña</h1>
      {token ? (
        <div className="mt-8 max-w-lg"><ResetForm token={token} /></div>
      ) : (
        <p className="mt-4 text-ink-soft">El enlace no es válido. <Link href="/cuenta/recuperar" className="link-text text-ink">Pedí uno nuevo</Link>.</p>
      )}
    </div>
  );
}
