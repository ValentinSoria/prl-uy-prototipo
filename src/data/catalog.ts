/**
 * Catálogo de DEMOSTRACIÓN.
 * ─────────────────────────────────────────────────────────────
 * - Precios en UYU de referencia, NO verificados con la marca.
 *   (Como orden de magnitud: Club House publica artículos de Polo
 *   Ralph Lauren entre USD 139 y USD 195 — ver docs/01-investigacion.md.)
 * - Stock generado de forma determinística para demostrar estados
 *   (agotado, solo en tienda, solo en depósito).
 * - Las imágenes por defecto son ilustraciones técnicas ("flats")
 *   generadas por /media/flat; se reemplazan por fotografía oficial
 *   desde el administrador o por importación CSV.
 * - Este archivo se usa solo para el seed inicial. La operación lee
 *   siempre desde la base de datos.
 */
import type { Department } from "@/lib/commerce/types";

export interface CategorySeed { id: string; department: Department; slug: string; name: string; description: string; sort: number }
export interface CollectionSeed { id: string; slug: string; name: string; eyebrow: string; description: string; image: string; sort: number; featured: boolean }
export interface ColorDef { name: string; hex: string; hex2?: string; pattern?: "solid" | "stripe" | "heather"; family: string }

export const CATEGORIES: CategorySeed[] = [
  { id: "hombre-polos", department: "hombre", slug: "polos", name: "Polos", description: "El polo de piqué y sus variantes de manga larga.", sort: 1 },
  { id: "hombre-camisas", department: "hombre", slug: "camisas", name: "Camisas", description: "Oxford, poplín y lino.", sort: 2 },
  { id: "hombre-sweaters", department: "hombre", slug: "sweaters", name: "Sweaters y buzos", description: "Punto trenzado, merino y medio cierre.", sort: 3 },
  { id: "hombre-remeras", department: "hombre", slug: "remeras", name: "Remeras", description: "Jersey de algodón.", sort: 4 },
  { id: "hombre-pantalones", department: "hombre", slug: "pantalones-y-bermudas", name: "Pantalones y bermudas", description: "Chinos y bermudas.", sort: 5 },
  { id: "hombre-camperas", department: "hombre", slug: "camperas-y-chalecos", name: "Camperas y chalecos", description: "Abrigo liviano.", sort: 6 },
  { id: "hombre-bano", department: "hombre", slug: "trajes-de-bano", name: "Trajes de baño", description: "Para el verano en la costa.", sort: 7 },
  { id: "mujer-polos", department: "mujer", slug: "polos", name: "Polos", description: "Piqué de algodón en corte femenino.", sort: 1 },
  { id: "mujer-camisas", department: "mujer", slug: "camisas", name: "Camisas", description: "Oxford y lino.", sort: 2 },
  { id: "mujer-sweaters", department: "mujer", slug: "sweaters-y-cardigans", name: "Sweaters y cárdigans", description: "Punto de algodón y lana.", sort: 3 },
  { id: "mujer-vestidos", department: "mujer", slug: "vestidos", name: "Vestidos", description: "Camiseros y polo.", sort: 4 },
  { id: "mujer-pantalones", department: "mujer", slug: "pantalones-y-polleras", name: "Pantalones y polleras", description: "Chinos, lino y plisados.", sort: 5 },
  { id: "mujer-remeras", department: "mujer", slug: "remeras", name: "Remeras", description: "Jersey de algodón.", sort: 6 },
  { id: "accesorios-gorras", department: "accesorios", slug: "gorras", name: "Gorras", description: "La gorra de sarga de algodón.", sort: 1 },
  { id: "accesorios-cintos", department: "accesorios", slug: "cintos", name: "Cintos", description: "Cuero y trenzados.", sort: 2 },
  { id: "accesorios-bolsos", department: "accesorios", slug: "bolsos", name: "Bolsos", description: "Lona y cuero.", sort: 3 },
  { id: "accesorios-pequenos", department: "accesorios", slug: "marroquineria-y-medias", name: "Marroquinería y medias", description: "Billeteras y medias.", sort: 4 },
];

export const COLLECTIONS: CollectionSeed[] = [
  { id: "summer-2026", slug: "summer-2026", name: "Summer 2026", eyebrow: "Nueva colección", description: "Lino, piqué y algodón liviano para la temporada en la costa. Tonos claros, azul marino y acentos de color.", image: "/media/editorial/velero.jpg", sort: 1, featured: true },
  { id: "polo-classics", slug: "polo-classics", name: "Polo Classics", eyebrow: "Los íconos", description: "El polo de piqué, la camisa Oxford, el sweater trenzado, la gorra y el chino: las piezas sobre las que se construye el guardarropa de la marca.", image: "/media/editorial/hero-hombre-polo.jpg", sort: 2, featured: true },
  { id: "lino", slug: "lino", name: "El lino de verano", eyebrow: "Edición", description: "Camisas, pantalones y vestidos en lino: fresco, con textura y una caída natural.", image: "/media/editorial/mujer-blanco-costa.jpg", sort: 3, featured: true },
  { id: "punto", slug: "punto", name: "Punto y tejidos", eyebrow: "Edición", description: "Sweaters trenzados, merino y cárdigans para las noches frescas de la costa y el invierno en la ciudad.", image: "/media/editorial/tejidos-apilados.jpg", sort: 4, featured: false },
];

