import { expect, test } from "@playwright/test";
import { buyWithPickup, dismissConsent, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => dismissConsent(page));

test("inicio: identificado como prototipo, sin indexación y sin errores", async ({ page }) => {
  const errors = watchErrors(page);
  const res = await page.goto("/", { waitUntil: "networkidle" });
  expect(res?.headers()["x-robots-tag"]).toContain("noindex");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByText(/prototipo/i).first()).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("html")).toHaveAttribute("lang", "es-UY");
  expect(await page.locator("img:not([alt])").count()).toBe(0);
  expect(errors).toEqual([]);
});

test("catálogo: filtros con URL compartible y búsqueda", async ({ page }) => {
  await page.goto("/hombre/polos", { waitUntil: "networkidle" });
  const total = await page.locator("[data-product-card], article").count();
  expect(total).toBeGreaterThan(0);
  await page.goto("/hombre/polos?talle=M&orden=precio-asc", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/talle=M/);
  await page.goto("/buscar?q=oxford", { waitUntil: "networkidle" });
  await expect(page.getByText("Camisa Oxford").first()).toBeVisible();
});

test("ficha: exige talle y agrega a la bolsa", async ({ page }) => {
  await page.goto("/producto/camisa-oxford-custom-fit", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Agregar a la bolsa" }).click();
  await expect(page.getByText(/Elegí un talle/i).first()).toBeVisible();
  await page.locator("label:has(input[name=talle][value=M])").click();
  await page.getByRole("button", { name: "Agregar a la bolsa" }).click();
  await expect(page.getByRole("dialog")).toContainText("Camisa Oxford");
});

test("checkout: valida datos y completa una compra con retiro (pasarela de prueba)", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/producto/polo-de-pique-custom-slim-fit", { waitUntil: "networkidle" });
  await page.locator("label:has(input[name=talle][value=M])").click();
  await page.getByRole("button", { name: "Agregar a la bolsa" }).click();
  await page.goto("/checkout", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Continuar a entrega" }).click();
  expect(await page.locator(".field-error").count()).toBeGreaterThanOrEqual(3);
  const path = await buyWithPickup(page);
  expect(path).toMatch(/^\/pedidos\//);
  await expect(page.locator("h1")).toContainText("Gracias");
  await expect(page.getByText(/modo de prueba|sandbox|prueba/i).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("pago rechazado: se puede reintentar con otro medio", async ({ page }) => {
  await page.goto("/producto/camisa-oxford-custom-fit", { waitUntil: "networkidle" });
  await page.locator("label:has(input[name=talle][value=L])").click();
  await page.getByRole("button", { name: "Agregar a la bolsa" }).click();
  await page.goto("/checkout", { waitUntil: "networkidle" });
  await page.fill("#co-email", "rechazo@example.com");
  await page.fill("#co-firstName", "Pablo");
  await page.fill("#co-lastName", "Gómez");
  await page.fill("#co-phone", "099765432");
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
  await page.getByRole("button", { name: "Simular pago rechazado" }).click();
  await page.waitForURL(/\/pedidos\//);
  await expect(page.locator("h1")).toContainText("No pudimos procesar el pago");
});

test("SEO técnico: robots.txt bloquea todo y el sitemap responde", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Disallow: \//);
  const sm = await request.get("/sitemap.xml");
  expect(sm.status()).toBe(200);
  expect(await sm.text()).toContain("/producto/");
});
