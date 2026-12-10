import Link from "next/link";
import type { ReactNode } from "react";
import { IconAlert, IconCheck } from "@/components/ui/icons";
import { cx } from "@/lib/utils";

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && <Link href={back.href} className="text-[13px] text-muted hover:text-ink">← {back.label}</Link>}
        <h1 className="mt-1 font-display text-[32px] leading-tight">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-[14px] text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const ok = typeof sp.ok === "string" ? sp.ok : null;
  const err = typeof sp.error === "string" ? sp.error : null;
  if (!ok && !err) return null;
  return err
    ? <p role="alert" className="mb-6 flex gap-2 border border-error/30 bg-error-bg p-3 text-[14px] text-error"><IconAlert size={18} className="shrink-0" />{err}</p>
    : <p role="status" className="mb-6 flex gap-2 border border-success/30 bg-success-bg p-3 text-[14px] text-success"><IconCheck size={18} className="shrink-0" />{ok}</p>;
}

const TONES: Record<string, string> = {
  neutral: "border-line-strong text-ink-soft", info: "border-navy-700/40 text-navy-800 bg-navy-100", success: "border-success/40 text-success bg-success-bg",
  warning: "border-warning/40 text-warning bg-warning-bg", error: "border-error/40 text-error bg-error-bg",
};
export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={cx("inline-flex items-center whitespace-nowrap border px-2 py-0.5 text-[11.5px] font-medium", TONES[tone])}>{children}</span>;
}

export const ORDER_TONE: Record<string, keyof typeof TONES> = {
  pending_payment: "warning", paid: "info", preparing: "info", ready_for_pickup: "info", shipped: "info",
  delivered: "success", picked_up: "success", cancelled: "neutral", refunded: "neutral",
};

export function Card({ title, children, className, actions }: { title?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cx("min-w-0 border border-line bg-paper p-5", className)}>
      {(title || actions) && <div className="mb-4 flex items-center justify-between gap-3">{title && <h2 className="label-caps">{title}</h2>}{actions}</div>}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, href }: { label: string; value: ReactNode; hint?: ReactNode; href?: string }) {
  const body = (<><p className="label-caps text-muted">{label}</p><p className="mt-2 font-display text-[30px] leading-none tabular">{value}</p>{hint && <p className="mt-2 text-[12.5px] text-muted">{hint}</p>}</>);
  return href ? <Link href={href} className="block border border-line bg-paper p-5 transition-colors hover:border-ink">{body}</Link> : <div className="border border-line bg-paper p-5">{body}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="border border-dashed border-line-strong p-8 text-center text-[14px] text-muted">{children}</p>;
}

export function Table({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto border border-line bg-paper"><table className="admin-table w-full min-w-[640px] text-[13.5px]">{children}</table></div>;
}

export function Pager({ page, pages, base }: { page: number; pages: number; base: string }) {
  if (pages <= 1) return null;
  const link = (p: number) => `${base}${base.includes("?") ? "&" : "?"}pagina=${p}`;
  return (
    <nav aria-label="Paginación" className="mt-4 flex items-center gap-3 text-[13px]">
      {page > 1 ? <Link href={link(page - 1)} className="link-text">Anterior</Link> : <span className="text-muted">Anterior</span>}
      <span>Página {page} de {pages}</span>
      {page < pages ? <Link href={link(page + 1)} className="link-text">Siguiente</Link> : <span className="text-muted">Siguiente</span>}
    </nav>
  );
}
