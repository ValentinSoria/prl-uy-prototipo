import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { currentCustomer, type CustomerRow } from "@/lib/server/services/auth";
import { logoutAction } from "@/app/(store)/cuenta/actions";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { cx } from "@/lib/utils";

const NAV = [
  { href: "/cuenta", label: "Resumen" },
  { href: "/cuenta/pedidos", label: "Pedidos" },
  { href: "/cuenta/direcciones", label: "Direcciones" },
  { href: "/cuenta/datos", label: "Datos y preferencias" },
  { href: "/favoritos", label: "Favoritos" },
];

export async function requireCustomer(path: string): Promise<CustomerRow> {
  const c = await currentCustomer();
  if (!c) redirect(`/cuenta/ingresar?volver=${encodeURIComponent(path)}`);
  return c;
}

export function AccountShell({ active, title, crumb, children }: { active: string; title: string; crumb?: string; children: ReactNode }) {
  return (
    <div className="container-x pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, ...(crumb ? [{ label: "Mi cuenta", href: "/cuenta" }, { label: crumb }] : [{ label: "Mi cuenta" }])]} />
      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <nav aria-label="Mi cuenta" className="lg:col-span-3">
          <ul className="flex gap-6 overflow-x-auto border-b border-line pb-3 text-[14px] lg:flex-col lg:gap-3 lg:border-b-0 lg:pb-0">
            {NAV.map((n) => (
              <li key={n.href} className="shrink-0">
                <Link href={n.href} aria-current={active === n.href ? "page" : undefined} className={cx("hover:text-ink", active === n.href ? "font-semibold text-ink underline underline-offset-[6px]" : "text-ink-soft")}>{n.label}</Link>
              </li>
            ))}
            <li className="shrink-0 lg:mt-4 lg:border-t lg:border-line lg:pt-4">
              <form action={logoutAction}><button type="submit" className="text-ink-soft underline-offset-4 hover:underline">Cerrar sesión</button></form>
            </li>
          </ul>
        </nav>
        <div className="lg:col-span-9">
          <h1 className="display-md">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
