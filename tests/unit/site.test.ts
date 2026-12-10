import { afterEach, describe, expect, it, vi } from "vitest";
import { isHttps, siteUrl } from "@/lib/site";

afterEach(() => vi.unstubAllEnvs());

describe("siteUrl", () => {
  it("prioriza SITE_URL y quita la barra final", () => {
    vi.stubEnv("SITE_URL", "https://demo.ejemplo.uy/");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "otro.vercel.app");
    expect(siteUrl()).toBe("https://demo.ejemplo.uy");
    expect(isHttps()).toBe(true);
  });

  it("usa el dominio de producción de Vercel si no hay SITE_URL", () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "prl-uy.vercel.app");
    expect(siteUrl()).toBe("https://prl-uy.vercel.app");
  });

  it("cae en localhost sin configuración", () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(siteUrl()).toBe("http://localhost:3000");
    expect(isHttps()).toBe(false);
  });
});
