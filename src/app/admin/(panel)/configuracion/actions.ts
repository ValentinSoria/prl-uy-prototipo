"use server";

import { revalidatePath } from "next/cache";
import { DEFAULT_SETTINGS, type Settings } from "@/data/defaults";
import { SETTINGS_HINTS, SETTINGS_SECTIONS } from "@/components/admin/structured-hints";
import { actorOf, adminFor, done } from "@/lib/server/admin";
import { audit, getSettings, saveSetting } from "@/lib/server/repositories/settings";
import { mergeDefaults, parseStructured, versionOf } from "@/lib/server/structured";

const BACK = "/admin/configuracion";

/** Reglas de negocio por sección, además de los tipos. */
function businessRules(key: keyof Settings, v: Settings[keyof Settings]): string[] {
  const e: string[] = [];
  const between = (n: number, a: number, b: number, what: string) => { if (n < a || n > b) e.push(`${what}: entre ${a} y ${b}.`); };
  if (key === "payments") {
    const p = v as Settings["payments"];
    if (!p.methods.some((m) => m.enabled)) e.push("Tiene que quedar al menos un medio de pago activo.");
    for (const m of p.methods) {
      if (!m.label) e.push(`${m.id}: el nombre no puede quedar vacío.`);
      if (m.installments) {
        between(m.installments.max, 1, 24, `${m.label}: cuotas máximas`);
        if (m.installments.interestFree > m.installments.max) e.push(`${m.label}: las cuotas sin recargo no pueden superar las cuotas máximas.`);
        if (m.installments.interestFree < 1) e.push(`${m.label}: las cuotas sin recargo deben ser al menos 1.`);
      }
      if (m.kind === "giftcard" && m.enabled) e.push("Gift card: requiere un sistema de gift cards que el prototipo no incluye.");
    }
  }
  if (key === "bank_promotions") {
    for (const b of (v as Settings["bank_promotions"]).items) if (!b.bank || !b.description) e.push("Cada beneficio necesita banco y descripción.");
  }
  if (key === "shipping") {
    const s = v as Settings["shipping"];
    if (!s.zones.length) e.push("Tiene que existir al menos una zona de envío.");
    for (const z of s.zones) {
      if (!z.name) e.push("Cada zona necesita un nombre.");
      if (!z.departments.length) e.push(`${z.name || "Zona"}: indicá al menos un departamento (o «*»).`);
      for (const m of [z.methods.standard, z.methods.express]) {
        if (m.minDays > m.maxDays) e.push(`${z.name} · ${m.label}: el plazo mínimo supera al máximo.`);
        between(m.maxDays, 0, 30, `${z.name} · ${m.label}: plazo máximo`);
        between(m.cost, 0, 20000, `${z.name} · ${m.label}: costo`);
      }
    }
  }
  if (key === "pickup") {
    const p = v as Settings["pickup"];
    between(p.holdDays, 1, 60, "Días que se guarda el pedido");
    if (!p.free) between(p.cost, 1, 5000, "Costo del retiro");
  }
  if (key === "policies") {
    const p = v as Settings["policies"];
    between(p.exchangeDays, 1, 365, "Plazo para cambios");
    between(p.withdrawalDays, 5, 60, "Plazo de arrepentimiento (la Ley 17.250 prevé como mínimo 5 días hábiles)");
    between(p.claimsHours, 1, 720, "Plazo para reclamos");
  }
  if (key === "checkout") {
    const c = v as Settings["checkout"];
    between(c.reservationMinutes, 15, 1440, "Reserva de stock");
    between(c.cashPaymentHoldHours, 12, 240, "Plazo para pagar en efectivo");
  }
  if (key === "store_contact") {
    const c = v as Settings["store_contact"];
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) e.push("Correo no válido.");
    if (c.whatsapp && !/^\d{8,15}$/.test(c.whatsapp)) e.push("WhatsApp: solo números, con código de país.");
    if (c.instagram && !/^[a-z0-9._]{1,30}$/i.test(c.instagram)) e.push("Instagram: usuario sin @ ni espacios.");
  }
  return e;
}

export async function saveSettingsAction(fd: FormData) {
  const admin = await adminFor("settings");
  const key = String(fd.get("key")) as keyof Settings;
  if (!SETTINGS_SECTIONS.some((s) => s.key === key)) done(BACK, { error: "Sección inexistente." });
  const current = mergeDefaults(DEFAULT_SETTINGS[key], (await getSettings())[key]);
  if (String(fd.get("version")) !== versionOf(current)) done(BACK, { error: "Otra persona modificó esta sección mientras editabas. Revisá los valores actuales y volvé a guardar." }, { seccion: key });
  const parsed = parseStructured(current, DEFAULT_SETTINGS[key], fd, SETTINGS_HINTS, key);
  const errors = parsed.errors.length ? parsed.errors : businessRules(key, parsed.value as Settings[typeof key]);
  if (errors.length) done(BACK, { error: errors.slice(0, 6).join(" · ") }, { seccion: key });
  const value = parsed.value as Settings[typeof key];
  if (key === "payments") (value as Settings["payments"]).mode = "sandbox"; // el prototipo no habilita cobro real
  await saveSetting(key, value, actorOf(admin));
  await audit(actorOf(admin), "settings_update", "settings", key, { before: current, after: value });
  revalidatePath("/", "layout");
  done(BACK, { ok: "Configuración guardada. Ya se aplica en la tienda." }, { seccion: key });
}
