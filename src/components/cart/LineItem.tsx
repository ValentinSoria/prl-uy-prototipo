"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { QuotedLine } from "@/lib/commerce/types";
import { formatPrice, cx } from "@/lib/utils";
import { IconMinus, IconPlus } from "../ui/icons";

export function QtyStepper({ value, max, onChange, label, disabled }: { value: number; max: number; onChange: (n: number) => void; label: string; disabled?: boolean }) {
  // Dirección del cambio para animar el número (sube o baja)
  const prev = useRef(value);
  const dir = value > prev.current ? "up" : value < prev.current ? "down" : null;
  useEffect(() => { prev.current = value; }, [value]);
  return (
    <div className="inline-flex h-10 items-center rounded-full border border-line-strong" role="group" aria-label={`Cantidad de ${label}`}>
      <button type="button" className="grid h-full w-10 place-items-center rounded-full t-ui transition-[background-color,opacity] hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent" onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label="Restar una unidad"><IconMinus size={15} /></button>
      <span className="w-6 overflow-hidden text-center text-[14px] tabular" aria-live="polite">
        <span key={value} className="inline-block" style={dir ? { animation: `qty-${dir} 360ms var(--ease-out-expo) both` } : undefined}>{value}</span>
      </span>
      <button type="button" className="grid h-full w-10 place-items-center rounded-full t-ui transition-[background-color,opacity] hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent" onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Sumar una unidad"><IconPlus size={15} /></button>
    </div>
  );
}

export function LineItem({ line, compact, onQty, onRemove, onSave, onVariant, children }: {
  line: QuotedLine; compact?: boolean; onQty: (n: number) => void; onRemove: () => void; onSave?: () => void;
  onVariant?: (variantId: string) => void; children?: React.ReactNode;
}) {
  const out = line.issue === "out_of_stock";
  return (
    <div className={cx("flex gap-4", out && "opacity-90")}>
      <Link href={`/producto/${line.slug}?color=${line.colorCode}`} className={cx("group/li shrink-0 overflow-hidden bg-cream", compact ? "w-[88px]" : "w-[110px] sm:w-[140px]")} aria-hidden tabIndex={-1}>
        <img src={line.image} alt="" className="aspect-[4/5] w-full object-contain transition-[scale] duration-700 ease-[var(--ease-out-expo)] group-hover/li:scale-[1.05]" loading="lazy" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/producto/${line.slug}?color=${line.colorCode}`} className="link-underline text-[15px] leading-snug">{line.name}</Link>
            {!onVariant && <p className="mt-0.5 text-[13px] text-muted">{line.colorName} · Talle {line.size}</p>}
          </div>
          <p key={line.qty} className="anim-fade shrink-0 text-[14.5px] tabular">{formatPrice(line.unitPrice * (out ? line.requestedQty : line.qty))}</p>
        </div>

        {onVariant && (
          <div className="mt-2 flex flex-wrap gap-2">
            <label className="sr-only" htmlFor={`color-${line.variantId}`}>Color</label>
            <select id={`color-${line.variantId}`} className="field-input !min-h-9 !w-auto !py-1 !text-[13px]" value={line.colorCode}
              onChange={(e) => { const c = line.colors.find((x) => x.code === e.target.value); if (c?.variantIdForSize) onVariant(c.variantIdForSize); }}>
              {line.colors.map((c) => <option key={c.code} value={c.code} disabled={!c.variantIdForSize}>{c.name}{!c.variantIdForSize ? " (sin este talle)" : ""}</option>)}
            </select>
            <label className="sr-only" htmlFor={`size-${line.variantId}`}>Talle</label>
            <select id={`size-${line.variantId}`} className="field-input !min-h-9 !w-auto !py-1 !text-[13px]" value={line.variantId} onChange={(e) => onVariant(e.target.value)}>
              {line.sizes.map((s) => <option key={s.variantId} value={s.variantId} disabled={s.available <= 0 && s.variantId !== line.variantId}>Talle {s.size}{s.available <= 0 ? " · agotado" : ""}</option>)}
            </select>
          </div>
        )}

        {line.issue === "out_of_stock" && <p className="mt-2 text-[13px] text-error">Se agotó. Quitalo o guardalo para más tarde para continuar.</p>}
        {line.issue === "qty_reduced" && <p className="mt-2 text-[13px] text-warning">Quedan {line.available} unidad(es): ajustamos la cantidad.</p>}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {!out && <QtyStepper value={line.qty} max={Math.min(10, line.available)} onChange={onQty} label={line.name} />}
          <button type="button" onClick={onRemove} className="link-underline text-[13px] text-muted hover:text-ink">Quitar</button>
          {onSave && <button type="button" onClick={onSave} className="link-underline text-[13px] text-muted hover:text-ink">Guardar para más tarde</button>}
        </div>
        {children}
      </div>
    </div>
  );
}
