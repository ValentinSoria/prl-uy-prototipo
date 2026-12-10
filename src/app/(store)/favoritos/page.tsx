import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { FavoritesView } from "@/components/catalog/FavoritesView";

export const metadata: Metadata = { title: "Favoritos", robots: { index: false } };

export default function Page() {
  return (
    <div className="container-x pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Favoritos" }]} />
      <h1 className="display-lg mt-8">Favoritos</h1>
      <FavoritesView />
    </div>
  );
}
