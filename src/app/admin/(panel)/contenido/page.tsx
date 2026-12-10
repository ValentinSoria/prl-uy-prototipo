import type { Metadata } from "next";
import { DEFAULT_CONTENT, type Content } from "@/data/defaults";
import { requireAdmin } from "@/lib/server/admin";
import { q } from "@/lib/server/db/client";
import { getContent } from "@/lib/server/repositories/settings";
import { mediaLibrary, mergeDefaults, versionOf } from "@/lib/server/structured";
import { Flash, PageHeader } from "@/components/admin/ui";
import { MediaDatalist, StructuredFields } from "@/components/admin/StructuredFields";
import { CONTENT_HINTS, CONTENT_SECTIONS } from "@/components/admin/structured-hints";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { formatDateTime } from "@/lib/utils";
import { resetContentAction, saveContentAction } from "./actions";

export const metadata: Metadata = { title: "Contenido de inicio" };

export default async function Page({ searchParams }: PageProps<"/admin/contenido">) {
  await requireAdmin("content", "/admin/contenido");
  const sp = await searchParams;
  const open = typeof sp.seccion === "string" ? sp.seccion : null;
  const [content, meta, media, products] = await Promise.all([
    getContent(),
    q<{ key: string; updated_at: string; updated_by: string | null }>("select key, updated_at, updated_by from content_blocks"),
    mediaLibrary(),
    q<{ id: string; name: string }>("select id, name from products"),
  ]);
  const names = Object.fromEntries(products.map((p) => [p.id, p.name]));
  const metaBy = new Map(meta.map((m) => [m.key, m]));
  return (
    <div className="max-w-5xl">
      <PageHeader title="Contenido de inicio" description="Textos, imágenes, enlaces y selecciones de productos de la página de inicio y la barra de anuncios. Los cambios se publican al guardar."
        actions={<a href="/" target="_blank" rel="noopener" className="btn btn-secondary btn-sm">Ver inicio</a>} />
      {!open && <Flash sp={sp} />}
      <MediaDatalist items={media} />
      <p className="mb-6 text-[13px] text-muted">Las imágenes deben estar licenciadas para su uso. Elegí una de la biblioteca (al escribir aparecen las opciones) o subí fotos desde la ficha de un producto.</p>
      <div className="grid gap-3">
        {CONTENT_SECTIONS.map((s) => {
          const key = s.key as keyof Content;
          const value = mergeDefaults(DEFAULT_CONTENT[key], content[key]);
          const m = metaBy.get(s.key);
          return (
            <details key={s.key} id={s.key} open={open === s.key} className="border border-line bg-paper">
              <summary className="flex cursor-pointer flex-wrap items-baseline justify-between gap-2 px-5 py-4">
                <span><span className="font-display text-[19px]">{s.title}</span><span className="ml-3 text-[13px] text-muted">{s.description}</span></span>
                <span className="text-[12px] text-muted">{m ? `Editado ${formatDateTime(m.updated_at)}${m.updated_by && m.updated_by !== "seed" ? ` por ${m.updated_by}` : ""}` : "Contenido original de la propuesta"}</span>
              </summary>
              <div className="border-t border-line px-5 py-5">
                {open === s.key && <Flash sp={sp} />}
                <form action={saveContentAction}>
                  <input type="hidden" name="key" value={s.key} />
                  <input type="hidden" name="version" value={versionOf(value)} />
                  <StructuredFields value={value} defaults={DEFAULT_CONTENT[key]} hints={CONTENT_HINTS} rootKey={s.key} productNames={names} />
                  <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-4">
                    <SubmitButton>Guardar y publicar</SubmitButton>
                  </div>
                </form>
                {m && (
                  <form action={resetContentAction} className="mt-3">
                    <input type="hidden" name="key" value={s.key} />
                    <SubmitButton className="btn-secondary" pendingText="Restaurando…" confirm="¿Restaurar esta sección al contenido original de la propuesta?">Restaurar contenido original</SubmitButton>
                  </form>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
