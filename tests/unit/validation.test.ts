import { describe, expect, it } from "vitest";
import { isValidCI, isValidEmail, isValidPostalCode, isValidRUT, isValidUYPhone } from "@/lib/commerce/validation";

describe("cédula de identidad uruguaya", () => {
  it("acepta cédulas con dígito verificador correcto, con o sin puntos y guion", () => {
    expect(isValidCI("1.234.567-2")).toBe(true);
    expect(isValidCI("12345672")).toBe(true);
  });
  it("rechaza dígito verificador incorrecto y largos inválidos", () => {
    expect(isValidCI("1.234.567-3")).toBe(false);
    expect(isValidCI("123")).toBe(false);
    expect(isValidCI("123456789")).toBe(false);
  });
});

describe("RUT (DGI)", () => {
  it("valida el dígito módulo 11", () => {
    expect(isValidRUT("211234560019")).toBe(true);
    expect(isValidRUT("21 123456 0019")).toBe(true);
  });
  it("rechaza dígito incorrecto, prefijo fuera de rango y posiciones 9-10 distintas de 00", () => {
    expect(isValidRUT("211234560018")).toBe(false);
    expect(isValidRUT("991234560019")).toBe(false);
    expect(isValidRUT("211234561019")).toBe(false);
    expect(isValidRUT("21123456001")).toBe(false);
  });
});

describe("teléfono, correo y código postal", () => {
  it("acepta móviles y fijos uruguayos con o sin prefijo internacional", () => {
    for (const ok of ["099123456", "099 123 456", "+598 99 123 456", "59899123456", "27058376", "42123456"]) expect(isValidUYPhone(ok)).toBe(true);
  });
  it("rechaza teléfonos mal formados", () => {
    for (const bad of ["12345", "0991234567", "+54 11 1234 5678"]) expect(isValidUYPhone(bad)).toBe(false);
  });
  it("correo y código postal", () => {
    expect(isValidEmail("cliente@example.com")).toBe(true);
    expect(isValidEmail("cliente@example")).toBe(false);
    expect(isValidPostalCode("11300")).toBe(true);
    expect(isValidPostalCode("1130")).toBe(false);
  });
});