export const COLORS: Record<string, ColorDef> = {
  navy: { name: "Azul marino", hex: "#1c2b47", family: "azul" },
  white: { name: "Blanco", hex: "#f7f5f0", family: "blanco" },
  cream: { name: "Marfil", hex: "#ece2cd", family: "blanco" },
  hunter: { name: "Verde inglés", hex: "#25453a", family: "verde" },
  red: { name: "Rojo", hex: "#a3302e", family: "rojo" },
  pink: { name: "Rosa", hex: "#ecbcc2", family: "rosa" },
  skyblue: { name: "Celeste", hex: "#a9c5e2", family: "azul" },
  oxfordblue: { name: "Azul Oxford", hex: "#a2bad8", family: "azul" },
  sand: { name: "Arena", hex: "#dccbab", family: "beige" },
  khaki: { name: "Caqui", hex: "#c3ab80", family: "beige" },
  grey: { name: "Gris jaspeado", hex: "#a8a7a3", pattern: "heather", family: "gris" },
  camel: { name: "Camel", hex: "#b38957", pattern: "heather", family: "marron" },
  black: { name: "Negro", hex: "#202022", family: "negro" },
  brown: { name: "Marrón", hex: "#6a4126", family: "marron" },
  olive: { name: "Oliva", hex: "#6c6a47", family: "verde" },
  yellow: { name: "Amarillo", hex: "#e8cd6e", family: "amarillo" },
  natural: { name: "Natural", hex: "#e6dcc6", family: "beige" },
  bluestripe: { name: "Rayas azul y blanco", hex: "#f7f5f0", hex2: "#5f82b3", pattern: "stripe", family: "azul" },
  navystripe: { name: "Rayas marino y blanco", hex: "#f7f5f0", hex2: "#1c2b47", pattern: "stripe", family: "azul" },
  navyheather: { name: "Azul marino jaspeado", hex: "#2a3854", pattern: "heather", family: "azul" },
};

export const FAMILY_LABELS: Record<string, string> = {
  azul: "Azul", blanco: "Blanco", beige: "Beige", verde: "Verde", rojo: "Rojo", rosa: "Rosa",
  gris: "Gris", marron: "Marrón", negro: "Negro", amarillo: "Amarillo",
};

export const SIZES = {
  menTops: ["XS", "S", "M", "L", "XL", "XXL"],
  womenTops: ["XS", "S", "M", "L", "XL"],
  menPants: ["30", "31", "32", "33", "34", "36"],
  menShorts: ["30", "32", "34", "36"],
  womenPants: ["2", "4", "6", "8", "10", "12"],
  belts: ["30", "32", "34", "36", "38"],
  one: ["Único"],
} as const;

const CARE = {
  cotton: ["Lavar a máquina en frío con colores similares.", "No usar blanqueador.", "Secar en posición horizontal o a la sombra.", "Planchar a temperatura baja."],
  linen: ["Lavar a mano o a máquina en ciclo delicado, en frío.", "No usar blanqueador.", "Secar colgado a la sombra.", "Planchar húmedo a temperatura media."],
  wool: ["Lavar a mano en agua fría o limpieza en seco.", "No retorcer.", "Secar en posición horizontal.", "No planchar sobre los motivos en relieve."],
  leather: ["Limpiar con un paño seco.", "Evitar la exposición prolongada al agua y al sol.", "Guardar en lugar seco."],
  canvas: ["Limpiar en seco o con un paño húmedo.", "No usar blanqueador.", "No lavar a máquina."],
  swim: ["Enjuagar con agua dulce después de cada uso.", "Lavar a mano en frío.", "Secar a la sombra."],
} as const;

export interface ProductSeed {
  id: string;
  slug: string;
  name: string;
  fit?: string;
  department: Department;
  category: string;
  collections: string[];
  garment: string;
  price: number;
  compareAt?: number;
  isNew?: boolean;
  featured?: boolean;
  icon?: boolean;
  material: string;
  composition: string;
  care: readonly string[];
  details: string[];
  fitNotes?: string;
  description: string;
  colors: string[];
  sizes: readonly string[];
  chart: string;
  related?: string[];
  look?: string[];
}

