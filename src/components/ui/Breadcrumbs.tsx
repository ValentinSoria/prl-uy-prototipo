import Link from "next/link";
import { IconChevronRight } from "./icons";
import { siteUrl } from "@/lib/site";

export interface Crumb { label: string; href?: string }

/** Migas de pan con datos estructurados BreadcrumbList. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const site = siteUrl();
  const ld = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, ...(c.href ? { item: `${site}${c.href}` } : {}) })),
  };
  return (
    <nav aria-label="Ruta de navegación" className="text-[12.5px] text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((c, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <IconChevronRight size={13} />}
            {c.href && i < items.length - 1 ? <Link href={c.href} className="hover:text-ink hover:underline underline-offset-4">{c.label}</Link> : <span aria-current="page" className="text-ink-soft">{c.label}</span>}
          </li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </nav>
  );
}
