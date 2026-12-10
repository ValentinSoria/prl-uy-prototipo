import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";

export const metadata: Metadata = { title: "Novedades", description: "Lo último de Polo Ralph Lauren en Uruguay.", alternates: { canonical: "/novedades" } };

export default async function Page(props: PageProps<"/novedades">) {
  const sp = await props.searchParams;
  const dep = typeof sp.departamento === "string" ? sp.departamento : "";
  const chips = [
    { label: "Todo", href: "/novedades", active: !dep },
    { label: "Mujer", href: "/novedades?departamento=mujer", active: dep === "mujer" },
    { label: "Hombre", href: "/novedades?departamento=hombre", active: dep === "hombre" },
    { label: "Accesorios", href: "/novedades?departamento=accesorios", active: dep === "accesorios" },
  ];
  return <CatalogView searchParams={sp} scope={{ onlyNew: true }} title="Novedades" eyebrow="Summer 2026" description="Las incorporaciones más recientes a la tienda." crumbs={[{ label: "Inicio", href: "/" }, { label: "Novedades", href: "/novedades" }]} chips={chips} listName="Novedades" />;
}
