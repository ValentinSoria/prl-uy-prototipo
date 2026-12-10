import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { q, q1 } from "@/lib/server/db/client";
import { requireAdmin } from "@/lib/server/admin";
import { Badge, Card, Flash, PageHeader, Table } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { FAMILY_LABEL, GARMENT_LABEL, PATTERN_LABEL } from "@/components/admin/labels";
import { GARMENTS, PATTERNS } from "@/lib/media/flats";
import { SIZE_CHARTS } from "@/data/size-charts";
import { formatPrice } from "@/lib/utils";
import { addSizeAction, archiveProductAction, deleteColorAction, photoOrderAction, saveColorAction, saveProductAction, saveVariantAction, uploadPhotoAction } from "../actions";

export const metadata: Metadata = { title: "Producto" };

interface P { id: string; slug: string; name: string; fit: string | null; description: string; department: string; category_id: string; collection_ids: string[]; garment: string; material: string | null; composition: string | null; care: string[]; details: string[]; fit_notes: string | null; price: number; compare_at_price: number | null; is_new: boolean; featured: boolean; is_icon: boolean; status: string; size_chart: string | null; sort_order: number; is_demo: boolean; updated_at: string }
interface C { id: string; code: string; name: string; hex: string; hex2: string | null; pattern: string; family: string; images: { url: string; kind: string; alt: string }[] }
interface V { id: string; sku: string; color_id: string; size: string; price_override: number | null; active: boolean; available: number; on_hand: number }

