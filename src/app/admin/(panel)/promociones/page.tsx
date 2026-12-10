import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actorOf, adminFor, bool, done, requireAdmin, str } from "@/lib/server/admin";
import { q, q1 } from "@/lib/server/db/client";
import { audit } from "@/lib/server/repositories/settings";
import { evaluatePromotion, type PromotionRow } from "@/lib/commerce/rules";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { formatDateTime, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Códigos de descuento" };
const BACK = "/admin/promociones";

/* Uruguay no aplica horario de verano desde 2015: UTC−3 todo el año. */
const fromLocal = (v: string) => (v ? new Date(`${v}:00-03:00`) : null);
const toLocal = (d: string | Date | null) => (d ? new Date(new Date(d).getTime() - 3 * 3600_000).toISOString().slice(0, 16) : "");

const schema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "El código admite de 3 a 30 letras, números, guiones o guiones bajos, sin espacios."),
  description: z.string().trim().min(3, "Agregá una descripción.").max(160),
  kind: z.enum(["percent", "fixed", "free_shipping"], { error: "Elegí el tipo de beneficio." }),
  value: z.number().int().min(0),
  min_subtotal: z.number().int().min(0, "El mínimo no puede ser negativo.").max(1_000_000),
  usage_limit: z.number().int().min(1, "El límite de usos debe ser 1 o más.").nullable(),
  starts_at: z.date().nullable(),
  ends_at: z.date().nullable(),
  active: z.boolean(),
}).superRefine((p, ctx) => {
  if (p.kind === "percent" && (p.value < 1 || p.value > 90)) ctx.addIssue({ code: "custom", message: "El porcentaje debe estar entre 1 y 90." });
  if (p.kind === "fixed" && p.value < 1) ctx.addIssue({ code: "custom", message: "Indicá el monto del descuento." });
  if (p.starts_at && p.ends_at && p.starts_at >= p.ends_at) ctx.addIssue({ code: "custom", message: "La fecha de fin debe ser posterior a la de inicio." });
});

function read(fd: FormData) {
  const num = (k: string) => { const s = str(fd, k).replace(/\./g, ""); return s === "" ? null : Number(s); };
  return schema.safeParse({
    code: str(fd, "code"), description: str(fd, "description"), kind: str(fd, "kind"),
    value: str(fd, "kind") === "free_shipping" ? 0 : num("value") ?? 0, min_subtotal: num("min_subtotal") ?? 0,
    usage_limit: num("usage_limit"), starts_at: fromLocal(str(fd, "starts_at")), ends_at: fromLocal(str(fd, "ends_at")), active: bool(fd, "active"),
  });
}

async function createAction(fd: FormData) {
  "use server";
  const admin = await adminFor("settings");
  const p = read(fd);
  if (!p.success) done(BACK, { error: p.error.issues.map((i) => i.message).join(" · ") }, { nuevo: "1" });
  const exists = await q1("select 1 from promotions where code = $1", [p.data.code]);
  if (exists) done(BACK, { error: `Ya existe el código ${p.data.code}.` }, { nuevo: "1" });
  await q(`insert into promotions (code, description, kind, value, min_subtotal, usage_limit, starts_at, ends_at, active, is_demo) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,false)`,
    [p.data.code, p.data.description, p.data.kind, p.data.value, p.data.min_subtotal, p.data.usage_limit, p.data.starts_at, p.data.ends_at, p.data.active]);
  await audit(actorOf(admin), "promotion_create", "promotion", p.data.code, p.data);
  revalidatePath(BACK);
  done(BACK, { ok: `Código ${p.data.code} creado.` });
}

