import type { Metadata } from "next";
import Link from "next/link";
import { DEFAULT_SETTINGS, type Settings } from "@/data/defaults";
import { requireAdmin } from "@/lib/server/admin";
import { q } from "@/lib/server/db/client";
import { getSettings } from "@/lib/server/repositories/settings";
import { providerReadiness } from "@/lib/server/integrations/payments/providers";
import { mergeDefaults, versionOf } from "@/lib/server/structured";
import { Badge, Card, Flash, PageHeader } from "@/components/admin/ui";
import { StructuredFields } from "@/components/admin/StructuredFields";
import { SETTINGS_HINTS, SETTINGS_SECTIONS } from "@/components/admin/structured-hints";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { formatDateTime } from "@/lib/utils";
import { saveSettingsAction } from "./actions";

export const metadata: Metadata = { title: "Pagos, envíos y políticas" };

export default async function Page({ searchParams }: PageProps<"/admin/configuracion">) {
  await requireAdmin("settings", "/admin/configuracion");
  const sp = await searchParams;
  const open = typeof sp.seccion === "string" ? sp.seccion : null;
  const [settings, meta] = await Promise.all([
    getSettings(),
    q<{ key: string; updated_at: string; updated_by: string | null }>("select key, updated_at, updated_by from settings"),
  ]);
  const metaBy = new Map(meta.map((m) => [m.key, m]));
  const providers = providerReadiness();
  return (
    <div className="max-w-5xl">
      <PageHeader title="Pagos, envíos y políticas" description="Valores comerciales que usa la tienda: medios de pago, cuotas, costos y plazos de envío, retiro, cambios y contacto. Todos los valores iniciales son propuestas a confirmar." />
      {!open && <Flash sp={sp} />}

      <Card title="Procesadores de pago" className="mb-6">
        <ul className="grid gap-2 text-[14px]">
          {providers.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3"><span className="w-32 font-medium">{p.label}</span><Badge tone={p.id === "sandbox" ? "warning" : p.configured ? "info" : "neutral"}>{p.status}</Badge></li>
          ))}
        </ul>
        <p className="mt-3 text-[12.5px] text-muted">Las credenciales se cargan como variables de entorno del servidor, nunca en este panel. El modo producción queda bloqueado en el prototipo: requiere contrato con el procesador, credenciales y pruebas aprobadas (ver docs/06-integraciones.md).</p>
      </Card>

      <div className="grid gap-3">
        {SETTINGS_SECTIONS.map((s) => {
          const key = s.key as keyof Settings;
          const value = mergeDefaults(DEFAULT_SETTINGS[key], settings[key]);
          const m = metaBy.get(s.key);
          const confirmed = (value as { confirmed?: boolean }).confirmed;
          return (
            <details key={s.key} id={s.key} open={open === s.key} className="border border-line bg-paper">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-4">
                <span className="font-display text-[19px]">{s.title}</span>
                <span className="flex items-center gap-3 text-[12px] text-muted">
                  {confirmed !== undefined && <Badge tone={confirmed ? "success" : "warning"}>{confirmed ? "Confirmado" : "Pendiente de confirmación"}</Badge>}
                  {m && m.updated_by !== "seed" ? `Editado ${formatDateTime(m.updated_at)}` : "Valores de la propuesta"}
                </span>
              </summary>
              <div className="border-t border-line px-5 py-5">
                <p className="mb-5 text-[13.5px] text-ink-soft">{s.description}</p>
                {open === s.key && <Flash sp={sp} />}
                <form action={saveSettingsAction}>
                  <input type="hidden" name="key" value={s.key} />
                  <input type="hidden" name="version" value={versionOf(value)} />
                  <StructuredFields value={value} defaults={DEFAULT_SETTINGS[key]} hints={SETTINGS_HINTS} rootKey={s.key} />
                  <div className="mt-6 border-t border-line pt-4"><SubmitButton>Guardar</SubmitButton></div>
                </form>
              </div>
            </details>
          );
        })}
      </div>
      <p className="mt-6 text-[13px] text-muted">Las direcciones y horarios de la tienda y el depósito se editan en <Link href="/admin/locales" className="link-text">Tienda y depósito</Link>. Los códigos de descuento, en <Link href="/admin/promociones" className="link-text">Códigos de descuento</Link>.</p>
    </div>
  );
}
