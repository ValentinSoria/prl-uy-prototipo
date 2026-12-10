import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories } from "@/lib/server/repositories/catalog";
import type { Department } from "@/lib/commerce/types";
import { CatalogView } from "./CatalogView";

const LABEL: Record<Department, string> = { hombre: "Hombre", mujer: "Mujer", accesorios: "Accesorios" };
const INTRO: Record<Department, string> = {
  hombre: "Polos de piqué, camisas Oxford y de lino, punto y chinos: el guardarropa clásico para la ciudad y la costa.",
  mujer: "Piqué, lino y punto en cortes femeninos. Camisas, vestidos y básicos de la temporada.",
  accesorios: "Gorras, cintos, bolsos y marroquinería para completar el look.",
};

type SP = Record<string, string | string[] | undefined>;

export async function departmentMetadata(dept: Department, categoria?: string[]): Promise<Metadata> {
  const cats = await getCategories(dept);
  const cat = categoria?.[0] ? cats.find((c) => c.slug === categoria[0]) : null;
  const title = cat ? `${cat.name} de ${LABEL[dept].toLowerCase()}` : LABEL[dept];
  return { title, description: cat?.description ?? INTRO[dept], alternates: { canonical: `/${dept}${cat ? `/${cat.slug}` : ""}` } };
}

export async function DepartmentPage({ dept, categoria, searchParams }: { dept: Department; categoria?: string[]; searchParams: SP }) {
  if (categoria && categoria.length > 1) notFound();
  const cats = (await getCategories(dept)).filter((c) => c.count > 0);
  const cat = categoria?.[0] ? cats.find((c) => c.slug === categoria[0]) : undefined;
  if (categoria?.[0] && !cat) notFound();
  const chips = [{ label: "Todo", href: `/${dept}`, active: !cat }, ...cats.map((c) => ({ label: c.name, href: `/${dept}/${c.slug}`, active: c.slug === cat?.slug }))];
  return (
    <CatalogView
      searchParams={searchParams}
      scope={{ department: dept, categorySlug: cat?.slug }}
      title={cat ? cat.name : LABEL[dept]}
      eyebrow={cat ? LABEL[dept] : undefined}
      description={cat ? cat.description : INTRO[dept]}
      crumbs={[{ label: "Inicio", href: "/" }, { label: LABEL[dept], href: `/${dept}` }, ...(cat ? [{ label: cat.name, href: `/${dept}/${cat.slug}` }] : [])]}
      chips={chips}
      listName={cat ? `${LABEL[dept]} / ${cat.name}` : LABEL[dept]}
    />
  );
}