async function updateAction(fd: FormData) {
  "use server";
  const admin = await adminFor("settings");
  const original = str(fd, "original");
  const p = read(fd);
  if (!p.success) done(BACK, { error: p.error.issues.map((i) => i.message).join(" · ") }, { editar: original });
  if (p.data.code !== original) done(BACK, { error: "El código no se puede cambiar una vez creado. Creá uno nuevo." }, { editar: original });
  await q(`update promotions set description=$2, kind=$3, value=$4, min_subtotal=$5, usage_limit=$6, starts_at=$7, ends_at=$8, active=$9 where code=$1`,
    [original, p.data.description, p.data.kind, p.data.value, p.data.min_subtotal, p.data.usage_limit, p.data.starts_at, p.data.ends_at, p.data.active]);
  await audit(actorOf(admin), "promotion_update", "promotion", original, p.data);
  done(BACK, { ok: `Código ${original} actualizado.` });
}

async function deleteAction(fd: FormData) {
  "use server";
  const admin = await adminFor("settings");
  const code = str(fd, "code");
  const used = await q1<{ n: number }>("select count(*)::int as n from orders where promo_code = $1", [code]);
  if (used?.n) {
    await q("update promotions set active = false where code = $1", [code]);
    await audit(actorOf(admin), "promotion_deactivate", "promotion", code, {});
    done(BACK, { ok: `El código ${code} tiene pedidos asociados: se desactivó en lugar de eliminarse.` });
  }
  await q("delete from promotions where code = $1", [code]);
  await audit(actorOf(admin), "promotion_delete", "promotion", code, {});
  done(BACK, { ok: `Código ${code} eliminado.` });
}

const KIND: Record<string, string> = { percent: "Porcentaje", fixed: "Monto fijo", free_shipping: "Envío sin costo" };
type Row = PromotionRow & { is_demo: boolean; orders: number };

function benefit(p: Pick<Row, "kind" | "value">) {
  return p.kind === "percent" ? `${p.value} %` : p.kind === "fixed" ? formatPrice(p.value) : "Envío sin costo";
}

function PromoFields({ p }: { p?: Row }) {
  const k = p?.code ?? "new";
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div><label htmlFor={`code-${k}`} className="admin-label">Código</label><input id={`code-${k}`} name="code" required defaultValue={p?.code} readOnly={!!p} className="admin-input uppercase" /></div>
      <div className="sm:col-span-2 lg:col-span-3"><label htmlFor={`desc-${k}`} className="admin-label">Descripción (la ve el cliente)</label><input id={`desc-${k}`} name="description" required defaultValue={p?.description} className="admin-input" /></div>
      <div><label htmlFor={`kind-${k}`} className="admin-label">Tipo</label>
        <select id={`kind-${k}`} name="kind" defaultValue={p?.kind ?? "percent"} className="admin-input">{Object.entries(KIND).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label htmlFor={`value-${k}`} className="admin-label">Valor (% o $)</label><input id={`value-${k}`} name="value" inputMode="numeric" defaultValue={p?.value ?? ""} className="admin-input" /><span className="mt-1 block text-[12px] text-muted">No aplica a envío sin costo.</span></div>
      <div><label htmlFor={`min-${k}`} className="admin-label">Compra mínima ($)</label><input id={`min-${k}`} name="min_subtotal" inputMode="numeric" defaultValue={p?.min_subtotal ?? 0} className="admin-input" /></div>
      <div><label htmlFor={`lim-${k}`} className="admin-label">Límite de usos</label><input id={`lim-${k}`} name="usage_limit" inputMode="numeric" defaultValue={p?.usage_limit ?? ""} placeholder="Sin límite" className="admin-input" /></div>
      <div><label htmlFor={`from-${k}`} className="admin-label">Desde (hora de Uruguay)</label><input id={`from-${k}`} name="starts_at" type="datetime-local" defaultValue={toLocal(p?.starts_at ?? null)} className="admin-input" /></div>
      <div><label htmlFor={`to-${k}`} className="admin-label">Hasta (hora de Uruguay)</label><input id={`to-${k}`} name="ends_at" type="datetime-local" defaultValue={toLocal(p?.ends_at ?? null)} className="admin-input" /></div>
      <label className="flex items-center gap-2.5 self-end pb-2 text-[14px]"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="check" />Activo</label>
    </div>
  );
}

