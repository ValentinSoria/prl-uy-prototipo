import { describe, expect, it } from "vitest";
import { cell, parseCsv, toCsv } from "@/lib/server/csv";

describe("CSV", () => {
  it("neutraliza fórmulas (inyección CSV) y escapa comillas", () => {
    expect(cell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(cell("+59899123456")).toBe("'+59899123456");
    expect(cell("-5")).toBe("'-5");
    expect(cell("Lino, algodón")).toBe(`"Lino, algodón"`);
    expect(cell(null)).toBe("");
  });
  it("genera BOM y CRLF para Excel", () => {
    const out = toCsv(["a", "b"], [[1, "x"]]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(out).toContain("\r\n");
  });
  it("lee coma o punto y coma, comillas y saltos de línea", () => {
    expect(parseCsv("sku;on_hand\nA;1\n")).toEqual([["sku", "on_hand"], ["A", "1"]]);
    expect(parseCsv("﻿sku,desc\r\nA,\"uno, \"\"dos\"\"\"\r\n\r\n")).toEqual([["sku", "desc"], ["A", 'uno, "dos"']]);
    expect(parseCsv("a,b\n\"x\ny\",2")).toEqual([["a", "b"], ["x\ny", "2"]]);
  });
  it("ida y vuelta conserva los valores", () => {
    const rows = [["PRL-1", "Camisa \"Oxford\"; azul", "6890"]];
    const back = parseCsv(toCsv(["sku", "name", "price"], rows));
    expect(back[1]).toEqual(rows[0]);
  });
});
