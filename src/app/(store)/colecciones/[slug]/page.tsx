import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/catalog/CatalogView";
import { getCollection } from "@/lib/server/repositories/catalog";

export async function generateMetadata(props: PageProps<"/colecciones/[slug]">): Promise<Metadata> {
  const col = await getCollection((await props.params).slug);
  return col ? { title: col.name, description: col.description ?? undefined, alternates: { canonical: `/colecciones/${col.slug}` } } : {};
}

export default async function Page(props: PageProps<"/colecciones/[slug]">) {
  const [{ slug }, sp] = await Promise.all([props.params, props.searchParams]);
  const col = await getCollection(slug);
  if (!col) notFound();
  return (
    <>
      {col.image && (
        <div className="relative h-[42svh] min-h-[300px] overflow-hidden bg-cream">
          <Image src={col.image} alt="" fill priority sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/45 to-transparent" />
        </div>
      )}
      <CatalogView searchParams={sp} scope={{ collection: col.id }} title={col.name} eyebrow={col.eyebrow ?? "Colección"} description={col.description}
        crumbs={[{ label: "Inicio", href: "/" }, { label: "Colecciones", href: "/colecciones" }, { label: col.name, href: `/colecciones/${col.slug}` }]} listName={`Colección ${col.name}`} />
    </>
  );
}
