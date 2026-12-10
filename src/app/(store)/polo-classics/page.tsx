import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { getCollection } from "@/lib/server/repositories/catalog";

export const metadata: Metadata = { title: "Polo Classics", description: "El polo de piqué, la camisa Oxford, el sweater trenzado y otros clásicos de la marca.", alternates: { canonical: "/polo-classics" } };

export default async function Page(props: PageProps<"/polo-classics">) {
  const sp = await props.searchParams;
  const col = await getCollection("polo-classics");
  const dep = typeof sp.departamento === "string" ? sp.departamento : "";
  const chips = [
    { label: "Todo", href: "/polo-classics", active: !dep },
    { label: "Hombre", href: "/polo-classics?departamento=hombre", active: dep === "hombre" },
    { label: "Mujer", href: "/polo-classics?departamento=mujer", active: dep === "mujer" },
    { label: "Accesorios", href: "/polo-classics?departamento=accesorios", active: dep === "accesorios" },
  ];
  return <CatalogView searchParams={sp} scope={{ onlyIcons: true }} title="Polo Classics" eyebrow="Los íconos" description={col?.description} crumbs={[{ label: "Inicio", href: "/" }, { label: "Polo Classics", href: "/polo-classics" }]} chips={chips} listName="Polo Classics" />;
}
