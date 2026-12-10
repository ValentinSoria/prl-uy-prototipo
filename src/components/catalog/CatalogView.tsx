import Link from "next/link";
import { queryCatalog, type CatalogQuery } from "@/lib/server/repositories/catalog";
import { FILTER_KEYS, parseCatalogParams, type FilterKey } from "@/lib/catalog-params";
import type { Department } from "@/lib/commerce/types";
import { formatPrice } from "@/lib/utils";
import { Breadcrumbs, type Crumb } from "../ui/Breadcrumbs";
import { CatalogShell, CategoryChips } from "./CatalogControls";
import { ProductGrid } from "./ProductRail";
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

  return (
    <div className="container-x pt-6 sm:pt-8">
      <Breadcrumbs items={crumbs} />
      <header className="mt-6 max-w-3xl sm:mt-8">
        {eyebrow && <p className="eyebrow text-muted">{eyebrow}</p>}
        <h1 className="display-lg mt-2">{title}</h1>
        {description && <p className="body-lg mt-4 text-ink-soft">{description}</p>}
      </header>
      {chips && <CategoryChips items={chips} />}
      <div className="mt-8">
        <CatalogShell facets={result.facets} total={result.total} shown={result.shown} priceRange={result.priceRange} activeLabels={active}>
          {result.total === 0 ? (
            <div className="border border-line bg-paper px-6 py-16 text-center">
              <p className="font-display text-2xl">{active.length ? "No hay productos con esta combinación de filtros" : cq.q ? `No encontramos resultados para «${cq.q}»` : "Todavía no hay productos en esta sección"}</p>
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
              <ProductGrid products={result.items} listName={listName} priorityCount={4} />
            </>
          )}
        </CatalogShell>
      </div>
      <ViewListTracker listName={listName} ids={result.items.slice(0, 12).map((i) => i.id)} q={cq.q} />
    </div>
  );
}
