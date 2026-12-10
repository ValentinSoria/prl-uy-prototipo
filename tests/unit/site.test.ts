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

describe("databaseUrl", () => {
  it("usa DATABASE_URL, luego POSTGRES_URL", async () => {
    const { databaseUrl } = await import("@/lib/server/db/client");
    expect(databaseUrl({ DATABASE_URL: "postgres://a", POSTGRES_URL: "postgres://b" })).toBe("postgres://a");
    expect(databaseUrl({ POSTGRES_URL: "postgres://b" })).toBe("postgres://b");
  });

  it("acepta las variables con prefijo que agrega Vercel", async () => {
    const { databaseUrl } = await import("@/lib/server/db/client");
    expect(databaseUrl({ STORAGE_POSTGRES_URL: "postgres://p", STORAGE_DATABASE_URL: "postgres://d", STORAGE_DATABASE_URL_UNPOOLED: "postgres://u" })).toBe("postgres://d");
    expect(databaseUrl({ STORAGE_POSTGRES_URL: "postgres://p" })).toBe("postgres://p");
    expect(databaseUrl({ PATH: "/bin" })).toBeUndefined();
  });
});
