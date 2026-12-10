import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/account/AccountForms";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function Page() {
  return (
    <div className="container-narrow pt-12">
      <h1 className="display-md">Recuperar contraseña</h1>
      <p className="mt-3 max-w-lg text-ink-soft">Ingresá el correo de tu cuenta y te enviamos un enlace para crear una contraseña nueva.</p>
      <div className="mt-8 max-w-lg"><ForgotForm demo={process.env.DEMO_MODE !== "false"} /></div>
      <p className="mt-8 text-[14px]"><Link href="/cuenta/ingresar" className="link-text">Volver a Ingresar</Link></p>
    </div>
  );
}