function ColorFields({ c }: { c?: C }) {
  const k = c?.id ?? "new";
  return (
    <>
      <div><label className="admin-label" htmlFor={`cn-${k}`}>Nombre</label><input id={`cn-${k}`} name="name" defaultValue={c?.name} required maxLength={40} className="admin-input" /></div>
      <div><label className="admin-label" htmlFor={`ch-${k}`}>Color principal</label><input id={`ch-${k}`} name="hex" type="color" defaultValue={c?.hex ?? "#1c2b47"} className="admin-input !p-1" /></div>
      <div><label className="admin-label" htmlFor={`cp-${k}`}>Diseño</label><select id={`cp-${k}`} name="pattern" defaultValue={c?.pattern ?? "solid"} className="admin-input">{PATTERNS.map((p) => <option key={p} value={p}>{PATTERN_LABEL[p]}</option>)}</select></div>
      <div><label className="admin-label" htmlFor={`c2-${k}`}>Color secundario <span className="font-normal text-muted">(rayas)</span></label><input id={`c2-${k}`} name="hex2" defaultValue={c?.hex2 ?? ""} placeholder="#ffffff" pattern="#[0-9a-fA-F]{6}" className="admin-input" /></div>
      <div><label className="admin-label" htmlFor={`cf-${k}`}>Familia (filtro)</label><select id={`cf-${k}`} name="family" defaultValue={c?.family ?? "azul"} className="admin-input">{Object.entries(FAMILY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
    </>
  );
}

export default async function Page(props: PageProps<"/admin/productos/[id]">) {
  const { id } = await props.params;
  await requireAdmin("products", `/admin/productos/${id}`);
  const sp = await props.searchParams;
  const p = await q1<P>("select * from products where id = $1", [id]);
  if (!p) notFound();
  const [cats, cols, colors, variants, orders] = await Promise.all([
    q<{ id: string; name: string; department: string }>("select id, name, department from categories order by department, sort"),
    q<{ id: string; name: string }>("select id, name from collections order by sort"),
    q<C>("select id, code, name, hex, hex2, pattern, family, images from product_colors where product_id = $1 order by sort", [id]),
    q<V>(`select v.id, v.sku, v.color_id, v.size, v.price_override, v.active,
      coalesce(sum(greatest(i.on_hand - i.reserved,0)),0)::int as available, coalesce(sum(i.on_hand),0)::int as on_hand
      from variants v left join inventory i on i.variant_id = v.id where v.product_id = $1 group by v.id order by v.size_sort`, [id]),
    q1<{ n: number }>("select count(distinct order_id)::int as n from order_items where product_id = $1", [id]),
  ]);
  const sizes = [...new Set(variants.map((v) => v.size))];
  const STATUS = { active: ["Publicado", "success"], draft: ["Borrador", "warning"], archived: ["Archivado", "neutral"] } as const;
  const st = STATUS[p.status as keyof typeof STATUS];
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader back={{ href: "/admin/productos", label: "Productos" }} title={p.name}
        description={<>{p.is_demo && "Producto de demostración · "}{orders?.n ?? 0} pedido(s) con este producto · Última edición {new Date(p.updated_at).toLocaleString("es-UY", { timeZone: "America/Montevideo" })}</>}
        actions={<>
          <Badge tone={st[1]}>{st[0]}</Badge>
          {p.status === "active" && <Link href={`/producto/${p.slug}`} target="_blank" className="btn btn-secondary btn-sm">Ver en la tienda</Link>}
          <Link href={`/admin/inventario?q=${encodeURIComponent(p.name)}`} className="btn btn-secondary btn-sm">Stock</Link>
        </>} />

      <form action={saveProductAction} className="grid gap-6 xl:grid-cols-3">
        <input type="hidden" name="id" value={p.id} />
        <Card title="Información" className="xl:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="admin-label" htmlFor="name">Nombre</label><input id="name" name="name" defaultValue={p.name} required maxLength={80} className="admin-input" /></div>
            <div><label className="admin-label" htmlFor="fit">Calce</label><input id="fit" name="fit" defaultValue={p.fit ?? ""} maxLength={40} placeholder="Ej.: Custom Slim Fit" className="admin-input" /></div>
            <div className="sm:col-span-2"><label className="admin-label" htmlFor="description">Descripción</label><textarea id="description" name="description" defaultValue={p.description} rows={4} maxLength={1200} className="admin-input" /></div>
            <div><label className="admin-label" htmlFor="material">Material</label><input id="material" name="material" defaultValue={p.material ?? ""} maxLength={80} className="admin-input" /></div>
            <div><label className="admin-label" htmlFor="composition">Composición</label><input id="composition" name="composition" defaultValue={p.composition ?? ""} maxLength={160} placeholder="Ej.: 100 % algodón" className="admin-input" /></div>
            <div><label className="admin-label" htmlFor="details">Detalles <span className="font-normal text-muted">(uno por línea)</span></label><textarea id="details" name="details" defaultValue={p.details.join("\n")} rows={4} className="admin-input" /></div>
            <div><label className="admin-label" htmlFor="care">Cuidados <span className="font-normal text-muted">(uno por línea)</span></label><textarea id="care" name="care" defaultValue={p.care.join("\n")} rows={4} className="admin-input" /></div>
            <div className="sm:col-span-2"><label className="admin-label" htmlFor="fitNotes">Notas de calce</label><input id="fitNotes" name="fitNotes" defaultValue={p.fit_notes ?? ""} maxLength={300} className="admin-input" /></div>
          </div>
        </Card>
        <div className="space-y-6">
          <Card title="Publicación">
            <div className="grid gap-4">
              <div><label className="admin-label" htmlFor="status">Estado</label>
                <select id="status" name="status" defaultValue={p.status} className="admin-input"><option value="draft">Borrador (oculto)</option><option value="active">Publicado</option><option value="archived">Archivado</option></select></div>
              <div><label className="admin-label" htmlFor="slug">URL</label><div className="flex items-center gap-1 text-[12px] text-muted">/producto/<input id="slug" name="slug" defaultValue={p.slug} required maxLength={90} className="admin-input" /></div></div>
              <fieldset className="grid gap-2 text-[13.5px]"><legend className="admin-label">Destacados</legend>
                <label className="flex items-center gap-2"><input type="checkbox" name="isNew" defaultChecked={p.is_new} className="check" />Novedad</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={p.featured} className="check" />Destacado en menús</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="isIcon" defaultChecked={p.is_icon} className="check" />Ícono (Polo Classics)</label>
              </fieldset>
              <div><label className="admin-label" htmlFor="sortOrder">Orden en listados</label><input id="sortOrder" name="sortOrder" type="number" min={0} max={9999} defaultValue={p.sort_order} className="admin-input" /></div>
            </div>
          </Card>
          <Card title="Precio">
            <div className="grid gap-4">
              <div><label className="admin-label" htmlFor="price">Precio (UYU, IVA incluido)</label><input id="price" name="price" type="number" min={1} max={1000000} defaultValue={p.price} required className="admin-input" /></div>
              <div><label className="admin-label" htmlFor="compareAt">Precio anterior <span className="font-normal text-muted">(muestra rebaja)</span></label><input id="compareAt" name="compareAt" type="number" min={1} max={1000000} defaultValue={p.compare_at_price ?? ""} className="admin-input" /></div>
            </div>
          </Card>
          <Card title="Clasificación">
            <div className="grid gap-4">
              <div><label className="admin-label" htmlFor="categoryId">Categoría</label>
                <select id="categoryId" name="categoryId" defaultValue={p.category_id} className="admin-input">{["hombre", "mujer", "accesorios"].map((d) => <optgroup key={d} label={d}>{cats.filter((c) => c.department === d).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}</select></div>
              <div><label className="admin-label" htmlFor="garment">Tipo de prenda (ilustración y búsqueda)</label>
                <select id="garment" name="garment" defaultValue={p.garment} className="admin-input">{GARMENTS.map((g) => <option key={g} value={g}>{GARMENT_LABEL[g] ?? g}</option>)}</select></div>
              <div><label className="admin-label" htmlFor="sizeChart">Guía de talles</label>
                <select id="sizeChart" name="sizeChart" defaultValue={p.size_chart ?? "men-tops"} className="admin-input">{Object.values(SIZE_CHARTS).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
              <fieldset className="grid gap-2 text-[13.5px]"><legend className="admin-label">Colecciones</legend>
                {cols.map((c) => <label key={c.id} className="flex items-center gap-2"><input type="checkbox" name="collections" value={c.id} defaultChecked={p.collection_ids.includes(c.id)} className="check" />{c.name}</label>)}
              </fieldset>
            </div>
          </Card>
        </div>
        <div className="xl:col-span-3"><SubmitButton>Guardar producto</SubmitButton></div>
      </form>

      <section id="colores" className="mt-10 scroll-mt-6">
        <h2 className="font-display text-[24px]">Colores y fotos</h2>
        <p className="mt-1 text-[13.5px] text-muted">Cada color tiene sus fotos. Si no hay fotos cargadas, la tienda muestra una ilustración generada a partir del color.</p>
        <div className="mt-4 grid gap-4">
          {colors.map((c) => (
            <Card key={c.id} title={<span className="flex items-center gap-2"><span className="inline-block size-4 border border-line" style={{ background: c.hex }} aria-hidden />{c.name}</span>}>
              <div className="flex flex-wrap gap-3">
                {c.images.map((img, n) => (
                  <figure key={img.url} className="w-28">
                    <img src={img.url} alt={img.alt} className="aspect-[4/5] w-28 bg-cream object-contain" loading="lazy" />
                    <figcaption className="mt-1 text-[11px] text-muted">{n === 0 ? "Principal" : img.url.startsWith("/media/uploads/") ? "Foto" : "Ilustración"}</figcaption>
                    <div className="flex gap-2 text-[11.5px]">
                      {n > 0 && <form action={photoOrderAction}><input type="hidden" name="productId" value={p.id} /><input type="hidden" name="colorId" value={c.id} /><input type="hidden" name="url" value={img.url} /><input type="hidden" name="op" value="main" /><button type="submit" className="link-text">Principal</button></form>}
                      {img.url.startsWith("/media/uploads/") && <form action={photoOrderAction}><input type="hidden" name="productId" value={p.id} /><input type="hidden" name="colorId" value={c.id} /><input type="hidden" name="url" value={img.url} /><input type="hidden" name="op" value="remove" /><button type="submit" className="link-text text-error">Quitar</button></form>}
                    </div>
                  </figure>
                ))}
              </div>
              <details className="mt-4 border-t border-line pt-3">
                <summary className="cursor-pointer text-[13.5px] font-medium">Subir foto</summary>
                <form action={uploadPhotoAction} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
                  <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="colorId" value={c.id} />
                  <div><label className="admin-label" htmlFor={`ph-${c.id}`}>Imagen (JPG, PNG o WebP, máx. 5 MB)</label><input id={`ph-${c.id}`} name="photo" type="file" accept="image/jpeg,image/png,image/webp" required className="text-[13px]" /></div>
                  <div><label className="admin-label" htmlFor={`alt-${c.id}`}>Descripción de la foto</label><input id={`alt-${c.id}`} name="alt" required maxLength={160} placeholder={`${p.name} en ${c.name}, vista frontal`} className="admin-input" /></div>
                  <div className="grid gap-2">
                    <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" name="licensed" required className="check" />Foto propia o con licencia</label>
                    <label className="flex items-center gap-2 text-[12.5px]"><input type="checkbox" name="position" value="first" className="check" defaultChecked />Usar como principal</label>
                    <SubmitButton pendingText="Subiendo…">Subir</SubmitButton>
                  </div>
                </form>
              </details>
              <details className="mt-3 border-t border-line pt-3">
                <summary className="cursor-pointer text-[13.5px] font-medium">Editar color</summary>
                <form action={saveColorAction} className="mt-3 grid gap-3 sm:grid-cols-6 sm:items-end">
                  <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="colorId" value={c.id} />
                  <ColorFields c={c} />
                  <SubmitButton className="btn-secondary">Guardar color</SubmitButton>
                </form>
                <form action={deleteColorAction} className="mt-3">
                  <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="colorId" value={c.id} />
                  <SubmitButton className="btn-danger" confirm={`¿Eliminar el color ${c.name}? Si tiene pedidos, solo se desactivan sus talles.`}>Eliminar color</SubmitButton>
                </form>
              </details>
            </Card>
          ))}
          <Card title="Agregar color">
            <form action={saveColorAction} className="grid gap-3 sm:grid-cols-6 sm:items-end">
              <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="colorId" value="" />
              <ColorFields />
              <SubmitButton className="btn-secondary">Agregar color</SubmitButton>
            </form>
            <p className="mt-2 text-[12px] text-muted">Se crean automáticamente los talles existentes para el nuevo color, con stock 0.</p>
          </Card>
        </div>
      </section>

      <section id="talles" className="mt-10 scroll-mt-6">
        <h2 className="font-display text-[24px]">Talles y SKU</h2>
        <p className="mt-1 text-[13.5px] text-muted">Talles actuales: {sizes.join(", ") || "ninguno"}. El precio por variante es opcional (si se deja vacío, usa el precio del producto).</p>
        <div className="mt-4">
          {variants.length > 0 && (
            <Table>
              <thead><tr><th>SKU</th><th>Color</th><th>Talle</th><th className="text-right">Stock físico</th><th className="text-right">Disponible</th><th>Precio propio · activo</th></tr></thead>
              <tbody>{variants.map((v) => (
                <tr key={v.id} className={v.active ? "" : "opacity-60"}>
                  <td className="font-mono text-[12px]">{v.sku}</td>
                  <td>{colors.find((c) => c.id === v.color_id)?.name}</td>
                  <td>{v.size}</td>
                  <td className="text-right tabular">{v.on_hand}</td>
                  <td className="text-right tabular">{v.available}</td>
                  <td>
                    <form action={saveVariantAction} className="flex items-center gap-2">
                      <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="variantId" value={v.id} />
                      <input name="priceOverride" type="number" min={1} max={1000000} defaultValue={v.price_override ?? ""} placeholder={formatPrice(p.price)} aria-label={`Precio de ${v.sku}`} className="admin-input w-28" />
                      <label className="flex items-center gap-1 text-[12.5px]"><input type="checkbox" name="active" defaultChecked={v.active} className="check" />Activo</label>
                      <SubmitButton className="btn-secondary" pendingText="…">Guardar</SubmitButton>
                    </form>
                  </td>
                </tr>
              ))}</tbody>
            </Table>
          )}
          <form action={addSizeAction} className="mt-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="productId" value={p.id} />
            <div><label className="admin-label" htmlFor="size">Nuevo talle</label><input id="size" name="size" required maxLength={8} placeholder="Ej.: XXL o 38" className="admin-input w-32 uppercase" /></div>
            <SubmitButton className="btn-secondary">Agregar talle a todos los colores</SubmitButton>
          </form>
        </div>
      </section>

      <section className="mt-12 border-t border-line pt-6">
        <h2 className="label-caps">Archivar o eliminar</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {p.status !== "archived" && <form action={archiveProductAction}><input type="hidden" name="id" value={p.id} /><SubmitButton className="btn-secondary" confirm="¿Archivar el producto? Deja de mostrarse en la tienda.">Archivar</SubmitButton></form>}
          {p.status !== "active" && !(orders?.n) && <form action={archiveProductAction}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="mode" value="delete" /><SubmitButton className="btn-danger" confirm="¿Eliminar definitivamente el producto, sus colores, talles y stock?">Eliminar definitivamente</SubmitButton></form>}
        </div>
        <p className="mt-2 text-[12px] text-muted">Un producto con pedidos no se puede eliminar: se archiva para conservar el historial.</p>
      </section>
    </div>
  );
}
