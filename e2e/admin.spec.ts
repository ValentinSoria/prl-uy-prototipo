import { expect, test } from "@playwright/test";
import { adminLogin, afterAction, buyWithPickup, dismissConsent, watchErrors } from "./helpers";

test("retiro en tienda: preparar, avisar y entregar con código", async ({ browser }) => {
  const shop = await (await browser.newContext()).newPage();
  await dismissConsent(shop);
  const orderPath = await buyWithPickup(shop);
  const number = (await shop.locator("main").innerText()).match(/\b(1\d{5})\b/)?.[1];
  expect(number).toBeTruthy();

  const page = await (await browser.newContext()).newPage();
  const errors = watchErrors(page);
  await adminLogin(page, "tienda@demo.local");
  await page.goto("/admin/retiros", { waitUntil: "networkidle" });
  await page.locator("tr", { hasText: number! }).getByRole("button", { name: "Empezar a preparar" }).click();
  expect((await afterAction(page)).get("ok")).toBeTruthy();
  await page.goto("/admin/retiros", { waitUntil: "networkidle" });
  await page.locator("tr", { hasText: number! }).getByRole("button", { name: "Listo para retirar" }).click();
  expect((await afterAction(page)).get("ok")).toBeTruthy();

  await shop.goto(orderPath, { waitUntil: "networkidle" });
  const code = (await shop.locator("p.font-display.text-4xl").first().innerText()).trim();
  expect(code).toMatch(/^[A-Z0-9]{4,10}$/);

  await page.goto(`/admin/retiros?codigo=${code}`, { waitUntil: "networkidle" });
  const form = page.locator("form", { hasText: "Confirmar entrega" });
  await form.locator("input[name=documentChecked]").check();
  await form.getByRole("button", { name: "Confirmar entrega" }).click();
  expect((await afterAction(page)).get("ok")).toBeTruthy();
  await shop.reload({ waitUntil: "networkidle" });
  await expect(shop.locator("h1")).toContainText(/retir/i);
  expect(errors).toEqual([]);
});

test("permisos: el equipo de tienda no accede a configuración ni usuarios", async ({ page }) => {
  await adminLogin(page, "tienda@demo.local");
  for (const path of ["/admin/configuracion", "/admin/usuarios", "/admin/productos"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    expect(new URL(page.url()).pathname).toBe("/admin");
  }
  expect((await page.request.get("/admin/exportar/productos")).status()).toBe(403);
});

test("configuración: los cambios se reflejan en la tienda y se validan", async ({ page }) => {
  await adminLogin(page, "admin@demo.local");
  await page.goto("/admin/configuracion?seccion=policies", { waitUntil: "networkidle" });
  await page.locator('details#policies [name="f.withdrawalDays"]').fill("2");
  await page.locator("details#policies").getByRole("button", { name: "Guardar" }).click();
  expect((await afterAction(page)).get("error")).toMatch(/arrepentimiento/);
  await page.goto("/admin/configuracion?seccion=shipping", { waitUntil: "networkidle" });
  await page.locator('details#shipping [name="f.zones.0.methods.standard.cost"]').fill("215");
  await page.locator("details#shipping").getByRole("button", { name: "Guardar" }).click();
  expect((await afterAction(page)).get("ok")).toBeTruthy();
  await page.goto("/envios-y-retiros", { waitUntil: "networkidle" });
  await expect(page.locator("main")).toContainText("215");
  const audit = await page.request.get("/admin/auditoria");
  expect(await audit.text()).toContain("Cambio de configuración");
});

test("acceso al panel sin sesión redirige al ingreso", async ({ page }) => {
  await page.goto("/admin/pedidos");
  await expect(page).toHaveURL(/\/admin\/ingresar/);
});
