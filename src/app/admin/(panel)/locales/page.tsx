import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actorOf, adminFor, bool, done, int, requireAdmin, str } from "@/lib/server/admin";
import { q, q1 } from "@/lib/server/db/client";
import { audit, listLocations, type LocationRow } from "@/lib/server/repositories/settings";
import { Badge, Card, Flash, PageHeader } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { slugify } from "@/components/content/Prose";

export const metadata: Metadata = { title: "Tienda y depósito" };
const BACK = "/admin/locales";

const schema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre.").max(80),
  kind: z.enum(["store", "warehouse"]),
  address: z.string().trim().max(160),
  city: z.string().trim().max(80),
  department: z.string().trim().max(40),
  phone: z.string().trim().max(30),
  email: z.string().trim().max(120).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Correo no válido."),
  notes: z.string().trim().max(500),
  prep_hours: z.number().int().min(0, "Horas de preparación: 0 o más.").max(240, "Horas de preparación: hasta 240."),
  pickup_enabled: z.boolean(), ship_from: z.boolean(), active: z.boolean(), confirmed: z.boolean(),
  hours: z.array(z.object({ days: z.string().trim().min(1).max(60), hours: z.string().trim().min(1).max(60), confirmed: z.boolean() })).max(10),
}).superRefine((l, ctx) => {
  if (l.pickup_enabled && l.kind !== "store") ctx.addIssue({ code: "custom", message: "El retiro solo puede habilitarse en una tienda." });
  if (l.pickup_enabled && !l.address) ctx.addIssue({ code: "custom", message: "Para habilitar el retiro, completá la dirección." });
});

function read(fd: FormData) {
  const n = int(fd, "hours.__n");
  const hours: { days: string; hours: string; confirmed: boolean }[] = [];
  for (let i = 0; i <= n; i++) {
    if (bool(fd, `hours.${i}.__del`)) continue;
    const days = str(fd, `hours.${i}.days`), h = str(fd, `hours.${i}.hours`);
    if (!days && !h) continue;
    hours.push({ days, hours: h, confirmed: bool(fd, `hours.${i}.confirmed`) });
  }
  return schema.safeParse({
    name: str(fd, "name"), kind: str(fd, "kind"), address: str(fd, "address"), city: str(fd, "city"), department: str(fd, "department"),
    phone: str(fd, "phone"), email: str(fd, "email"), notes: str(fd, "notes"), prep_hours: int(fd, "prep_hours", -1),
    pickup_enabled: bool(fd, "pickup_enabled"), ship_from: bool(fd, "ship_from"), active: bool(fd, "active"), confirmed: bool(fd, "confirmed"), hours,
  });
}

async function saveAction(fd: FormData) {
  "use server";
  const admin = await adminFor("settings");
  const id = str(fd, "id");
  const p = read(fd);
  if (!p.success) done(BACK, { error: p.error.issues.map((i) => i.message).join(" · ") }, id ? { editar: id } : { nuevo: "1" });
  const l = p.data;
  if (id) {
    const cur = await q1<LocationRow>("select * from locations where id = $1", [id]);
    if (!cur) done(BACK, { error: "Ubicación inexistente." });
    if (!l.active) {
      const busy = await q1<{ n: number }>("select (coalesce(sum(reserved),0) + (select count(*) from orders where pickup_location_id = $1 and status in ('paid','preparing','ready_for_pickup')))::int as n from inventory where location_id = $1", [id]);
      if (busy?.n) done(BACK, { error: "No se puede desactivar: tiene reservas o retiros en curso." }, { editar: id });
    }
    await q(`update locations set name=$2, kind=$3, address=nullif($4,''), city=nullif($5,''), department=nullif($6,''), phone=nullif($7,''), email=nullif($8,''),
      notes=nullif($9,''), prep_hours=$10, pickup_enabled=$11, ship_from=$12, active=$13, confirmed=$14, hours=$15 where id=$1`,
      [id, l.name, l.kind, l.address, l.city, l.department, l.phone, l.email, l.notes, l.prep_hours, l.pickup_enabled, l.ship_from, l.active, l.confirmed, JSON.stringify(l.hours)]);
    await audit(actorOf(admin), "location_update", "location", id, { before: cur, after: l });
  } else {
    let newId = slugify(l.name).slice(0, 40) || "local";
    if (await q1("select 1 from locations where id = $1", [newId])) newId = `${newId}-${Date.now().toString(36).slice(-4)}`;
    await q(`insert into locations (id, name, kind, address, city, department, phone, email, notes, prep_hours, pickup_enabled, ship_from, active, confirmed, hours, sort)
      values ($1,$2,$3,nullif($4,''),nullif($5,''),nullif($6,''),nullif($7,''),nullif($8,''),nullif($9,''),$10,$11,$12,$13,$14,$15,(select coalesce(max(sort),0)+1 from locations))`,
      [newId, l.name, l.kind, l.address, l.city, l.department, l.phone, l.email, l.notes, l.prep_hours, l.pickup_enabled, l.ship_from, l.active, l.confirmed, JSON.stringify(l.hours)]);
    await audit(actorOf(admin), "location_create", "location", newId, l);
  }
  revalidatePath("/", "layout");
  done(BACK, { ok: id ? "Ubicación actualizada." : "Ubicación creada. Cargá su stock desde Inventario o con una importación." });
}

