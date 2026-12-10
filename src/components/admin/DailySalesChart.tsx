"use client";

import { useState } from "react";

/**
 * Columnas de una sola serie (ventas pagadas por día). Color validado con el
 * validador de paleta (banda de luminosidad y croma); barras ≤ 24 px con
 * extremo redondeado de 4 px, separación de 2 px, grilla de 1 px, tooltip por
 * barra (mouse y teclado) y vista de tabla equivalente.
 */
const SERIES = "#2f5aa0";
const fmt = new Intl.NumberFormat("es-UY");
const compact = (n: number) => (n >= 10_000 ? `${fmt.format(Math.round(n / 1000))} k` : fmt.format(n));

export function DailySalesChart({ days }: { days: { date: string; label: string; total: number; orders: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 220, padL = 52, padB = 28, padT = 12;
  const max = Math.max(1, ...days.map((d) => d.total));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const nice = Math.ceil(max / step) * step;
  const ticks = [0, nice / 2, nice];
  const slot = (W - padL) / days.length;
  const bw = Math.min(24, slot - 2);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  const h = hover !== null ? days[hover] : null;
  return (
    <figure>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Ventas pagadas por día, últimos ${days.length} días. Detalle en la tabla.`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-muted)">{compact(t)}</text>
            </g>
          ))}
          {days.map((d, i) => {
            const x = padL + i * slot + (slot - bw) / 2;
            const top = y(d.total);
            const bh = Math.max(0, H - padB - top);
            const r = Math.min(4, bh);
            const path = bh > 0 ? `M${x},${H - padB} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${H - padB} Z` : "";
            return (
              <g key={d.date}>
                {path && <path d={path} fill={SERIES} opacity={hover === null || hover === i ? 1 : 0.55} />}
                <rect x={padL + i * slot} y={padT} width={slot} height={H - padT - padB} fill="transparent" tabIndex={0}
                  aria-label={`${d.label}: $ ${fmt.format(d.total)} en ${d.orders} pedido(s)`}
                  onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className="outline-none focus-visible:stroke-[var(--color-navy-700)]" />
                {(i === 0 || i === days.length - 1 || (days.length > 10 && i % 7 === 0 && days.length - 1 - i >= 4)) && (
                  <text x={padL + i * slot + slot / 2} y={H - 8} textAnchor={i === days.length - 1 ? "end" : i === 0 ? "start" : "middle"} fontSize={11} fill="var(--color-muted)">{d.label}</text>
                )}
              </g>
            );
          })}
        </svg>
        {h && hover !== null && (
          <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 border border-line bg-ivory px-3 py-2 text-[12px] shadow-sm"
            style={{ left: `${((padL + hover * slot + slot / 2) / W) * 100}%` }}>
            <p className="text-[14px] font-semibold tabular">$ {fmt.format(h.total)}</p>
            <p className="text-muted">{h.label} · {h.orders} pedido(s)</p>
          </div>
        )}
      </div>
      <details className="mt-3 text-[13px]">
        <summary className="cursor-pointer text-muted">Ver como tabla</summary>
        <table className="admin-table mt-2 w-full max-w-md">
          <thead><tr><th>Día</th><th>Pedidos</th><th>Ventas</th></tr></thead>
          <tbody>{days.map((d) => <tr key={d.date}><td>{d.label}</td><td className="tabular">{d.orders}</td><td className="tabular">$ {fmt.format(d.total)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
