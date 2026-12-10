import { describe, expect, it } from "vitest";
import { uuid } from "@/lib/utils";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uuid", () => {
  it("genera UUID v4 con crypto.randomUUID", () => {
    expect(uuid()).toMatch(V4);
  });

  it("funciona sin crypto.randomUUID (http://IP de la red local, contexto no seguro)", () => {
    const c = crypto as unknown as { randomUUID?: unknown };
    Object.defineProperty(c, "randomUUID", { value: undefined, configurable: true, writable: true });
    try {
      const ids = new Set(Array.from({ length: 200 }, () => uuid()));
      expect(ids.size).toBe(200);
      for (const id of ids) expect(id).toMatch(V4);
    } finally {
      delete c.randomUUID;
    }
    expect(typeof crypto.randomUUID).toBe("function");
  });
});
