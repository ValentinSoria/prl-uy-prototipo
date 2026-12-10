import { SIZE_CHARTS } from "@/data/size-charts";

export function SizeGuideTable({ chartId }: { chartId: string }) {
  const c = SIZE_CHARTS[chartId];
  if (!c) return <p className="text-muted">No hay guía de talles para este producto.</p>;
  return (
    <div>
      <h3 className="label-caps">{c.title}</h3>
      {c.rows.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-[14px]">
            <thead><tr>{c.columns.map((col) => <th key={col} scope="col" className="border-b border-line-strong py-2.5 pr-3 text-left text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{col}</th>)}</tr></thead>
            <tbody>{c.rows.map((r) => <tr key={r[0]}>{r.map((v, i) => i === 0 ? <th key={i} scope="row" className="border-b border-line py-2.5 pr-3 text-left font-semibold">{v}</th> : <td key={i} className="border-b border-line py-2.5 pr-3 tabular">{v}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      <ul className="mt-4 space-y-1.5 text-[13.5px] text-ink-soft">{c.howTo.map((h) => <li key={h}>{h}</li>)}</ul>
      <p className="tag tag-demo mt-5">Medidas de referencia · reemplazar por la tabla oficial</p>
    </div>
  );
}
