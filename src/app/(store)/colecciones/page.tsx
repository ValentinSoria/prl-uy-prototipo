import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getCollections } from "@/lib/server/repositories/catalog";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { pluralize } from "@/lib/utils";

export const metadata: Metadata = { title: "Colecciones", description: "Colecciones y ediciones de Polo Ralph Lauren en Uruguay.", alternates: { canonical: "/colecciones" } };

export default async function Page() {
  const cols = (await getCollections()).filter((c) => (c.count ?? 0) > 0);
  return (
    <div className="container-x pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Colecciones" }]} />
      <h1 className="display-lg mt-8">Colecciones</h1>
      <ul className="mt-10 grid gap-x-5 gap-y-12 sm:grid-cols-2">
        {cols.map((c, i) => (
          <li key={c.id} className="reveal">
            <Link href={c.id === "polo-classics" ? "/polo-classics" : `/colecciones/${c.slug}`} className="group block">
              <div className="img-hover-zoom relative aspect-[4/3] overflow-hidden bg-cream">
                {c.image && <Image src={c.image} alt="" fill sizes="(min-width:640px) 50vw, 100vw" priority={i < 2} className="object-cover" />}
              </div>
              <p className="eyebrow mt-5 text-muted">{c.eyebrow}</p>
              <h2 className="display-sm mt-2 group-hover:underline underline-offset-4">{c.name}</h2>
              <p className="mt-2 max-w-lg text-muted">{c.description}</p>
              <p className="mt-2 text-[13px] text-muted">{pluralize(c.count ?? 0, "producto", "productos")}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
