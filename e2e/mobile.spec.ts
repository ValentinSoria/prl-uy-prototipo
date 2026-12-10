import { expect, test } from "@playwright/test";
import { dismissConsent } from "./helpers";

const PAGES = ["/", "/hombre", "/producto/polo-de-pique-custom-slim-fit", "/bolsa", "/checkout", "/nuestra-tienda", "/envios-y-retiros", "/cuenta/ingresar"];

for (const width of [320, 375]) {
  test(`sin desborde horizontal a ${width}px`, async ({ page }) => {
    await dismissConsent(page);
    await page.setViewportSize({ width, height: 760 });
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: "networkidle" });
      const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(scroll, `${path} a ${width}px`).toBeLessThanOrEqual(inner + 1);
    }
  });
}

test("menú móvil y barra de compra fija en la ficha", async ({ page }) => {
  await dismissConsent(page);
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /menú/i }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goto("/producto/camisa-oxford-custom-fit", { waitUntil: "networkidle" });
  await page.mouse.wheel(0, 1600);
  await expect(page.getByRole("button", { name: /Agregar a la bolsa|Elegí tu talle/ }).last()).toBeVisible();
});
