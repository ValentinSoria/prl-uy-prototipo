import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { accessToken, safeReturn, sameText } from "@/lib/access";
import { EDITORIAL_MEDIA } from "@/data/editorial-media";

describe("contraseña de acceso a la demo", () => {
  it("el token depende de la contraseña y del secreto, y es estable", async () => {
    const a = await accessToken("Boulevard-2026", "s1".repeat(20));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await accessToken("Boulevard-2026", "s1".repeat(20))).toBe(a);
    expect(await accessToken("otra-clave", "s1".repeat(20))).not.toBe(a);
    expect(await accessToken("Boulevard-2026", "s2".repeat(20))).not.toBe(a);
  });

  it("compara sin atajos y solo con igual longitud", () => {
    expect(sameText("abc", "abc")).toBe(true);
    expect(sameText("abc", "abd")).toBe(false);
    expect(sameText("abc", "abcd")).toBe(false);
  });

  it("solo permite volver a rutas internas", () => {
    expect(safeReturn("/hombre?talle=M")).toBe("/hombre?talle=M");
    expect(safeReturn("//evil.example")).toBe("/");
    expect(safeReturn("/\\evil.example")).toBe("/");
    expect(safeReturn("https://evil.example")).toBe("/");
    expect(safeReturn("/acceso")).toBe("/");
    expect(safeReturn(undefined)).toBe("/");
  });
});

describe("fotos editoriales", () => {
  it("la lista en código coincide con public/media/editorial", () => {
    const dir = path.join(process.cwd(), "public/media/editorial");
    const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
    expect([...EDITORIAL_MEDIA].sort()).toEqual(files);
  });
});
