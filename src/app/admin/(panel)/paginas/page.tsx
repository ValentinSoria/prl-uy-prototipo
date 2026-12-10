import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/server/admin";
import { listPages } from "@/lib/server/repositories/settings";
import { Badge, PageHeader, Table } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Páginas informativas" };

export default async function Page() {
  await requireAdmin("content", "/admin/paginas");
  const pages = await listPages();
  return (
    <div className="max-w-5xl">
      <PageHeader title="Páginas informativas" description="Envíos, cambios, preguntas frecuentes y textos legales. Los textos legales son borradores: no se publican como definitivos hasta la revisión de la asesoría legal." />
      <Table>
        <thead><tr><th>Página</th><th>Dirección</th><th>Estado</th><th>Última edición</th><th /></tr></thead>
        <tbody>
          {pages.map((p) => (
            <tr key={p.slug}>
              <td><Link href={`/admin/paginas/${p.slug}`} className="link-text font-medium">{p.title}</Link>{p.summary && <span className="block max-w-md text-[12.5px] text-muted">{p.summary}</span>}</td>
              <td className="text-[13px] text-muted">/{p.slug}</td>
              <td>{p.requires_legal_review ? <Badge tone="warning">Borrador · revisión legal</Badge> : <Badge>Propuesta</Badge>}</td>
              <td className="text-[13px] text-muted">{p.updated_by && p.updated_by !== "seed" ? `${formatDateTime(p.updated_at)} · ${p.updated_by}` : "Texto original de la propuesta"}</td>
              <td className="text-right"><a href={`/${p.slug}`} target="_blank" rel="noopener" className="link-text text-[13px]">Ver</a></td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="mt-4 text-[13px] text-muted">Los valores comerciales que aparecen en estas páginas (costos, plazos, cuotas) se toman de <Link href="/admin/configuracion" className="link-text">Pagos, envíos y políticas</Link>, así que no hace falta repetirlos en el texto.</p>
    </div>
  );
}
