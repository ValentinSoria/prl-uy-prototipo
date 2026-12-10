import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/server/services/auth";
import { AdminLoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Panel · Ingresar", robots: { index: false, follow: false } };

export default async function Page(props: PageProps<"/admin/ingresar">) {
  const sp = await props.searchParams;
  const volver = typeof sp.volver === "string" ? sp.volver : "/admin";
  if (await currentAdmin()) redirect(volver.startsWith("/admin") ? volver : "/admin");
  return (
    <main className="grid min-h-dvh place-items-center bg-cream px-5 py-12">
      <div className="w-full max-w-sm border border-line bg-ivory p-8">
        <p className="font-display text-[18px] tracking-[0.18em]">POLO RALPH LAUREN</p>
        <h1 className="mt-6 font-display text-[28px]">Panel de gestión</h1>
        <p className="mt-1 text-[13px] text-muted">Prototipo · acceso restringido al equipo.</p>
        <AdminLoginForm volver={volver} />
        {process.env.DEMO_MODE !== "false" && (
          <p className="mt-6 border-t border-line pt-4 text-[12px] text-muted">Demo: usuarios <code>admin@demo.local</code>, <code>gerencia@demo.local</code> y <code>tienda@demo.local</code>. La contraseña se define con <code>ADMIN_SEED_PASSWORD</code> (ver README).</p>
        )}
      </div>
    </main>
  );
}
