/** Fotos subidas guardadas en la base (PGlite en memoria, mismas migraciones). */
import { beforeAll, describe, expect, it } from "vitest";

process.env.PGLITE_DIR = "memory://";
process.env.DEMO_MODE = "true";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-0123456789";
process.env.ADMIN_SEED_PASSWORD = "Test-Admin-2026!";

let up: typeof import("@/lib/server/uploads");
let st: typeof import("@/lib/server/structured");

beforeAll(async () => {
  const db = await import("@/lib/server/db/client");
  await db.q("select 1");
  up = await import("@/lib/server/uploads");
  st = await import("@/lib/server/structured");
});

describe("fotos subidas en la base", () => {
  const name = "0f8e2c1a-1111-4222-8333-944455556666.png";
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 250, 0, 255]);

  it("guarda y devuelve los mismos bytes con su tipo", async () => {
    await up.saveUpload(name, "png", png);
    const r = await up.readUpload(name);
    expect(r?.mime).toBe("image/png");
    expect([...r!.data]).toEqual([...png]);
    expect(await up.uploadNames()).toContain(name);
  });

  it("aparece en la biblioteca y la validación de contenidos la reconoce", async () => {
    expect(await st.mediaLibrary()).toContain(`/media/uploads/${name}`);
    const ok = await st.validateCommon({ image: `/media/uploads/${name}`, alt: "Foto de prueba" }, { labels: {} } as never);
    expect(ok.errors).toEqual([]);
    const bad = await st.validateCommon({ image: "/media/uploads/00000000-0000-4000-8000-000000000000.png", alt: "x" }, { labels: {} } as never);
    expect(bad.errors.length).toBe(1);
    const editorial = await st.validateCommon({ image: "/media/editorial/velero.jpg", alt: "Velero" }, { labels: {} } as never);
    expect(editorial.errors).toEqual([]);
  });

  it("rechaza nombres inválidos y borra", async () => {
    expect(await up.readUpload("../../etc/passwd")).toBeNull();
    await up.deleteUpload(name);
    expect(await up.readUpload(name)).toBeNull();
  });
});
