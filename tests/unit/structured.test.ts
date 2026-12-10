import { describe, expect, it } from "vitest";
import { DEFAULT_CONTENT, DEFAULT_SETTINGS } from "@/data/defaults";
import { CONTENT_HINTS, SETTINGS_HINTS } from "@/components/admin/structured-hints";
import { parseStructured } from "@/lib/server/structured";

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
};

describe("formularios estructurados del panel", () => {
  it("conserva tipos y no permite agregar claves", () => {
    const cur = DEFAULT_SETTINGS.checkout;
    const r = parseStructured(cur, cur, form({ "f.reservationMinutes": "90", "f.cashPaymentHoldHours": "48", "f.guestCheckout": "on", "f.inyectada": "x" }), SETTINGS_HINTS, "checkout");
    expect(r.errors).toEqual([]);
    expect(r.value).toEqual({ reservationMinutes: 90, cashPaymentHoldHours: 48, guestCheckout: true });
  });
  it("informa números inválidos sin aplicar el cambio", () => {
    const cur = DEFAULT_SETTINGS.checkout;
    const r = parseStructured(cur, cur, form({ "f.reservationMinutes": "-3", "f.cashPaymentHoldHours": "abc" }), SETTINGS_HINTS, "checkout");
    expect(r.errors.length).toBe(2);
    expect((r.value as typeof cur).reservationMinutes).toBe(cur.reservationMinutes);
  });
  it("los campos de solo lectura (id, tipo de medio de pago) no se pueden cambiar", () => {
    const cur = DEFAULT_SETTINGS.payments;
    const fd = form({ "f.mode": "sandbox", "f.methods.__n": String(cur.methods.length), "f.methods.0.id": "hack", "f.methods.0.kind": "cash", "f.methods.0.label": "Visa", "f.methods.0.provider": "sandbox" });
    const r = parseStructured(cur, cur, fd, SETTINGS_HINTS, "payments");
    const m0 = (r.value as typeof cur).methods[0];
    expect(m0.id).toBe("visa");
    expect(m0.kind).toBe("card");
  });
  it("bloquea el modo producción (opción deshabilitada)", () => {
    const cur = DEFAULT_SETTINGS.payments;
    const r = parseStructured(cur, cur, form({ "f.mode": "live", "f.methods.__n": "0" }), SETTINGS_HINTS, "payments");
    expect(r.errors.join(" ")).toMatch(/opción no válida/);
  });
  it("agrega y quita elementos de listas", () => {
    const cur = DEFAULT_CONTENT.announcement;
    const r = parseStructured(cur, cur, form({
      "f.enabled": "on", "f.messages.__n": "2",
      "f.messages.0.text": "Uno", "f.messages.0.href": "/a",
      "f.messages.1.__del": "on", "f.messages.1.text": "Dos", "f.messages.1.href": "/b",
      "f.messages.2.__add": "on", "f.messages.2.text": "Tres", "f.messages.2.href": "/c",
    }), CONTENT_HINTS, "announcement");
    expect(r.errors).toEqual([]);
    expect(r.value).toEqual({ enabled: true, messages: [{ text: "Uno", href: "/a" }, { text: "Tres", href: "/c" }] });
  });
});
