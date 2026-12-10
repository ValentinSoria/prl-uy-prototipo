import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { accessPassword, safeReturn } from "@/lib/access";
import { AccessForm } from "./AccessForm";

export const metadata: Metadata = { title: "Acceso al prototipo", robots: { index: false, follow: false } };

export default async function Page(props: PageProps<"/acceso">) {
  const sp = await props.searchParams;
  const volver = safeReturn(typeof sp.volver === "string" ? sp.volver : "/");
  if (!accessPassword()) redirect(volver);
  return (
    <main id="contenido" className="grid min-h-dvh place-items-center bg-cream px-5 py-12">
      <div className="w-full max-w-sm border border-line bg-ivory p-8">
        <p className="font-display text-[18px] tracking-[0.18em] text-navy-900">POLO RALPH LAUREN</p>
        <h1 className="mt-6 font-display text-[28px] leading-tight">Prototipo de tienda online</h1>
        <p className="mt-2 text-[14px] text-muted">Acceso privado. Ingresá la contraseña que te compartieron.</p>
        <AccessForm volver={volver} />
        <p className="mt-6 border-t border-line pt-4 text-[12px] leading-relaxed text-muted">
          Propuesta comercial en desarrollo. No es la tienda oficial de Polo Ralph Lauren ni procesa pagos reales.
        </p>
      </div>
    </main>
  );
}
