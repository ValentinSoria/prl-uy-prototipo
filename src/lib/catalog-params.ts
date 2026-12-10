// Parámetros de catálogo en la URL (compartibles). Sin dependencias de servidor.
export const FILTER_KEYS = { category: "categoria", size: "talle", color: "color", collection: "coleccion", fit: "corte", material: "material", availability: "disponibilidad" } as const;
export type FilterKey = keyof typeof FILTER_KEYS;
export const SORTS = [
  { value: "relevancia", label: "Relevancia" },
  { value: "novedades", label: "Novedades" },
  { value: "precio-asc", label: "Menor precio" },
  { value: "precio-desc", label: "Mayor precio" },
  { value: "destacados", label: "Destacados" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const list = (v: string | string[] | undefined) => one(v).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);

export function parseCatalogParams(sp: SP) {
  const num = (k: string) => {
    const n = Number(one(sp[k]));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
  };
  const sortRaw = one(sp.orden) as Sort;
  return {
    filters: {
      category: list(sp[FILTER_KEYS.category]),
      size: list(sp[FILTER_KEYS.size]),
      color: list(sp[FILTER_KEYS.color]),
      collection: list(sp[FILTER_KEYS.collection]),
      fit: list(sp[FILTER_KEYS.fit]),
      material: list(sp[FILTER_KEYS.material]),
      availability: list(sp[FILTER_KEYS.availability]),
      priceMin: num("precio-min"),
      priceMax: num("precio-max"),
    },
    sort: (SORTS.some((s) => s.value === sortRaw) ? sortRaw : "relevancia") as Sort,
    page: Math.min(20, num("pagina") ?? 1),
    q: one(sp.q).slice(0, 80),
    department: one(sp.departamento),
  };
}