function LocationForm({ l }: { l?: LocationRow }) {
  const k = l?.id ?? "new";
  const hours = l?.hours ?? [];
  const text = (name: keyof LocationRow, label: string, opts: { span?: boolean; required?: boolean } = {}) => (
    <div className={opts.span ? "sm:col-span-2" : undefined}>
      <label htmlFor={`${name}-${k}`} className="admin-label">{label}</label>
      <input id={`${name}-${k}`} name={name} required={opts.required} defaultValue={(l?.[name] as string | null) ?? ""} className="admin-input" />
    </div>
  );
  return (
    <form action={saveAction}>
      <input type="hidden" name="id" value={l?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        {text("name", "Nombre", { required: true })}
        <div><label htmlFor={`kind-${k}`} className="admin-label">Tipo</label>
          <select id={`kind-${k}`} name="kind" defaultValue={l?.kind ?? "store"} className="admin-input"><option value="store">Tienda</option><option value="warehouse">Depósito</option></select></div>
        {text("address", "Dirección", { span: true })}
        {text("city", "Ciudad o barrio")}
        {text("department", "Departamento")}
        {text("phone", "Teléfono")}
        {text("email", "Correo")}
        <div><label htmlFor={`prep-${k}`} className="admin-label">Horas de preparación de pedidos</label><input id={`prep-${k}`} name="prep_hours" inputMode="numeric" required defaultValue={l?.prep_hours ?? 24} className="admin-input w-32" /></div>
      </div>
      <fieldset className="mt-5">
        <legend className="admin-label">Horarios</legend>
        <input type="hidden" name="hours.__n" value={hours.length} />
        <div className="grid gap-2">
          {[...hours, { days: "", hours: "", confirmed: false }].map((h, i) => (
            <div key={i} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
              <input aria-label={`Días, fila ${i + 1}`} name={`hours.${i}.days`} defaultValue={h.days} placeholder={i === hours.length ? "Nueva fila: días" : undefined} className="admin-input" />
              <input aria-label={`Horario, fila ${i + 1}`} name={`hours.${i}.hours`} defaultValue={h.hours} placeholder={i === hours.length ? "Horario (ej.: 10 a 22 h)" : undefined} className="admin-input" />
              <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name={`hours.${i}.confirmed`} defaultChecked={h.confirmed} className="check" />Confirmado</label>
              {i < hours.length ? <label className="flex items-center gap-2 text-[13px] text-error"><input type="checkbox" name={`hours.${i}.__del`} className="check" />Quitar</label> : <span />}
            </div>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="flex items-start gap-2.5 text-[14px]"><input type="checkbox" name="pickup_enabled" defaultChecked={l?.pickup_enabled ?? false} className="check" /><span>Punto de retiro (Click &amp; Collect)</span></label>
        <label className="flex items-start gap-2.5 text-[14px]"><input type="checkbox" name="ship_from" defaultChecked={l?.ship_from ?? false} className="check" /><span>Despacha envíos (su stock se vende online)</span></label>
        <label className="flex items-start gap-2.5 text-[14px]"><input type="checkbox" name="active" defaultChecked={l?.active ?? true} className="check" /><span>Activa</span></label>
        <label className="flex items-start gap-2.5 text-[14px]"><input type="checkbox" name="confirmed" defaultChecked={l?.confirmed ?? false} className="check" /><span>Datos confirmados por la marca</span></label>
      </div>
      <div className="mt-4"><label htmlFor={`notes-${k}`} className="admin-label">Notas internas</label><textarea id={`notes-${k}`} name="notes" rows={2} defaultValue={l?.notes ?? ""} className="admin-input" /></div>
      <div className="mt-5"><SubmitButton>{l ? "Guardar" : "Crear ubicación"}</SubmitButton></div>
    </form>
  );
}

export default async function Page({ searchParams }: PageProps<"/admin/locales">) {
  await requireAdmin("settings", BACK);
  const sp = await searchParams;
  const [locations, stock] = await Promise.all([
    listLocations(),
    q<{ location_id: string; units: number; reserved: number }>("select location_id, sum(on_hand)::int as units, sum(reserved)::int as reserved from inventory group by location_id"),
  ]);
  const byLoc = new Map(stock.map((s) => [s.location_id, s]));
  return (
    <div className="max-w-5xl">
      <PageHeader title="Tienda y depósito" description="Ubicaciones con stock. La tienda puede ser punto de retiro; las ubicaciones que despachan aportan su stock a la venta online." />
      <Flash sp={sp} />
      <div className="grid gap-4">
        {locations.map((l) => {
          const s = byLoc.get(l.id);
          return (
            <details key={l.id} open={sp.editar === l.id} className="border border-line bg-paper">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4">
                <span><span className="font-display text-[19px]">{l.name}</span><span className="ml-3 text-[13px] text-muted">{l.kind === "store" ? "Tienda" : "Depósito"}{l.address ? ` · ${l.address}` : ""}</span></span>
                <span className="flex flex-wrap gap-2">
                  {!l.active && <Badge>Inactiva</Badge>}
                  {l.pickup_enabled && <Badge tone="info">Retiro</Badge>}
                  {l.ship_from && <Badge tone="info">Despacha</Badge>}
                  <Badge tone={l.confirmed ? "success" : "warning"}>{l.confirmed ? "Confirmada" : "Datos a confirmar"}</Badge>
                </span>
              </summary>
              <div className="border-t border-line px-5 py-5">
                <p className="mb-4 text-[13px] text-muted">Código: <span className="font-mono">{l.id}</span> · Stock físico: {s?.units ?? 0} u. · Reservado: {s?.reserved ?? 0} u. · <Link href="/admin/inventario" className="link-text">Ver inventario</Link></p>
                <LocationForm l={l} />
              </div>
            </details>
          );
        })}
      </div>
      <Card title="Nueva ubicación" className="mt-6">
        <details open={sp.nuevo === "1"}>
          <summary className="cursor-pointer text-[14px] font-medium">Agregar una tienda o depósito</summary>
          <div className="mt-4"><LocationForm /></div>
        </details>
      </Card>
    </div>
  );
}
