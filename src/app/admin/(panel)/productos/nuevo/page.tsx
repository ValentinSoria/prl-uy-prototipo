import type { Metadata } from "next";
import { q } from "@/lib/server/db/client";
import { requireAdmin } from "@/lib/server/admin";
import { Card, Flash, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { GARMENTS } from "@/lib/media/flats";
import { GARMENT_LABEL } from "@/components/admin/labels";
import { createProductAction } from "../actions";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function Page(props: PageProps<"/admin/productos/nuevo">) {
  await requireAdmin("products", "/admin/productos/nuevo");
  const sp = await props.searchParams;
  const cats = await q<{ id: string; name: string; department: string }>("select id, name, department from categories order by department, sort");
  return (
    <div className="max-w-2xl">
      <Flash sp={sp} />
      <PageHeader back={{ href: "/admin/productos", label: "Productos" }} title="Nuevo producto" description="Se crea como borrador (no visible en la tienda). Después agregás descripción, colores, talles, fotos y stock." />
      <Card>
        <form action={createProductAction} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label htmlFor="name" className="admin-label">Nombre</label><input id="name" name="name" required maxLength={80} className="admin-input" placeholder="Ej.: Polo de piqué" /></div>
          <div>
            <label htmlFor="categoryId" className="admin-label">Categoría</label>
            <select id="categoryId" name="categoryId" required className="admin-input">
              {["hombre", "mujer", "accesorios"].map((d) => <optgroup key={d} label={d[0].toUpperCase() + d.slice(1)}>{cats.filter((c) => c.department === d).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
            </select>
          </div>
          <div>
            <label htmlFor="garment" className="admin-label">Tipo de prenda</label>
            <select id="garment" name="garment" required className="admin-input">{GARMENTS.map((g) => <option key={g} value={g}>{GARMENT_LABEL[g] ?? g}</option>)}</select>
          </div>
          <div><label htmlFor="price" className="admin-label">Precio (UYU, IVA incluido)</label><input id="price" name="price" type="number" min={1} max={1000000} required className="admin-input" /></div>
          <div className="flex items-end sm:col-span-2"><SubmitButton pendingText="Creando…">Crear borrador</SubmitButton></div>
        </form>
      </Card>
    </div>
  );
}
