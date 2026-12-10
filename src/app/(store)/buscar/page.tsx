import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";

export const metadata: Metadata = { title: "Buscar", robots: { index: false, follow: true } };

export default async function Page(props: PageProps<"/buscar">) {
  const sp = await props.searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);
  return <CatalogView searchParams={sp} scope={{ q }} title={q ? `Resultados para «${q}»` : "Todos los productos"} crumbs={[{ label: "Inicio", href: "/" }, { label: "Búsqueda" }]} listName="Búsqueda" />;
}
