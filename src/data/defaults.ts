/**
 * Configuración comercial y contenido por defecto del prototipo.
 * TODOS los valores comerciales (costos, plazos, cuotas, beneficios) son
 * PROPUESTAS DE DEMOSTRACIÓN pendientes de aprobación ("confirmed: false").
 * Se editan desde /admin/configuracion y /admin/contenido.
 */
import { LOOKS } from "./catalog";

export interface PaymentMethodConfig {
  id: string;
  label: string;
  kind: "card" | "wallet" | "cash" | "transfer" | "giftcard";
  enabled: boolean;
  provider: "sandbox" | "mercadopago" | "manual";
  installments?: { max: number; interestFree: number };
  note?: string;
}
export interface ShippingMethodConfig { enabled: boolean; label: string; cost: number; minDays: number; maxDays: number; note?: string }
export interface ShippingZoneConfig {
  id: string;
  name: string;
  departments: string[];
  /** Si se define, la zona aplica solo a estas localidades del/los departamento(s) */
  localities?: string[];
  carrier: string;
  methods: { standard: ShippingMethodConfig; express: ShippingMethodConfig };
}

export const DEFAULT_SETTINGS = {
  payments: {
    mode: "sandbox" as "sandbox" | "live",
    confirmed: false,
    methods: [
      { id: "visa", label: "Visa", kind: "card", enabled: true, provider: "sandbox", installments: { max: 12, interestFree: 6 }, note: "Crédito" },
      { id: "mastercard", label: "Mastercard", kind: "card", enabled: true, provider: "sandbox", installments: { max: 12, interestFree: 6 }, note: "Crédito" },
      { id: "oca", label: "OCA", kind: "card", enabled: true, provider: "sandbox", installments: { max: 12, interestFree: 6 }, note: "Crédito" },
      { id: "amex", label: "American Express", kind: "card", enabled: false, provider: "sandbox", installments: { max: 6, interestFree: 3 }, note: "Crédito" },
      { id: "debit", label: "Tarjeta de débito", kind: "card", enabled: true, provider: "sandbox", installments: { max: 1, interestFree: 1 }, note: "Visa Débito, Maestro y otras" },
      { id: "mercadopago", label: "Mercado Pago", kind: "wallet", enabled: true, provider: "sandbox", note: "Saldo o tarjetas guardadas en tu cuenta de Mercado Pago" },
      { id: "abitab", label: "Abitab", kind: "cash", enabled: true, provider: "sandbox", note: "Pagás en efectivo con un código, dentro del plazo indicado" },
      { id: "redpagos", label: "Redpagos", kind: "cash", enabled: true, provider: "sandbox", note: "Pagás en efectivo con un código, dentro del plazo indicado" },
      { id: "transfer", label: "Transferencia bancaria", kind: "transfer", enabled: false, provider: "manual", note: "Confirmación manual del pago" },
      { id: "paypal", label: "PayPal", kind: "wallet", enabled: false, provider: "sandbox", note: "Procesa en USD: evaluar conveniencia" },
      { id: "giftcard", label: "Gift card", kind: "giftcard", enabled: false, provider: "manual", note: "Requiere un sistema de gift cards" },
    ] as PaymentMethodConfig[],
  },
  bank_promotions: {
    confirmed: false,
    items: [
      { id: "promo-1", bank: "Banco a definir", description: "Ejemplo: 20 % de descuento los jueves con tarjetas de crédito del banco.", enabled: false },
    ],
  },
  shipping: {
    confirmed: false,
    freeShippingThreshold: 9000 as number | null,
    zones: [
      {
        id: "montevideo", name: "Montevideo", departments: ["Montevideo"], carrier: "A definir (ej.: The Way, DAC, UES)",
        methods: {
          standard: { enabled: true, label: "Envío estándar", cost: 190, minDays: 1, maxDays: 3 },
          express: { enabled: true, label: "Envío en el día", cost: 390, minDays: 0, maxDays: 0, note: "Comprando antes de las 13 h, de lunes a viernes" },
        },
      },
      {
        id: "metropolitana", name: "Ciudad de la Costa y área metropolitana", departments: ["Canelones", "San José"],
        localities: ["Ciudad de la Costa", "Las Piedras", "La Paz", "Pando", "Barros Blancos", "Paso Carrasco", "Progreso", "Colonia Nicolich", "Joaquín Suárez", "Toledo", "Salinas", "Atlántida", "Ciudad del Plata"],
        carrier: "A definir",
        methods: {
          standard: { enabled: true, label: "Envío estándar", cost: 250, minDays: 2, maxDays: 4 },
          express: { enabled: false, label: "Envío express", cost: 450, minDays: 1, maxDays: 1 },
        },
      },
      {
        id: "interior", name: "Interior del país", departments: ["*"], carrier: "A definir (ej.: DAC, UES)",
        methods: {
          standard: { enabled: true, label: "Envío estándar", cost: 290, minDays: 3, maxDays: 6 },
          express: { enabled: false, label: "Envío express", cost: 590, minDays: 1, maxDays: 2 },
        },
      },
    ] as ShippingZoneConfig[],
  },
  pickup: {
    enabled: true,
    confirmed: false,
    free: true,
    cost: 0,
    holdDays: 15,
    requireDocument: true,
    allowThirdParty: true,
    readyFromStoreText: "Listo en 2 horas hábiles",
    readyFromWarehouseText: "Listo en 1 a 2 días hábiles",
  },
  omnichannel: {
    confirmed: false,
    exchangeInStore: true,
    shipFromStore: true,
    storeAvailabilityOnProduct: true,
    reserveAndPayInStore: false,
    pickupPoints: false,
    assistedSales: true,
  },
  policies: {
    confirmed: false,
    exchangeDays: 30,
    withdrawalDays: 10,
    withdrawalButton: true,
    claimsHours: 48,
    returnShippingPaidBy: "Cliente, salvo producto con defecto",
  },
  checkout: {
    reservationMinutes: 60,
    cashPaymentHoldHours: 72,
    guestCheckout: true,
  },
  store_contact: {
    confirmed: false,
    email: "" as string,
    phone: "" as string,
    whatsapp: "" as string,
    instagram: "" as string,
  },
};

