import { readUpload } from "@/lib/server/uploads";

export async function GET(_req: Request, ctx: RouteContext<"/media/uploads/[file]">) {
  const { file } = await ctx.params;
  const img = await readUpload(file);
  if (!img) return new Response("No encontrado", { status: 404 });
  return new Response(img.data, {
    headers: { "Content-Type": img.mime, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