export default async function Page({ searchParams }: PageProps<"/admin/promociones">) {
  await requireAdmin("settings", BACK);
  const sp = await searchParams;
  const rows = await q<Row>("select p.*, (select count(*)::int from orders o where o.promo_code = p.code) as orders from promotions p order by p.active desc, p.code");
  const now = new Date();
  const editing = typeof sp.editar === "string" ? rows.find((r) => r.code === sp.editar) : undefined;
  return (
    <div className="max-w-6xl">
      <PageHeader title="Códigos de descuento" description="Códigos que el cliente ingresa en la bolsa o en el checkout. Un solo código por compra. Los descuentos se calculan sobre el subtotal de productos, IVA incluido." />
      <Flash sp={sp} />
      {editing && (
        <Card title={`Editar ${editing.code}`} className="mb-6" actions={<Link href={BACK} className="link-text text-[13px]">Cerrar</Link>}>
          <form action={updateAction}>
            <input type="hidden" name="original" value={editing.code} />
            <PromoFields p={editing} />
            <div className="mt-5"><SubmitButton>Guardar cambios</SubmitButton></div>
          </form>
          <form action={deleteAction} className="mt-4 border-t border-line pt-4">
            <input type="hidden" name="code" value={editing.code} />
            <SubmitButton className="btn-danger" pendingText="Procesando…" confirm={editing.orders ? "Este código tiene pedidos: se desactivará. ¿Continuar?" : `¿Eliminar el código ${editing.code}?`}>{editing.orders ? "Desactivar" : "Eliminar"}</SubmitButton>
            {editing.orders > 0 && <span className="ml-3 text-[12.5px] text-muted">Usado en {editing.orders} pedido(s): se conserva para el historial.</span>}
          </form>
        </Card>
      )}
      <details open={sp.nuevo === "1"} className="mb-6 border border-line bg-paper">
        <summary className="cursor-pointer px-5 py-4 font-medium">Crear código</summary>
        <form action={createAction} className="border-t border-line p-5">
          <PromoFields />
          <div className="mt-5"><SubmitButton>Crear código</SubmitButton></div>
        </form>
      </details>
      {!rows.length ? <Empty>Todavía no hay códigos.</Empty> : (
        <Table>
          <thead><tr><th>Código</th><th>Beneficio</th><th>Condiciones</th><th>Vigencia</th><th className="text-right">Usos</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {rows.map((p) => {
              const ev = evaluatePromotion(p, Number.MAX_SAFE_INTEGER, now);
              const status = !p.active ? <Badge>Inactivo</Badge> : ev.ok ? <Badge tone="success">Vigente</Badge> : <Badge tone="warning">{ev.error.replace("Este código ", "").replace(/\.$/, "")}</Badge>;
              return (
                <tr key={p.code}>
                  <td><span className="font-mono font-semibold">{p.code}</span>{p.is_demo && <span className="ml-2 text-[11px] text-muted">demo</span>}<span className="block max-w-xs text-[12.5px] text-muted">{p.description}</span></td>
                  <td>{benefit(p)}</td>
                  <td className="text-[13px]">{p.min_subtotal ? `Desde ${formatPrice(p.min_subtotal)}` : "Sin mínimo"}</td>
                  <td className="text-[13px]">{p.starts_at ? formatDateTime(p.starts_at) : "Desde ya"} → {p.ends_at ? formatDateTime(p.ends_at) : "sin vencimiento"}</td>
                  <td className="text-right tabular">{p.used_count}{p.usage_limit ? ` / ${p.usage_limit}` : ""}</td>
                  <td>{status}</td>
                  <td><Link href={`${BACK}?editar=${encodeURIComponent(p.code)}`} className="link-text text-[13px]">Editar</Link></td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <p className="mt-4 text-[12.5px] text-muted">Los beneficios bancarios (descuentos por banco o tarjeta) se configuran aparte, en Pagos, envíos y políticas, porque los aplica el emisor y no la tienda.</p>
    </div>
  );
}
