import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "test-results/e2e-results.json" }]],
  use: {
    // E2E_BASE_URL permite probar por la IP de la red (contexto no seguro, como un celular en el mismo Wi-Fi).
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`,
    trace: "off",
    screenshot: "only-on-failure",
    locale: "es-UY",
    timezoneId: "America/Montevideo",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    // Base nueva en cada corrida: los tests compran y consumen stock
    command: `node -e "require('fs').rmSync('.data/pgdata-e2e',{recursive:true,force:true})" && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { DEMO_MODE: "true", SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-e2e", ADMIN_SEED_PASSWORD: "Demo-Admin-2026!", PGLITE_DIR: ".data/pgdata-e2e" },
  },
});
