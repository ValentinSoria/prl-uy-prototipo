import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, accessPassword, hasAccess } from "@/lib/access";

/**
 * 1) Contraseña de acceso a la demo (si DEMO_ACCESS_PASSWORD está definida): sin la
 *    cookie de acceso se muestra la pantalla de ingreso; las API responden 401.
 * 2) Filtro temprano del panel: sin cookie de sesión de administración se redirige
 *    al ingreso. La verificación real (firma, usuario activo, rol) se hace en el
 *    servidor en cada página y acción del panel.
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  const password = accessPassword();
  if (password && pathname !== "/acceso" && !(await hasAccess(req.cookies.get(ACCESS_COOKIE)?.value, password))) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Acceso restringido." }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/acceso";
    url.search = pathname === "/" && !search ? "" : `?volver=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname === "/admin/ingresar") return NextResponse.next();
    if (!req.cookies.get("prl_admin")?.value) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/ingresar";
      url.search = pathname !== "/admin" ? `?volver=${encodeURIComponent(pathname)}` : "";
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

// Fuera del filtro: archivos de Next, imágenes (/media: fotos editoriales, ilustraciones y
// subidas; las usa el optimizador de imágenes sin cookies), salud, webhooks y cron.
export const config = {
  matcher: ["/((?!_next/static|_next/image|media/|favicon\\.ico|api/health|api/webhooks|api/cron).*)"],
};
