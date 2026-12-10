import type { ProductSummary } from "@/lib/commerce/types";
import { ProductCard } from "./ProductCard";
import { cx } from "@/lib/utils";

/** Fila de productos: desplazamiento horizontal en móvil, grilla en escritorio. */
export function ProductRail({ products, listName, cols = 4, className }: { products: ProductSummary[]; listName: string; cols?: 3 | 4 | 6; className?: string }) {
  const grid = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 6: "lg:grid-cols-6" }[cols];
  return (
    <ul className={cx("no-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 sm:overflow-visible sm:px-0", grid, className)}>
      {products.map((p, i) => (
        <li key={p.id} className="w-[68%] shrink-0 snap-start xs:w-[56%] sm:w-auto">
          <ProductCard product={p} listName={listName} index={i} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGrid({ products, listName, priorityCount = 0 }: { products: ProductSummary[]; listName: string; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}><ProductCard product={p} listName={listName} index={i} priority={i < priorityCount} /></li>
      ))}
    </ul>
  );
}
