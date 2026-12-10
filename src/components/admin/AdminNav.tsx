"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/utils";

export interface NavGroup { label: string; items: { href: string; label: string; badge?: number }[] }

export function AdminNav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  return (
    <nav aria-label="Panel" className="space-y-6">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">{g.label}</p>
          <ul className="mt-2 space-y-0.5">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} aria-current={active(i.href) ? "page" : undefined}
                  className={cx("flex items-center justify-between px-3 py-1.5 text-[14px]", active(i.href) ? "bg-navy-900 text-ivory" : "text-ink-soft hover:bg-cream hover:text-ink")}>
                  {i.label}
                  {!!i.badge && <span className={cx("min-w-5 px-1.5 text-center text-[11px] tabular", active(i.href) ? "bg-ivory text-navy-900" : "bg-navy-900 text-ivory")}>{i.badge}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
