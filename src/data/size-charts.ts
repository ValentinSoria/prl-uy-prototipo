/**
 * Guías de talles de REFERENCIA para el prototipo.
 * No son la tabla oficial de la marca: deben reemplazarse por las medidas
 * provistas por Polo Ralph Lauren (ver docs/09-pendientes-produccion.md).
 */
export interface SizeChart { id: string; title: string; howTo: string[]; columns: string[]; rows: string[][] }

export const SIZE_CHARTS: Record<string, SizeChart> = {
  "men-tops": {
    id: "men-tops", title: "Hombre · Polos, camisas, sweaters y camperas",
    howTo: ["Pecho: medí el contorno en la parte más ancha, por debajo de las axilas.", "Cintura: medí el contorno a la altura del ombligo."],
    columns: ["Talle", "Pecho (cm)", "Cintura (cm)", "Equivalencia"],
    rows: [["XS", "84–89", "71–76", "44"], ["S", "89–94", "76–81", "46"], ["M", "97–102", "84–89", "48–50"], ["L", "104–109", "91–97", "52"], ["XL", "112–117", "99–104", "54–56"], ["XXL", "119–124", "107–112", "58"]],
  },
  "women-tops": {
    id: "women-tops", title: "Mujer · Polos, camisas, sweaters y vestidos",
    howTo: ["Busto: medí el contorno en la parte más llena.", "Cintura: medí la parte más angosta del torso.", "Cadera: medí la parte más ancha."],
    columns: ["Talle", "Busto (cm)", "Cintura (cm)", "Cadera (cm)"],
    rows: [["XS", "80–83", "62–65", "88–91"], ["S", "84–88", "66–70", "92–96"], ["M", "89–93", "71–75", "97–101"], ["L", "94–99", "76–81", "102–107"], ["XL", "100–106", "82–88", "108–114"]],
  },
  "men-pants": {
    id: "men-pants", title: "Hombre · Pantalones y bermudas",
    howTo: ["El talle corresponde a la cintura en pulgadas.", "Medí la cintura donde usás habitualmente el pantalón."],
    columns: ["Talle", "Cintura (cm)", "Cadera (cm)"],
    rows: [["30", "76", "94"], ["31", "79", "97"], ["32", "81", "99"], ["33", "84", "102"], ["34", "86", "104"], ["36", "91", "109"]],
  },
  "women-pants": {
    id: "women-pants", title: "Mujer · Pantalones y polleras",
    howTo: ["Cintura: medí la parte más angosta del torso.", "Cadera: medí la parte más ancha."],
    columns: ["Talle", "Cintura (cm)", "Cadera (cm)", "Equivalencia"],
    rows: [["2", "64", "90", "XS"], ["4", "67", "93", "S"], ["6", "70", "96", "S/M"], ["8", "73", "99", "M"], ["10", "76", "102", "M/L"], ["12", "80", "106", "L"]],
  },
  belts: {
    id: "belts", title: "Cintos",
    howTo: ["Elegí el mismo número que tu talle de pantalón.", "El largo se mide desde el pliegue de la hebilla hasta el agujero central."],
    columns: ["Talle", "Largo al agujero central (cm)"],
    rows: [["30", "76"], ["32", "81"], ["34", "86"], ["36", "91"], ["38", "97"]],
  },
  "one-size": { id: "one-size", title: "Talle único", howTo: ["Producto de talle único. Las gorras tienen cierre trasero regulable."], columns: [], rows: [] },
};
