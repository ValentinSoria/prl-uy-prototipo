import fs from "node:fs/promises";
import path from "node:path";
import { uploadsDir } from "@/lib/server/uploads";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function GET(_req: Request, ctx: RouteContext<"/media/uploads/[file]">) {
  const { file } = await ctx.params;
  const m = /^[0-9a-f-]{36}\.(jpg|png|webp)$/.exec(file);
  if (!m) return new Response("No encontrado", { status: 404 });
  try {
    const buf = await fs.readFile(path.join(uploadsDir(), file));
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": TYPES[m[1]], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("No encontrado", { status: 404 });
  }
}
