// Utilidades compartidas (cliente y servidor), sin dependencias.

/** Minúsculas y sin tildes: para búsqueda tolerante en español */
export function normalizeText(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const uyu = new Intl.NumberFormat("es-UY", { maximumFractionDigits: 0 });
/** $ 5.490 — formato de precios en pesos uruguayos */
export function formatPrice(n: number) {
  return `$ ${uyu.format(Math.round(n))}`;
}
export function formatInstallment(total: number, n: number) {
  return `${n} × ${formatPrice(Math.ceil(total / n))}`;
}

const dateFmt = new Intl.DateTimeFormat("es-UY", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Montevideo" });
const dateTimeFmt = new Intl.DateTimeFormat("es-UY", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Montevideo" });
const shortFmt = new Intl.DateTimeFormat("es-UY", { day: "numeric", month: "short", timeZone: "America/Montevideo" });
export const formatDate = (d: string | Date) => dateFmt.format(new Date(d));
export const formatDateTime = (d: string | Date) => dateTimeFmt.format(new Date(d));
export const formatShortDate = (d: string | Date) => shortFmt.format(new Date(d));

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function slugify(s: string) {
  return normalizeText(s).replace(/ñ/g, "n").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function pluralize(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export const DEPARTMENTS_UY = [
  "Montevideo", "Artigas", "Canelones", "Cerro Largo", "Colonia", "Durazno", "Flores", "Florida", "Lavalleja",
  "Maldonado", "Paysandú", "Río Negro", "Rivera", "Rocha", "Salto", "San José", "Soriano", "Tacuarembó", "Treinta y Tres",
] as const;
