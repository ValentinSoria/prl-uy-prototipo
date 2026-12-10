import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actorOf, adminFor, done, requireAdmin } from "@/lib/server/admin";
import { audit, getPage, savePage } from "@/lib/server/repositories/settings";
import { PAGES } from "@/data/pages";
import { Badge, Card, Flash, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { Prose } from "@/components/content/Prose";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Editar página" };

const schema = z.object({
  title: z.string().trim().min(3, "El título es muy corto.").max(120, "El título es muy largo."),
  summary: z.string().trim().max(300, "El resumen admite hasta 300 caracteres."),
  body: z.string().trim().min(20, "El texto es muy corto.").max(40000, "El texto es demasiado largo."),
});

async function saveAction(fd: FormData) {
  "use server";
  const admin = await adminFor("content");
  const slug = String(fd.get("slug"));
  const back = `/admin/paginas/${slug}`;
  const page = await getPage(slug);
  if (!page) done("/admin/paginas", { error: "Página inexistente." });
  if (String(fd.get("version")) !== new Date(page.updated_at).toISOString()) done(back, { error: "Otra persona guardó cambios en esta página mientras editabas. Revisá la versión actual." });
  const parsed = schema.safeParse({ title: fd.get("title"), summary: fd.get("summary") ?? "", body: String(fd.get("body") ?? "").replace(/\r\n/g, "\n") });
  if (!parsed.success) done(back, { error: parsed.error.issues.map((i) => i.message).join(" · ") });
  await savePage(slug, parsed.data, actorOf(admin));
  await audit(actorOf(admin), "page_update", "page", slug, { title: parsed.data.title });
  revalidatePath(`/${slug}`);
  done(back, { ok: "Página guardada y publicada." });
}

async function restoreAction(fd: FormData) {
  "use server";
  const admin = await adminFor("content");
  const slug = String(fd.get("slug"));
  const original = PAGES.find((p) => p.slug === slug);
  if (!original) done("/admin/paginas", { error: "No hay texto original para esta página." });
  await savePage(slug, { title: original.title, summary: original.summary, body: original.body }, actorOf(admin));
  await audit(actorOf(admin), "page_restore", "page", slug, {});
  revalidatePath(`/${slug}`);
  done(`/admin/paginas/${slug}`, { ok: "Se restauró el texto original de la propuesta." });
}

export default async function Page({ params, searchParams }: PageProps<"/admin/paginas/[slug]">) {
  const { slug } = await params;
  await requireAdmin("content", `/admin/paginas/${slug}`);
  const [page, sp] = await Promise.all([getPage(slug), searchParams]);
  if (!page) notFound();
  return (
    <div className="max-w-6xl">
      <PageHeader back={{ href: "/admin/paginas", label: "Páginas informativas" }} title={page.title}
        description={<>/{page.slug} · {page.updated_by && page.updated_by !== "seed" ? `editada ${formatDateTime(page.updated_at)} por ${page.updated_by}` : "texto original de la propuesta"}</>}
        actions={<a href={`/${page.slug}`} target="_blank" rel="noopener" className="btn btn-secondary btn-sm">Ver en la tienda</a>} />
      <Flash sp={sp} />
      {page.requires_legal_review && <p className="mb-6 border border-warning/30 bg-warning-bg p-3 text-[13.5px] text-warning">Texto legal en borrador. La tienda lo muestra con un aviso de revisión pendiente hasta que la asesoría legal lo apruebe.</p>}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <form action={saveAction} className="grid gap-4">
          <input type="hidden" name="slug" value={page.slug} />
          <input type="hidden" name="version" value={new Date(page.updated_at).toISOString()} />
          <div><label htmlFor="title" className="admin-label">Título</label><input id="title" name="title" required defaultValue={page.title} className="admin-input" /></div>
          <div><label htmlFor="summary" className="admin-label">Resumen (buscadores y encabezado)</label><textarea id="summary" name="summary" rows={2} defaultValue={page.summary ?? ""} className="admin-input" /></div>
          <div><label htmlFor="body" className="admin-label">Texto</label><textarea id="body" name="body" required rows={28} defaultValue={page.body} className="admin-input font-mono text-[13px] leading-relaxed" /></div>
          <div className="flex flex-wrap gap-3"><SubmitButton>Guardar y publicar</SubmitButton></div>
        </form>
        <aside className="grid content-start gap-6">
          <Card title="Formato">
            <ul className="grid gap-1.5 text-[13px] text-ink-soft">
              <li><code>## Título</code> y <code>### Subtítulo</code> (generan el índice)</li>
              <li><code>- elemento</code> para listas</li>
              <li><code>**negrita**</code> y <code>*cursiva*</code></li>
              <li><code>[texto](/ruta)</code> para enlaces</li>
              <li><code>&gt; texto</code> para destacar un aviso</li>
              <li>Una línea en blanco separa párrafos</li>
            </ul>
            <p className="mt-3 text-[12.5px] text-muted">No se admite HTML: se muestra como texto.</p>
          </Card>
          <Card title="Estado">
            <p className="text-[13.5px]">{page.requires_legal_review ? <Badge tone="warning">Requiere revisión legal</Badge> : <Badge>Contenido operativo</Badge>}</p>
            <form action={restoreAction} className="mt-4">
              <input type="hidden" name="slug" value={page.slug} />
              <SubmitButton className="btn-secondary" pendingText="Restaurando…" confirm="¿Reemplazar el texto actual por el original de la propuesta?">Restaurar texto original</SubmitButton>
            </form>
          </Card>
        </aside>
      </div>
      <section className="mt-10 border-t border-line pt-8">
        <h2 className="label-caps text-muted">Vista previa de la versión publicada</h2>
        <div className="mt-4 max-w-3xl border border-line bg-paper p-6"><Prose body={page.body} /></div>
      </section>
    </div>
  );
}
