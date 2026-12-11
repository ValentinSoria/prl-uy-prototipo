import Link from "next/link";
import type { CSSProperties } from "react";
import { queryCatalog, type CatalogQuery } from "@/lib/server/repositories/catalog";
import { FILTER_KEYS, parseCatalogParams, type FilterKey } from "@/lib/catalog-params";
import type { Department } from "@/lib/commerce/types";
import { formatPrice } from "@/lib/utils";
import { Breadcrumbs, type Crumb } from "../ui/Breadcrumbs";
import { CatalogShell, CategoryChips } from "./CatalogControls";
import { CatalogGrid, type EditorialTile } from "./CatalogGrid";
import { RevealText } from "../motion/RevealText";
import { ViewListTracker } from "./ViewListTracker";

type SP = Record<string, string | string[] | undefined>;

export async function CatalogView({ searchParams, scope, title, eyebrow, description, crumbs, chips, listName }: {
  searchParams: SP;
  scope: { department?: Department; categorySlug?: string; collection?: string; onlyNew?: boolean; onlyIcons?: boolean; q?: string };
  title: string; eyebrow?: string; description?: string | null; crumbs: Crumb[];
  chips?: { label: string; href: string; active: boolean }[]; listName: string;
}) {
  const params = parseCatalogParams(searchParams);
  const dept = (["hombre", "mujer", "accesorios"] as const).find((d) => d === params.department);
  const cq: CatalogQuery = { ...scope, department: scope.department ?? dept, q: scope.q ?? params.q, filters: params.filters, sort: params.sort, page: params.page };
  const result = await queryCatalog(cq);

  const labelFor = (key: FilterKey, value: string) => result.facets.find((f) => f.key === key)?.options.find((o) => o.value === value)?.label ?? value;
  const active: { key: FilterKey | "price"; value: string; label: string }[] = [];
  (Object.keys(FILTER_KEYS) as FilterKey[]).forEach((k) => params.filters[k].forEach((v) => active.push({ key: k, value: v, label: k === "availability" ? (v === "retiro" ? "Retiro en tienda" : "Con stock") : labelFor(k, v) })));
  if (params.filters.priceMin || params.filters.priceMax)
    active.push({ key: "price", value: "price", label: `${params.filters.priceMin ? formatPrice(params.filters.priceMin) : "$ 0"} – ${params.filters.priceMax ? formatPrice(params.filters.priceMax) : "máx."}` });

  // Piezas editoriales solo al navegar sin filtros ni búsqueda (no interrumpen una búsqueda concreta)
  const pool = editorialFor(scope.department ?? dept, scope.collection);
  const browsing = !active.length && !cq.q && (params.sort ?? "relevancia") === "relevancia" && result.items.length >= 10;
  const tiles = browsing ? [{ at: 6, tile: pool[0] }, ...(result.items.length > 20 && pool[1] ? [{ at: 16, tile: pool[1] }] : [])] : [];

  return (
    <div className="container-x pt-6 sm:pt-8">
      <Breadcrumbs items={crumbs} />
      <header className="mt-8 grid gap-6 sm:mt-12 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          {eyebrow && <p className="index-label text-muted" data-index="—" data-reveal="fade"><span>{eyebrow}</span></p>}
          <RevealText as="h1" text={title} className="display-xl mt-5" />
        </div>
        {description && <p data-reveal="fade" style={{ "--rv-delay": "160ms" } as CSSProperties} className="lede text-ink-soft lg:col-span-4">{description}</p>}
      </header>
      {chips && <CategoryChips items={chips} />}
      <div className="mt-8">
        <CatalogShell facets={result.facets} total={result.total} shown={result.shown} priceRange={result.priceRange} activeLabels={active}>
          {result.total === 0 ? (
            <div className="anim-rise px-6 py-20 text-center">
              <p className="font-display text-[clamp(1.7rem,1.3rem+1.2vw,2.4rem)] leading-tight">{active.length ? "No hay productos con esta combinación de filtros" : cq.q ? `No encontramos resultados para «${cq.q}»` : "Todavía no hay productos en esta sección"}</p>
              <p className="mx-auto mt-3 max-w-md text-muted">{active.length ? "Probá quitando alguno de los filtros aplicados." : "Probá con otra búsqueda o explorá las categorías."}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-2">
                <Link href="/novedades" className="btn btn-secondary btn-sm">Novedades</Link>
                <Link href="/polo-classics" className="btn btn-secondary btn-sm">Polo Classics</Link>
                <Link href="/hombre" className="btn btn-secondary btn-sm">Hombre</Link>
                <Link href="/mujer" className="btn btn-secondary btn-sm">Mujer</Link>
              </div>
            </div>
          ) : (
            <>
              <h2 className="sr-only">Productos</h2>
              <CatalogGrid products={result.items} listName={listName} priorityCount={4} tiles={tiles} />
            </>
          )}
        </CatalogShell>
      </div>
      <ViewListTracker listName={listName} ids={result.items.slice(0, 12).map((i) => i.id)} q={cq.q} />
    </div>
  );
}

function editorialFor(department?: Department, collection?: string): EditorialTile[] {
  const world: EditorialTile = { src: "/media/editorial/polo-chukka.jpg", alt: "Jugadores de polo a caballo durante un chukker", eyebrow: "The World of Polo", title: "Tradición ecuestre", href: "/historia", cta: "Conocé la historia", position: "62% 50%" };
  const summer: EditorialTile = { src: "/media/editorial/velero.jpg", alt: "Hombre a bordo de un velero navegando cerca de la costa", eyebrow: "Summer 2026", title: "Rumbo a la costa", href: "/colecciones/summer-2026", cta: "Ver la colección", position: "38% 45%" };
  if (department === "hombre") return [world, { src: "/media/editorial/tenis-hombre.jpg", alt: "Hombre con raqueta de tenis sentado junto a una pared blanca", eyebrow: "Novedades", title: "Lo nuevo para él", href: "/novedades?departamento=hombre", cta: "Ver novedades" }];
  if (department === "mujer") return [{ src: "/media/editorial/playa-caminata.jpg", alt: "Mujer con conjunto claro caminando por la playa", eyebrow: "Summer 2026", title: "Lino y piqué de verano", href: "/colecciones/lino", cta: "Ver la selección", position: "50% 40%" }, { src: "/media/editorial/tenis-mujer.jpg", alt: "Mujer con vestido blanco y raqueta en una cancha de tenis", eyebrow: "Novedades", title: "Lo nuevo para ella", href: "/novedades?departamento=mujer", cta: "Ver novedades", position: "50% 35%" }];
  if (department === "accesorios") return [{ src: "/media/editorial/accesorios-chinos.jpg", alt: "Pantalón chino, sweater, cinto de cuero y botas sobre fondo azul", eyebrow: "Accesorios", title: "Para completar el look", href: "/colecciones/summer-2026", cta: "Ver la colección" }, world];
  return collection === "summer-2026" ? [world, summer] : [summer, world];
}
