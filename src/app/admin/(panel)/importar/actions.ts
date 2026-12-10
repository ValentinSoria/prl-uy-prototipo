"use server";

import { revalidatePath } from "next/cache";
import { q } from "@/lib/server/db/client";
import { actorOf, adminFor } from "@/lib/server/admin";
import { audit, listLocations } from "@/lib/server/repositories/settings";
import { notifyRestock, setOnHand } from "@/lib/server/services/inventory";
import { parseCsv } from "@/lib/server/csv";

export interface ImportReport { mode?: string; applied?: boolean; ok?: number; unchanged?: number; errors?: string[]; message?: string }

const MAX_ROWS = 5000;

export async function importAction(_: ImportReport, fd: FormData): Promise<ImportReport> {
  const admin = await adminFor("import");
  const mode = String(fd.get("mode")) === "precios" ? "precios" : "stock";
  const apply = fd.get("apply") === "on";
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { mode, errors: ["Elegí un archivo CSV."] };
  if (file.size > 2 * 1024 * 1024) return { mode, errors: ["El archivo supera 2 MB."] };
  const rows = parseCsv(await file.text());
  if (rows.length < 2) return { mode, errors: ["El archivo no tiene filas de datos."] };
  if (rows.length - 1 > MAX_ROWS) return { mode, errors: [`Máximo ${MAX_ROWS} filas por archivo.`] };
  const header = rows[0].map((h) => h.toLowerCase());
  const col = (names: string[]) => header.findIndex((h) => names.includes(h));
  const iSku = col(["sku"]);
  const errors: string[] = [];
  let ok = 0, unchanged = 0;
  if (iSku < 0) return { mode, errors: ["Falta la columna «sku»."] };

  const skus = new Map((await q<{ sku: string; id: string; product_id: string; price_override: number | null; price: number }>(
    "select v.sku, v.id, v.product_id, v.price_override, p.price from variants v join products p on p.id = v.product_id")).map((v) => [v.sku.toUpperCase(), v]));

  if (mode === "stock") {
    const iLoc = col(["location_id", "ubicacion", "ubicación"]);
    const iQty = col(["on_hand", "cantidad", "stock"]);
    if (iLoc < 0 || iQty < 0) return { mode, errors: ["Columnas requeridas: sku, location_id (o ubicacion), on_hand (o cantidad)."] };
    const locations = new Set((await listLocations()).map((l) => l.id));
    const touched = new Set<string>();
    for (const [n, r] of rows.slice(1).entries()) {
      const line = n + 2;
      const v = skus.get((r[iSku] ?? "").toUpperCase());
      const loc = r[iLoc];
      const qty = Number(r[iQty]);
      if (!v) { errors.push(`Fila ${line}: SKU «${r[iSku]}» inexistente.`); continue; }
      if (!locations.has(loc)) { errors.push(`Fila ${line}: ubicación «${loc}» inexistente.`); continue; }
      if (!Number.isInteger(qty) || qty < 0 || qty > 100000) { errors.push(`Fila ${line}: cantidad «${r[iQty]}» inválida.`); continue; }
      if (!apply) { ok++; continue; }
      try {
        const res = await setOnHand(v.id, loc, qty, "Importación CSV", actorOf(admin));
        if (res.delta === 0) unchanged++; else { ok++; touched.add(v.id); }
      } catch (e) { errors.push(`Fila ${line}: ${(e as Error).message}`); }
    }
    if (apply) {
      const notified = await notifyRestock([...touched]);
      await audit(actorOf(admin), "import_stock", "inventory", null, { rows: rows.length - 1, changed: ok, errors: errors.length });
      revalidatePath("/admin", "layout");
      return { mode, applied: true, ok, unchanged, errors, message: notified ? `Se avisó a ${notified} cliente(s) por reposición.` : undefined };
    }
    return { mode, applied: false, ok, errors };
  }

  // Precios por SKU (precio propio de la variante) o por producto (columna product_price aplica al producto)
  const iPrice = col(["price", "precio"]);
  if (iPrice < 0) return { mode, errors: ["Columnas requeridas: sku, price (o precio)."] };
  for (const [n, r] of rows.slice(1).entries()) {
    const line = n + 2;
    const v = skus.get((r[iSku] ?? "").toUpperCase());
    const price = Number(String(r[iPrice]).replace(/[.\s$]/g, "").replace(",", "."));
    if (!v) { errors.push(`Fila ${line}: SKU «${r[iSku]}» inexistente.`); continue; }
    if (!Number.isInteger(price) || price < 1 || price > 1_000_000) { errors.push(`Fila ${line}: precio «${r[iPrice]}» inválido (entero en pesos).`); continue; }
    if ((v.price_override ?? v.price) === price) { unchanged++; continue; }
    if (!apply) { ok++; continue; }
    await q("update variants set price_override = case when $2 = (select price from products where id = $3) then null else $2 end where id = $1", [v.id, price, v.product_id]);
    ok++;
  }
  if (apply) {
    await audit(actorOf(admin), "import_prices", "variant", null, { rows: rows.length - 1, changed: ok, errors: errors.length });
    revalidatePath("/", "layout");
  }
  return { mode, applied: apply, ok, unchanged, errors };
}
