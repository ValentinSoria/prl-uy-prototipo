/**
 * Validaciones propias del mercado uruguayo. Compartidas cliente/servidor.
 */

/** Cédula de identidad uruguaya: 6-8 dígitos con dígito verificador (algoritmo 2987634). */
export function isValidCI(input: string): boolean {
  const digits = input.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 8) return false;
  const padded = digits.padStart(8, "0");
  const body = padded.slice(0, 7);
  const check = Number(padded[7]);
  const factors = [2, 9, 8, 7, 6, 3, 4];
  const sum = body.split("").reduce((acc, d, i) => acc + Number(d) * factors[i], 0);
  const expected = (10 - (sum % 10)) % 10;
  return expected === check;
}

/**
 * RUT uruguayo (DGI): 12 dígitos. Los dos primeros entre 01 y 21, posiciones 3-8
 * distintas de 000000, posiciones 9-10 = "00" y dígito verificador módulo 11
 * con factores 4,3,2,9,8,7,6,5,4,3,2.
 */
export function isValidRUT(input: string): boolean {
  const d = input.replace(/\D/g, "");
  if (d.length !== 12) return false;
  const first = Number(d.slice(0, 2));
  if (first < 1 || first > 21) return false;
  if (d.slice(2, 8) === "000000") return false;
  if (d.slice(8, 10) !== "00") return false;
  const factors = [4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = factors.reduce((acc, f, i) => acc + f * Number(d[i]), 0);
  let check = 11 - (sum % 11);
  if (check === 11) check = 0;
  if (check === 10) return false;
  return check === Number(d[11]);
}

/** Teléfono uruguayo: móvil 09XXXXXXX, fijo 2XXXXXXX / 4XXXXXXX, con o sin +598 */
export function isValidUYPhone(input: string): boolean {
  let d = input.replace(/[\s()-]/g, "");
  if (d.startsWith("+598")) d = "0" + d.slice(4).replace(/^0/, "");
  else if (d.startsWith("598")) d = "0" + d.slice(3).replace(/^0/, "");
  return /^09\d{7}$/.test(d) || /^0?[24]\d{7}$/.test(d);
}

export function isValidEmail(input: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.trim());
}

/** Código postal uruguayo: 5 dígitos */
export function isValidPostalCode(input: string) {
  return /^\d{5}$/.test(input.trim());
}
