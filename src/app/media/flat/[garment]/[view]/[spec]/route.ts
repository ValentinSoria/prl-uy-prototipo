import { parseFlatSpec, renderFlat } from "@/lib/media/flats";

/** Ilustraciones técnicas de producto (SVG). Parámetros validados contra listas cerradas. `?fondo=no` la entrega sin fondo. */
export async function GET(req: Request, ctx: RouteContext<"/media/flat/[garment]/[view]/[spec]">) {
  const { garment, view, spec } = await ctx.params;
  const parsed = parseFlatSpec(garment, view, spec);
  if (!parsed) return new Response("Not found", { status: 404 });
  const transparent = new URL(req.url).searchParams.get("fondo") === "no";
  return new Response(renderFlat(parsed, { transparent }), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