export const PRODUCTS: ProductSeed[] = [
  // ── HOMBRE · POLOS ──────────────────────────────────────────
  {
    id: "h-polo-csf", slug: "polo-de-pique-custom-slim-fit", name: "Polo de piqué", fit: "Custom Slim Fit",
    department: "hombre", category: "hombre-polos", collections: ["polo-classics", "summer-2026"], garment: "polo",
    price: 5490, featured: true, icon: true, material: "Algodón", composition: "100 % algodón, tejido piqué",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["navy", "white", "hunter", "red", "pink", "skyblue"],
    description: "El polo de piqué de algodón en corte Custom Slim Fit: más entallado en pecho y cintura que el corte clásico, con cuello de punto acanalado y tapeta de dos botones.",
    details: ["Cuello y puños de punto acanalado.", "Tapeta de dos botones.", "Bajo con aberturas laterales; la espalda es levemente más larga."],
    fitNotes: "Entallado. Si preferís más holgura, elegí un talle más o el corte Classic Fit.",
    related: ["h-polo-cf", "h-polo-ls", "w-polo-slim"], look: ["h-chino-slim", "a-gorra-sarga", "a-cinto-cuero"],
  },
  {
    id: "h-polo-cf", slug: "polo-de-pique-classic-fit", name: "Polo de piqué", fit: "Classic Fit",
    department: "hombre", category: "hombre-polos", collections: ["polo-classics"], garment: "polo",
    price: 5490, icon: true, material: "Algodón", composition: "100 % algodón, tejido piqué",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["navy", "white", "yellow", "black"],
    description: "La versión de corte clásico del polo de piqué: hombros naturales y holgura cómoda en el cuerpo, para usar por dentro o por fuera.",
    details: ["Cuello y puños de punto acanalado.", "Tapeta de dos botones.", "Bajo con aberturas laterales."],
    fitNotes: "Holgura clásica. Elegí tu talle habitual.",
    related: ["h-polo-csf", "h-remera-crew"], look: ["h-bermuda-chino", "a-gorra-sarga"],
  },
  {
    id: "h-polo-ls", slug: "polo-de-manga-larga-custom-slim-fit", name: "Polo de manga larga", fit: "Custom Slim Fit",
    department: "hombre", category: "hombre-polos", collections: ["polo-classics"], garment: "polo-ls",
    price: 6290, material: "Algodón", composition: "100 % algodón, tejido piqué",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["navy", "cream", "hunter"],
    description: "El polo de piqué con manga larga y puños acanalados. Funciona solo en entretiempo o debajo de un sweater de punto fino.",
    details: ["Puños de punto acanalado.", "Tapeta de dos botones.", "Corte entallado."],
    fitNotes: "Entallado.", related: ["h-polo-csf", "h-sweater-merino"], look: ["h-chino-slim", "a-cinto-cuero"],
  },
  // ── HOMBRE · CAMISAS ────────────────────────────────────────
  {
    id: "h-oxford", slug: "camisa-oxford-custom-fit", name: "Camisa Oxford", fit: "Custom Fit",
    department: "hombre", category: "hombre-camisas", collections: ["polo-classics"], garment: "shirt-bd",
    price: 6890, featured: true, icon: true, material: "Algodón", composition: "100 % algodón, tejido Oxford",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["oxfordblue", "white", "pink"],
    description: "La camisa Oxford de cuello abotonado, en un algodón de trama visible que se suaviza con cada lavado. Corte Custom Fit: entallado sin ajustar.",
    details: ["Cuello abotonado (button-down).", "Bolsillo de parche en el pecho.", "Canesú en la espalda con pliegue central.", "Puños con botón."],
    fitNotes: "Entallado moderado. Elegí tu talle habitual.",
    related: ["h-oxford-stripe", "h-poplin", "w-oxford"], look: ["h-chino-slim", "h-sweater-cable", "a-cinto-cuero"],
  },
  {
    id: "h-oxford-stripe", slug: "camisa-oxford-a-rayas-custom-fit", name: "Camisa Oxford a rayas", fit: "Custom Fit",
    department: "hombre", category: "hombre-camisas", collections: ["polo-classics", "summer-2026"], garment: "shirt-bd",
    price: 6890, isNew: true, material: "Algodón", composition: "100 % algodón, tejido Oxford",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["bluestripe", "navystripe"],
    description: "Rayas finas sobre fondo blanco en el clásico tejido Oxford. Una camisa que acompaña un saco y también se usa arremangada sobre una bermuda.",
    details: ["Cuello abotonado (button-down).", "Bolsillo de parche.", "Puños con botón."],
    fitNotes: "Entallado moderado.", related: ["h-oxford", "h-linen-shirt"], look: ["h-bermuda-chino", "a-cinto-trenzado"],
  },
  {
    id: "h-linen-shirt", slug: "camisa-de-lino-classic-fit", name: "Camisa de lino", fit: "Classic Fit",
    department: "hombre", category: "hombre-camisas", collections: ["lino", "summer-2026"], garment: "shirt",
    price: 7290, isNew: true, featured: true, material: "Lino", composition: "100 % lino",
    care: CARE.linen, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["white", "skyblue", "sand", "navy"],
    description: "Lino liviano con la textura irregular propia de la fibra. Corte clásico y cuello de puntas, pensada para los días largos de verano.",
    details: ["Cuello de puntas.", "Bolsillo de parche en el pecho.", "Bajo redondeado."],
    fitNotes: "Holgura clásica. El lino se arruga de forma natural: es parte de su carácter.",
    related: ["h-oxford", "w-linen-shirt"], look: ["h-bermuda-chino", "h-swim", "a-tote"],
  },
  {
    id: "h-poplin", slug: "camisa-de-poplin-slim-fit", name: "Camisa de poplín", fit: "Slim Fit",
    department: "hombre", category: "hombre-camisas", collections: [], garment: "shirt",
    price: 6490, material: "Algodón", composition: "100 % algodón, tejido poplín",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["white", "skyblue"],
    description: "Poplín de algodón de superficie lisa y tacto fresco. Una camisa para la oficina que también acompaña un jean.",
    details: ["Cuello de puntas.", "Puños con botón.", "Corte entallado."],
    fitNotes: "Entallada.", related: ["h-oxford"], look: ["h-chino-slim", "a-cinto-cuero"],
  },
  // ── HOMBRE · SWEATERS ───────────────────────────────────────
  {
    id: "h-sweater-cable", slug: "sweater-de-punto-trenzado-de-algodon", name: "Sweater de punto trenzado",
    department: "hombre", category: "hombre-sweaters", collections: ["polo-classics", "punto"], garment: "sweater-cable",
    price: 8990, featured: true, icon: true, material: "Algodón", composition: "100 % algodón",
    care: CARE.wool, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["cream", "navy", "hunter"],
    description: "El sweater de punto trenzado en algodón, con cuello redondo y terminaciones acanaladas. Abriga sin peso: sirve para las noches de la costa y para el invierno en la ciudad.",
    details: ["Trenzas en cuerpo y mangas.", "Cuello, puños y bajo acanalados."],
    fitNotes: "Holgura clásica.", related: ["h-sweater-merino", "w-sweater-cable"], look: ["h-oxford", "h-chino-slim"],
  },
  {
    id: "h-sweater-merino", slug: "sweater-de-lana-merino-cuello-redondo", name: "Sweater de lana merino", fit: "Slim Fit",
    department: "hombre", category: "hombre-sweaters", collections: ["punto"], garment: "sweater",
    price: 7690, material: "Lana merino", composition: "100 % lana merino",
    care: CARE.wool, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["navyheather", "camel", "grey"],
    description: "Punto fino de lana merino con cuello redondo. Liviano, se usa solo o sobre una camisa Oxford.",
    details: ["Punto jersey fino.", "Cuello, puños y bajo acanalados."],
    fitNotes: "Entallado.", related: ["h-sweater-cable", "h-quarter-zip"], look: ["h-oxford", "h-chino-slim"],
  },
  {
    id: "h-quarter-zip", slug: "pullover-medio-cierre", name: "Pullover medio cierre",
    department: "hombre", category: "hombre-sweaters", collections: ["punto"], garment: "quarter-zip",
    price: 8290, material: "Algodón", composition: "100 % algodón",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["navy", "grey", "cream"],
    description: "Punto de algodón con cuello alto y medio cierre metálico. Una capa intermedia práctica para la ciudad y los fines de semana.",
    details: ["Cuello alto con medio cierre.", "Puños y bajo acanalados."],
    fitNotes: "Holgura clásica.", related: ["h-sweater-merino", "h-hoodie"], look: ["h-chino-slim", "a-gorra-sarga"],
  },
  {
    id: "h-hoodie", slug: "buzo-de-felpa-con-capucha", name: "Buzo de felpa con capucha",
    department: "hombre", category: "hombre-sweaters", collections: [], garment: "hoodie",
    price: 6990, material: "Algodón", composition: "Algodón y poliéster, felpa perchada",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["grey", "navy"],
    description: "Felpa suave por dentro, capucha con cordón y bolsillo canguro. El buzo de todos los días.",
    details: ["Capucha con cordón.", "Bolsillo canguro.", "Puños y bajo acanalados."],
    fitNotes: "Holgura clásica.", related: ["h-quarter-zip", "h-remera-crew"], look: ["h-chino-slim", "a-gorra-sarga"],
  },
  // ── HOMBRE · REMERAS ────────────────────────────────────────
  {
    id: "h-remera-crew", slug: "remera-de-jersey-de-algodon", name: "Remera de jersey", fit: "Classic Fit",
    department: "hombre", category: "hombre-remeras", collections: ["summer-2026"], garment: "tee",
    price: 3290, material: "Algodón", composition: "100 % algodón, jersey",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["white", "navy", "black", "grey"],
    description: "Jersey de algodón con cuello redondo acanalado. Una base simple, bien terminada.",
    details: ["Cuello redondo acanalado.", "Manga corta."],
    fitNotes: "Holgura clásica.", related: ["h-polo-cf"], look: ["h-bermuda-chino", "a-gorra-sarga"],
  },
  // ── HOMBRE · PANTALONES ─────────────────────────────────────
  {
    id: "h-chino-slim", slug: "pantalon-chino-stretch-slim-fit", name: "Pantalón chino stretch", fit: "Slim Fit",
    department: "hombre", category: "hombre-pantalones", collections: ["polo-classics"], garment: "chino",
    price: 6590, icon: true, featured: true, material: "Algodón", composition: "98 % algodón, 2 % elastano",
    care: CARE.cotton, chart: "men-pants", sizes: SIZES.menPants,
    colors: ["khaki", "navy", "olive", "cream"],
    description: "El chino de sarga de algodón con un leve elastano para mayor comodidad. Tiro medio y pierna entallada.",
    details: ["Bolsillos delanteros sesgados y traseros con ojal.", "Cierre de bragueta con botón.", "Presillas para cinto."],
    fitNotes: "Entallado de cadera a ruedo. Elegí tu talle de cintura habitual.",
    related: ["h-bermuda-chino", "w-chino"], look: ["h-oxford", "a-cinto-cuero"],
  },
  {
    id: "h-bermuda-chino", slug: "bermuda-chino-classic-fit", name: "Bermuda chino", fit: "Classic Fit",
    department: "hombre", category: "hombre-pantalones", collections: ["summer-2026"], garment: "shorts",
    price: 5290, isNew: true, material: "Algodón", composition: "98 % algodón, 2 % elastano",
    care: CARE.cotton, chart: "men-pants", sizes: SIZES.menShorts,
    colors: ["khaki", "navy", "white", "skyblue"],
    description: "Bermuda de sarga de algodón con largo sobre la rodilla. Para combinar con polo, camisa de lino o remera.",
    details: ["Bolsillos delanteros sesgados.", "Bolsillos traseros con ojal.", "Presillas para cinto."],
    fitNotes: "Holgura clásica.", related: ["h-chino-slim", "h-swim"], look: ["h-polo-csf", "a-cinto-trenzado"],
  },
  // ── HOMBRE · CAMPERAS ───────────────────────────────────────
  {
    id: "h-jacket", slug: "campera-liviana-con-cierre", name: "Campera liviana con cierre",
    department: "hombre", category: "hombre-camperas", collections: [], garment: "jacket",
    price: 10990, material: "Algodón", composition: "Exterior 100 % algodón; forro 100 % poliéster",
    care: CARE.cotton, chart: "men-tops", sizes: SIZES.menTops,
    colors: ["navy", "khaki", "hunter"],
    description: "Campera corta de algodón con cuello alto, cierre frontal y puños y cintura acanalados. Una capa liviana para la rambla al atardecer.",
    details: ["Cierre frontal.", "Bolsillos laterales.", "Puños y cintura acanalados."],
    fitNotes: "Holgura clásica.", related: ["h-vest", "h-quarter-zip"], look: ["h-oxford", "h-chino-slim"],
  },
  {
    id: "h-vest", slug: "chaleco-acolchado", name: "Chaleco acolchado",
    department: "hombre", category: "hombre-camperas", collections: [], garment: "vest",
    price: 9490, material: "Nailon", composition: "Exterior y forro 100 % nailon; relleno sintético",
    care: ["Lavar a máquina en ciclo delicado.", "No planchar.", "Secar a baja temperatura."], chart: "men-tops", sizes: SIZES.menTops,
    colors: ["navy", "hunter"],
    description: "Chaleco acolchado liviano con costuras horizontales. Abriga el torso y deja libres los brazos.",
    details: ["Cierre frontal.", "Bolsillos laterales con cierre.", "Se guarda plegado."],
    fitNotes: "Holgura clásica.", related: ["h-jacket"], look: ["h-quarter-zip", "h-chino-slim"],
  },
  // ── HOMBRE · BAÑO ───────────────────────────────────────────
  {
    id: "h-swim", slug: "short-de-bano-traveler", name: "Short de baño", fit: "Traveler",
    department: "hombre", category: "hombre-bano", collections: ["summer-2026"], garment: "swim",
    price: 4790, isNew: true, featured: true, material: "Poliéster reciclado", composition: "100 % poliéster",
    care: CARE.swim, chart: "men-tops", sizes: ["S", "M", "L", "XL", "XXL"],
    colors: ["navy", "red", "yellow", "skyblue"],
    description: "Short de baño de secado rápido con cintura elástica y cordón. Forro interior de malla.",
    details: ["Cintura elástica con cordón.", "Bolsillos laterales y trasero.", "Forro de malla."],
    fitNotes: "Elegí tu talle habitual.", related: ["h-bermuda-chino"], look: ["h-linen-shirt", "a-tote", "a-gorra-sarga"],
  },
  // ── MUJER ───────────────────────────────────────────────────
  {
    id: "w-polo-slim", slug: "polo-de-pique-slim-fit-mujer", name: "Polo de piqué", fit: "Slim Fit",
    department: "mujer", category: "mujer-polos", collections: ["polo-classics", "summer-2026"], garment: "polo",
    price: 5290, featured: true, icon: true, material: "Algodón", composition: "100 % algodón, tejido piqué",
    care: CARE.cotton, chart: "women-tops", sizes: SIZES.womenTops,
    colors: ["white", "navy", "pink", "skyblue"],
    description: "El polo de piqué en corte femenino entallado, con cuello acanalado y tapeta de botones.",
    details: ["Cuello de punto acanalado.", "Tapeta de botones.", "Bajo con aberturas laterales."],
    fitNotes: "Entallado. Para más holgura, elegí un talle más.",
    related: ["w-polo-dress", "h-polo-csf"], look: ["w-chino", "a-cinto-trenzado", "a-tote"],
  },
  {
    id: "w-oxford", slug: "camisa-oxford-relaxed-fit-mujer", name: "Camisa Oxford", fit: "Relaxed Fit",
    department: "mujer", category: "mujer-camisas", collections: ["polo-classics"], garment: "shirt-bd",
    price: 6590, icon: true, material: "Algodón", composition: "100 % algodón, tejido Oxford",
    care: CARE.cotton, chart: "women-tops", sizes: SIZES.womenTops,
    colors: ["oxfordblue", "white", "bluestripe"],
    description: "La camisa Oxford en corte amplio, con hombros caídos y largo que permite usarla por fuera o anudada.",
    details: ["Cuello abotonado.", "Bolsillo de parche.", "Bajo redondeado."],
    fitNotes: "Amplia. Si preferís un calce más justo, elegí un talle menos.",
    related: ["w-linen-shirt", "h-oxford"], look: ["w-chino", "w-cardigan"],
  },
  {
    id: "w-linen-shirt", slug: "camisa-de-lino-mujer", name: "Camisa de lino", fit: "Relaxed Fit",
    department: "mujer", category: "mujer-camisas", collections: ["lino", "summer-2026"], garment: "shirt",
    price: 6890, isNew: true, featured: true, material: "Lino", composition: "100 % lino",
    care: CARE.linen, chart: "women-tops", sizes: SIZES.womenTops,
    colors: ["white", "skyblue", "sand"],
    description: "Lino liviano de caída suelta, con cuello de puntas y botones de nácar sintético. Funciona como camisa y como capa liviana sobre una malla.",
    details: ["Cuello de puntas.", "Bajo redondeado.", "Puños con botón."],
    fitNotes: "Amplia.", related: ["h-linen-shirt", "w-linen-pant"], look: ["w-linen-pant", "a-tote"],
  },
  {
    id: "w-sweater-cable", slug: "sweater-de-punto-trenzado-mujer", name: "Sweater de punto trenzado",
    department: "mujer", category: "mujer-sweaters", collections: ["polo-classics", "punto"], garment: "sweater-cable",
    price: 8790, icon: true, featured: true, material: "Algodón", composition: "100 % algodón",
    care: CARE.wool, chart: "women-tops", sizes: SIZES.womenTops,
    colors: ["cream", "navy", "pink"],
    description: "El punto trenzado en versión femenina, con cuello redondo y terminaciones acanaladas. Para usar solo o anudado sobre los hombros.",
    details: ["Trenzas en cuerpo y mangas.", "Cuello, puños y bajo acanalados."],
    fitNotes: "Holgura relajada.", related: ["w-cardigan", "h-sweater-cable"], look: ["w-oxford", "w-skirt"],
  },
  {
    id: "w-cardigan", slug: "cardigan-de-algodon", name: "Cárdigan de algodón",
    department: "mujer", category: "mujer-sweaters", collections: ["punto"], garment: "cardigan",
    price: 7990, material: "Algodón", composition: "100 % algodón",
    care: CARE.cotton, chart: "women-tops", sizes: SIZES.womenTops,
    colors: ["navy", "cream", "red"],
    description: "Cárdigan de punto de algodón con escote en V y botones. Una capa que acompaña desde la mañana hasta la noche.",
    details: ["Escote en V.", "Cierre de botones.", "Puños y bajo acanalados."],
    fitNotes: "Holgura clásica.", related: ["w-sweater-cable"], look: ["w-polo-slim", "w-chino"],
  },
  {
    id: "w-shirt-dress", slug: "vestido-camisero-de-algodon", name: "Vestido camisero",
    department: "mujer", category: "mujer-vestidos", collections: ["summer-2026"], garment: "shirt-dress",
    price: 9290, isNew: true, featured: true, material: "Algodón", composition: "100 % algodón",
    care: CARE.cotton, chart: "women-tops", sizes: SIZES.womenTops,
    colors: ["bluestripe", "white", "navy"],
    description: "Vestido camisero de algodón con cuello de puntas, botones en toda la tapeta y cinturón del mismo tejido.",
    details: ["Cuello de puntas.", "Tapeta con botones.", "Cinturón desmontable.", "Largo a media pierna."],
    fitNotes: "Holgura relajada; se ajusta con el cinturón.", related: ["w-polo-dress"], look: ["a-tote", "a-cinto-trenzado"],
  },
  {
    id: "w-polo-dress", slug: "vestido-polo-de-pique", name: "Vestido polo de piqué",
    department: "mujer", category: "mujer-vestidos", collections: ["polo-classics", "summer-2026"], garment: "polo-dress",
    price: 7290, material: "Algodón", composition: "100 % algodón, tejido piqué",
    care: CARE.cotton, chart: "women-tops", sizes: SIZES.womenTops,
    colors: ["navy", "white", "pink"],
    description: "El polo de piqué llevado a vestido: cuello acanalado, tapeta de botones y una falda levemente evasé.",
    details: ["Cuello de punto acanalado.", "Tapeta de botones.", "Largo sobre la rodilla."],
    fitNotes: "Entallado en el torso.", related: ["w-polo-slim", "w-shirt-dress"], look: ["a-tote", "a-gorra-sarga"],
  },
  {
    id: "w-tee", slug: "remera-de-jersey-mujer", name: "Remera de jersey",
    department: "mujer", category: "mujer-remeras", collections: ["summer-2026"], garment: "tee",
    price: 3190, material: "Algodón", composition: "100 % algodón, jersey",
    care: CARE.cotton, chart: "women-tops", sizes: SIZES.womenTops,
    colors: ["white", "navy", "pink"],
    description: "Remera de jersey de algodón con cuello redondo. Simple, bien proporcionada.",
    details: ["Cuello redondo acanalado.", "Manga corta."],
    fitNotes: "Holgura clásica.", related: ["w-polo-slim"], look: ["w-chino", "a-gorra-sarga"],
  },
  {
    id: "w-chino", slug: "pantalon-chino-mujer", name: "Pantalón chino", fit: "Straight Fit",
    department: "mujer", category: "mujer-pantalones", collections: ["polo-classics"], garment: "chino",
    price: 6490, material: "Algodón", composition: "98 % algodón, 2 % elastano",
    care: CARE.cotton, chart: "women-pants", sizes: SIZES.womenPants,
    colors: ["khaki", "white", "navy"],
    description: "Chino de sarga de algodón de tiro medio y pierna recta. Una base que combina con todo el guardarropa.",
    details: ["Bolsillos delanteros sesgados.", "Cierre de bragueta con botón.", "Presillas para cinto."],
    fitNotes: "Pierna recta. Ver equivalencias en la guía de talles.", related: ["w-linen-pant", "h-chino-slim"], look: ["w-oxford", "a-cinto-cuero"],
  },
  {
    id: "w-linen-pant", slug: "pantalon-de-lino-mujer", name: "Pantalón de lino", fit: "Wide Leg",
    department: "mujer", category: "mujer-pantalones", collections: ["lino", "summer-2026"], garment: "chino",
    price: 6990, isNew: true, material: "Lino", composition: "100 % lino",
    care: CARE.linen, chart: "women-pants", sizes: SIZES.womenPants,
    colors: ["sand", "white", "navy"],
    description: "Pantalón de lino de pierna amplia y tiro alto, con pinzas delanteras. Fresco y con movimiento.",
    details: ["Pinzas delanteras.", "Bolsillos laterales.", "Cierre lateral oculto."],
    fitNotes: "Tiro alto, pierna amplia.", related: ["w-chino"], look: ["w-linen-shirt", "a-tote"],
  },
  {
    id: "w-skirt", slug: "pollera-plisada", name: "Pollera plisada",
    department: "mujer", category: "mujer-pantalones", collections: [], garment: "skirt",
    price: 7490, material: "Poliéster", composition: "100 % poliéster reciclado",
    care: ["Lavar a mano en frío.", "No retorcer.", "Colgar para secar; los pliegues se mantienen."], chart: "women-pants", sizes: SIZES.womenPants,
    colors: ["navy", "hunter", "cream"],
    description: "Pollera plisada de largo midi con cintura de botón. Acompaña un sweater de punto o una camisa Oxford.",
    details: ["Pliegues permanentes.", "Cierre lateral."],
    fitNotes: "Cintura natural.", related: ["w-chino"], look: ["w-sweater-cable", "a-cinto-cuero"],
  },
  // ── ACCESORIOS ──────────────────────────────────────────────
  {
    id: "a-gorra-sarga", slug: "gorra-de-sarga-de-algodon", name: "Gorra de sarga de algodón",
    department: "accesorios", category: "accesorios-gorras", collections: ["polo-classics", "summer-2026"], garment: "cap",
    price: 2990, icon: true, featured: true, material: "Algodón", composition: "100 % algodón, sarga",
    care: ["Limpiar a mano con agua fría.", "No lavar a máquina.", "Secar al aire."], chart: "one-size", sizes: SIZES.one,
    colors: ["navy", "white", "khaki", "red", "hunter"],
    description: "La gorra de béisbol de sarga de algodón, con seis paneles, visera curva y correa regulable de cuero en la nuca.",
    details: ["Seis paneles con ojales bordados.", "Visera curva.", "Correa regulable con hebilla."],
    fitNotes: "Talle único regulable.", related: ["a-tote"], look: ["h-polo-csf", "h-bermuda-chino"],
  },
  {
    id: "a-cinto-cuero", slug: "cinto-de-cuero", name: "Cinto de cuero",
    department: "accesorios", category: "accesorios-cintos", collections: ["polo-classics"], garment: "belt",
    price: 4490, material: "Cuero", composition: "Cuero vacuno; hebilla de metal",
    care: CARE.leather, chart: "belts", sizes: SIZES.belts,
    colors: ["brown", "black"],
    description: "Cinto de cuero liso con hebilla de metal pulido. El ancho justo para chinos y pantalones de vestir.",
    details: ["Ancho de 3,5 cm.", "Hebilla de metal.", "Pasador de cuero."],
    fitNotes: "Elegí el talle de cintura de tu pantalón.", related: ["a-cinto-trenzado", "a-billetera"], look: ["h-chino-slim", "h-oxford"],
  },
  {
    id: "a-cinto-trenzado", slug: "cinto-trenzado-elastizado", name: "Cinto trenzado",
    department: "accesorios", category: "accesorios-cintos", collections: ["summer-2026"], garment: "belt-braided",
    price: 3790, isNew: true, material: "Algodón", composition: "Trenza de algodón y elastano; terminaciones de cuero",
    care: CARE.leather, chart: "belts", sizes: SIZES.belts,
    colors: ["navy", "khaki", "red"],
    description: "Cinto trenzado y elastizado, con terminaciones de cuero. La hebilla entra en cualquier punto de la trenza.",
    details: ["Trenza elastizada.", "Hebilla de metal.", "Terminaciones de cuero."],
    fitNotes: "Elegí el talle de cintura de tu pantalón.", related: ["a-cinto-cuero"], look: ["h-bermuda-chino", "h-polo-csf"],
  },
  {
    id: "a-tote", slug: "bolso-tote-de-lona", name: "Bolso tote de lona",
    department: "accesorios", category: "accesorios-bolsos", collections: ["summer-2026"], garment: "tote",
    price: 6290, isNew: true, featured: true, material: "Lona de algodón", composition: "100 % algodón; detalles de cuero",
    care: CARE.canvas, chart: "one-size", sizes: SIZES.one,
    colors: ["natural", "navy"],
    description: "Tote amplio de lona de algodón con asas de cuero y bolsillo exterior. Para la playa, el mercado o el día a día.",
    details: ["Asas de cuero.", "Bolsillo exterior.", "Medidas aproximadas: 45 × 35 × 15 cm."],
    fitNotes: "Talle único.", related: ["a-gorra-sarga"], look: ["w-linen-shirt", "w-linen-pant"],
  },
  {
    id: "a-billetera", slug: "billetera-de-cuero", name: "Billetera de cuero",
    department: "accesorios", category: "accesorios-pequenos", collections: [], garment: "wallet",
    price: 4990, material: "Cuero", composition: "Cuero vacuno",
    care: CARE.leather, chart: "one-size", sizes: SIZES.one,
    colors: ["brown", "black", "navy"],
    description: "Billetera plegable de cuero liso con espacios para tarjetas y compartimento para billetes.",
    details: ["Seis espacios para tarjetas.", "Compartimento para billetes.", "Costuras visibles."],
    fitNotes: "Talle único.", related: ["a-cinto-cuero"], look: ["a-cinto-cuero"],
  },
  {
    id: "a-medias", slug: "medias-de-algodon-pack-de-tres", name: "Medias de algodón, pack de tres",
    department: "accesorios", category: "accesorios-pequenos", collections: [], garment: "socks",
    price: 2290, material: "Algodón", composition: "Algodón, poliamida y elastano",
    care: CARE.cotton, chart: "one-size", sizes: SIZES.one,
    colors: ["navy", "white", "grey"],
    description: "Tres pares de medias de algodón peinado con puño acanalado.",
    details: ["Pack de tres pares.", "Puño acanalado.", "Talle único (39–45)."],
    fitNotes: "Talle único.", related: ["a-billetera"], look: [],
  },
];

/** Looks de "Shop the Look" (por defecto; editables desde el administrador). */
export const LOOKS = [
  { id: "look-costa", title: "En la costa", subtitle: "Lino, bermuda y gorra para el verano", productIds: ["h-linen-shirt", "h-bermuda-chino", "a-gorra-sarga", "a-cinto-trenzado"] },
  { id: "look-club", title: "Fin de semana en el club", subtitle: "Piqué, chino y cuero", productIds: ["w-polo-slim", "w-chino", "a-cinto-cuero", "a-tote"] },
  { id: "look-ciudad", title: "Noches frescas", subtitle: "Oxford y punto trenzado", productIds: ["h-oxford", "h-sweater-cable", "h-chino-slim"] },
];
