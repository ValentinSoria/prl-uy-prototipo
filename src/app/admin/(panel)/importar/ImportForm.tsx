"use client";

import { useActionState } from "react";
import { importAction, type ImportReport } from "./actions";

export function ImportForm() {
  const [r, action, pending] = useActionState(importAction, {} as ImportReport);
  return (
    <div>
      <form action={action} className="grid gap-4 sm:grid-cols-[auto_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="mode" className="admin-label">Tipo de importación</label>
          <select id="mode" name="mode" className="admin-input w-56"><option value="stock">Stock por ubicación</option><option value="precios">Precios por SKU</option></select>
        </div>
        <div><label htmlFor="file" className="admin-label">Archivo CSV (máx. 2 MB)</label><input id="file" name="file" type="file" accept=".csv,text/csv" required className="text-[13px]" /></div>
        <div className="grid gap-2">
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="apply" className="check" />Aplicar cambios</label>
          <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Procesando…" : "Procesar"}</button>
        </div>
      </form>
      <p className="mt-2 text-[12.5px] text-muted">Sin marcar «Aplicar cambios», el archivo solo se valida y no se modifica nada.</p>
      {(r.ok !== undefined || r.errors?.length) && (
        <div role="status" className="mt-6 border border-line bg-ivory p-4 text-[14px]">
          <p className="font-semibold">{r.applied ? "Importación aplicada" : "Validación (sin cambios)"} · {r.mode === "precios" ? "precios" : "stock"}</p>
          {r.ok !== undefined && <p className="mt-1">{r.applied ? "Filas aplicadas" : "Filas válidas"}: {r.ok}{r.unchanged ? ` · sin cambios: ${r.unchanged}` : ""}{r.errors?.length ? ` · con errores: ${r.errors.length}` : ""}</p>}
          {r.message && <p className="mt-1">{r.message}</p>}
          {!!r.errors?.length && <ul className="mt-3 max-h-64 list-disc overflow-auto pl-5 text-[13px] text-error">{r.errors.slice(0, 200).map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}
