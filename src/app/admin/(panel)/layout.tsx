import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { can, currentAdmin, ROLE_LABEL, type Permission } from "@/lib/server/services/auth";
import { q1 } from "@/lib/server/db/client";
import { AdminNav, type NavGroup } from "@/components/admin/AdminNav";
import { adminLogoutAction } from "../actions";

export const metadata: Metadata = { title: { default: "Panel", template: "%s · Panel" }, robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/ingresar");
  const counts = await q1<{ toprep: number; ready: number; returns: number; messages: number; pending: number }>(`select
    (select count(*)::int from orders where status in ('paid','preparing')) as toprep,
    (select count(*)::int from orders where status = 'ready_for_pickup') as ready,
    (select count(*)::int from return_requests where status in ('requested','approved','received')) as returns,
    (select count(*)::int from contact_messages where status = 'new') as messages,
    (select count(*)::int from orders where status = 'pending_payment') as pending`);
  const all: (NavGroup["items"][number] & { perm: Permission; group: string })[] = [
    { group: "Operación", href: "/admin", label: "Resumen", perm: "dashboard" },
    { group: "Operación", href: "/admin/pedidos", label: "Pedidos", perm: "orders", badge: counts?.toprep },
    { group: "Operación", href: "/admin/retiros", label: "Retiros en tienda", perm: "pickups", badge: counts?.ready },
    { group: "Operación", href: "/admin/devoluciones", label: "Cambios y devoluciones", perm: "returns", badge: counts?.returns },
    { group: "Operación", href: "/admin/consultas", label: "Consultas", perm: "orders", badge: counts?.messages },
    { group: "Catálogo", href: "/admin/productos", label: "Productos", perm: "products" },
    { group: "Catálogo", href: "/admin/inventario", label: "Inventario", perm: "inventory" },
    { group: "Catálogo", href: "/admin/importar", label: "Importar y exportar", perm: "import" },
    { group: "Tienda online", href: "/admin/contenido", label: "Contenido de inicio", perm: "content" },
    { group: "Tienda online", href: "/admin/paginas", label: "Páginas informativas", perm: "content" },
    { group: "Tienda online", href: "/admin/promociones", label: "Códigos de descuento", perm: "settings" },
    { group: "Configuración", href: "/admin/configuracion", label: "Pagos, envíos y políticas", perm: "settings" },
    { group: "Configuración", href: "/admin/locales", label: "Tienda y depósito", perm: "settings" },
    { group: "Configuración", href: "/admin/usuarios", label: "Usuarios y roles", perm: "users" },
    { group: "Configuración", href: "/admin/correos", label: "Correos enviados", perm: "emails" },
    { group: "Configuración", href: "/admin/auditoria", label: "Auditoría", perm: "users" },
  ];
  const groups: NavGroup[] = [];
  for (const i of all.filter((x) => can(admin, x.perm))) {
    let g = groups.find((x) => x.label === i.group);
    if (!g) groups.push((g = { label: i.group, items: [] }));
    g.items.push({ href: i.href, label: i.label, badge: i.badge });
  }
  return (
    <div className="min-h-dvh bg-ivory text-ink">
      <div className="flex min-h-9 items-center justify-center bg-warning-bg px-4 py-1.5 text-center text-[12.5px] text-warning">
        Prototipo · panel con datos de demostración · pagos en modo de prueba
      </div>
      <div className="flex">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto border-r border-line bg-paper px-3 py-6 lg:block">
          <Link href="/admin" className="block px-3 font-display text-[15px] tracking-[0.16em]">POLO RALPH LAUREN</Link>
          <p className="px-3 text-[11px] uppercase tracking-[0.14em] text-muted">Panel de gestión</p>
          <div className="mt-8"><AdminNav groups={groups} /></div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper px-5 py-3 lg:px-8">
            <details className="lg:hidden">
              <summary className="cursor-pointer text-[14px] font-medium">Menú</summary>
              <div className="absolute left-0 right-0 z-30 mt-3 border-b border-line bg-paper p-4 shadow-sm"><AdminNav groups={groups} /></div>
            </details>
            <p className="text-[13px] text-muted">{counts?.pending ? `${counts.pending} pedido(s) esperando pago` : " "}</p>
            <div className="flex items-center gap-4 text-[13px]">
              <span><strong className="font-semibold">{admin.name}</strong> <span className="text-muted">· {ROLE_LABEL[admin.role]}</span></span>
              <Link href="/admin/cuenta" className="link-text">Mi contraseña</Link>
              <Link href="/" target="_blank" className="link-text">Ver tienda</Link>
              <form action={adminLogoutAction}><button type="submit" className="link-text">Salir</button></form>
            </div>
          </header>
          <main id="contenido" className="px-5 py-8 lg:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
