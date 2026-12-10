import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentCustomer } from "@/lib/server/services/auth";
import { LoginForm } from "@/components/account/AccountForms";

export const metadata: Metadata = { title: "Ingresar", robots: { index: false } };

function safe(v: unknown) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/cuenta";
}

export default async function Page(props: PageProps<"/cuenta/ingresar">) {
  const sp = await props.searchParams;
  const volver = safe(sp.volver);
  if (await currentCustomer()) redirect(volver);
  return (
    <div className="container-x grid gap-14 pt-12 lg:grid-cols-12">
      <section className="lg:col-span-5" aria-labelledby="ingresar">
        <h1 id="ingresar" className="display-md">Ingresar</h1>
        <p className="mt-3 text-ink-soft">Accedé a tus pedidos, direcciones y favoritos.</p>
        <div className="mt-8"><LoginForm volver={volver} /></div>
      </section>
      <section className="border-t border-line pt-10 lg:col-span-5 lg:col-start-8 lg:border-l lg:border-t-0 lg:pl-14 lg:pt-0" aria-labelledby="nueva">
        <h2 id="nueva" className="font-display text-[28px] leading-tight">¿Primera vez?</h2>
        <p className="mt-3 text-ink-soft">Con una cuenta guardás direcciones y favoritos, seguís tus pedidos y pedís cambios sin volver a cargar tus datos.</p>
        <Link href={`/cuenta/registro${volver !== "/cuenta" ? `?volver=${encodeURIComponent(volver)}` : ""}`} className="btn btn-secondary mt-6">Crear cuenta</Link>
        <p className="mt-10 text-[14px] text-ink-soft">No necesitás cuenta para comprar. Si compraste como invitado, podés <Link href="/pedidos/seguimiento" className="link-text text-ink">seguir tu pedido</Link> con el número y tu correo.</p>
      </section>
    </div>
  );
}
