import { expect, type Page } from "@playwright/test";

export const ADMIN_PASSWORD = "Demo-Admin-2026!";

/** Registra errores de consola y de página para afirmar que no hubo ninguno. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${new URL(page.url()).pathname}: ${m.text().slice(0, 200)}`); });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  return errors;
}

/** Acepta solo cookies esenciales para que el aviso no tape la interfaz. */
export async function dismissConsent(page: Page) {
  await page.addInitScript(() => localStorage.setItem("prl.consent.v1", JSON.stringify({ analytics: true, marketing: false, ts: 1 })));
}

/** Compra completa con retiro en tienda y pago aprobado en la pasarela de prueba. Devuelve la ruta del pedido. */
export async function buyWithPickup(page: Page, slug = "polo-de-pique-custom-slim-fit", size = "L") {
  await page.goto(`/producto/${slug}`, { waitUntil: "networkidle" });
  await page.locator(`label:has(input[name=talle][value="${size}"])`).click();
  await page.getByRole("button", { name: "Agregar a la bolsa" }).click();
  await expect(page.getByRole("dialog")).toContainText(/bolsa/i);
  await page.goto("/checkout", { waitUntil: "networkidle" });
  await page.fill("#co-email", "e2e@example.com");
  await page.fill("#co-firstName", "Lucía");
  await page.fill("#co-lastName", "Pereira");
  await page.fill("#co-phone", "099123456");
  await page.fill("#co-document", "1.234.567-2");
  await page.getByRole("button", { name: "Continuar a entrega" }).click();
  await page.locator("input[name=delivery]").first().check();
  await page.getByRole("button", { name: "Continuar a facturación" }).click();
  await page.getByRole("button", { name: "Continuar al pago" }).click();
  await page.getByRole("radio", { name: /^Visa/ }).check();
  await page.getByRole("button", { name: "Revisar el pedido" }).click();
  await page.locator("input.check").last().check();
  await page.getByRole("button", { name: /Confirmar y pagar/ }).click();
  await page.waitForURL(/\/pago\/sandbox\//);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Simular pago aprobado" }).click();
  await page.waitForURL(/\/pedidos\//);
  await page.waitForLoadState("networkidle");
  return new URL(page.url()).pathname;
}

export async function adminLogin(page: Page, email: string) {
  await page.goto("/admin/ingresar", { waitUntil: "networkidle" });
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", ADMIN_PASSWORD);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname === "/admin");
}

/** Espera la redirección con mensaje (?ok= / ?error=) que hacen las acciones del panel. */
export async function afterAction(page: Page) {
  await page.waitForURL(/[?&](ok|error)=/);
  await page.waitForLoadState("networkidle");
  return new URL(page.url()).searchParams;
}
