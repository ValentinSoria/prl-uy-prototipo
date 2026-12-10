import { NextResponse, type NextRequest } from "next/server";

/**
 * Filtro temprano del panel: sin cookie de sesión de administración se
 * redirige al ingreso. La verificación real (firma, usuario activo, rol)
 * se hace en el servidor en cada página y acción del panel.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/ingresar") return NextResponse.next();
  if (!req.cookies.get("prl_admin")?.value) {
    const url = req.nextUrl.clone();
    url.pathname = "/admin/ingresar";
    url.search = pathname !== "/admin" ? `?volver=${encodeURIComponent(pathname)}` : "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