export type Settings = typeof DEFAULT_SETTINGS;

export const DEFAULT_CONTENT = {
  announcement: {
    enabled: true,
    messages: [
      { text: "Summer 2026: la nueva colección, online y en Boulevard Punta Carretas", href: "/colecciones/summer-2026" },
      { text: "Comprá online y retirá en la tienda", href: "/envios-y-retiros" },
    ],
  },
  hero: {
    eyebrow: "Summer 2026",
    title: "Días largos, lino y piqué",
    subtitle: "La colección de verano para la ciudad y la costa.",
    imageLeft: "/media/editorial/hero-mujer-lino.jpg",
    imageLeftAlt: "Mujer con camisa blanca de lino frente al mar",
    imageRight: "/media/editorial/hero-hombre-polo.jpg",
    imageRightAlt: "Hombre con polo blanco de manga corta",
    ctas: [
      { label: "Comprar Mujer", href: "/mujer" },
      { label: "Comprar Hombre", href: "/hombre" },
    ],
  },
  discover: [
    { label: "Hombre", href: "/hombre", image: "/media/editorial/tenis-hombre.jpg", alt: "Hombre sentado junto a una pared blanca con raqueta de tenis" },
    { label: "Mujer", href: "/mujer", image: "/media/editorial/mujer-camisa-mar.jpg", alt: "Mujer con camisa blanca sentada frente al mar" },
    { label: "Accesorios", href: "/accesorios", image: "/media/editorial/accesorios-chinos.jpg", alt: "Pantalón chino, sweater, cinto de cuero y botas sobre fondo azul" },
  ],
  icons: {
    title: "Polo Classics",
    text: "Las piezas que definen el guardarropa de la marca, temporada tras temporada.",
    productIds: ["h-polo-csf", "h-oxford", "h-sweater-cable", "a-gorra-sarga", "h-chino-slim", "w-polo-slim"],
  },
  editorial: {
    eyebrow: "Nueva colección",
    title: "Summer 2026",
    text: "Lino liviano, piqué de algodón y rayas finas. Una colección pensada para los días de sol y las noches frescas junto al mar.",
    imageMain: "/media/editorial/velero.jpg",
    imageMainAlt: "Hombre a bordo de un velero navegando cerca de la costa",
    imageSide: "/media/editorial/playa-caminata.jpg",
    imageSideAlt: "Mujer con conjunto claro caminando por la playa",
    productIds: ["h-linen-shirt", "w-shirt-dress", "h-swim", "a-tote"],
    href: "/colecciones/summer-2026",
  },
  looks: LOOKS,
  featured: {
    title: "Novedades",
    productIds: [] as string[],
  },
  world: {
    eyebrow: "The World of Polo",
    title: "El club, el campo y la costa",
    text: "La línea toma su nombre del polo, el deporte ecuestre por excelencia. De ese universo vienen su paleta, sus materiales nobles y una manera de vestir clásica, sin estridencias.",
    imageMain: "/media/editorial/polo-galope.jpg",
    imageMainAlt: "Jugador de polo a caballo durante un partido",
    imageA: "/media/editorial/picadero.jpg",
    imageAAlt: "Jinete en un picadero cubierto con grandes ventanales",
    imageB: "/media/editorial/establo.jpg",
    imageBAlt: "Amazona junto a su caballo en un establo",
    href: "/historia",
  },
  store: {
    title: "Polo Ralph Lauren en Uruguay",
    text: "La tienda de Boulevard Punta Carretas reúne las colecciones de hombre y mujer. Comprá online y retirá allí, o consultá disponibilidad antes de ir.",
    image: "/media/editorial/punta-del-este.jpg",
    imageAlt: "Vista aérea de la costa uruguaya",
  },
};

export type Content = typeof DEFAULT_CONTENT;
