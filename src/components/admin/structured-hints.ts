/**
 * Descripción de los formularios estructurados del panel (contenido y configuración).
 * El tipo de cada campo sale del valor por defecto; estas pistas solo agregan
 * etiquetas, listas de opciones y comportamiento especial.
 */
export interface FieldHints {
  labels: Record<string, string>;
  help?: Record<string, string>;
  enums?: Record<string, { value: string; label: string; disabled?: boolean }[]>;
  /** Claves que no se editan (se envían ocultas). */
  readonly?: string[];
  /** Números que pueden quedar vacíos (null). */
  nullableNumbers?: string[];
  /** Claves que se omiten si quedan vacías. */
  optional?: string[];
  /** Listas de objetos sin agregar ni quitar elementos. */
  fixedArrays?: string[];
  textareas?: string[];
  /** Listas de IDs de producto (se validan contra el catálogo). */
  productLists?: string[];
  /** Nombre singular para "Agregar …" en listas de objetos. */
  itemNames?: Record<string, string>;
}

const COMMON: Record<string, string> = {
  enabled: "Activo", confirmed: "Valores confirmados por la marca", title: "Título", subtitle: "Bajada", eyebrow: "Antetítulo",
  text: "Texto", label: "Texto", href: "Enlace", id: "Identificador", note: "Aclaración",
};

export const CONTENT_SECTIONS: { key: string; title: string; description: string }[] = [
  { key: "announcement", title: "Barra de anuncios", description: "Mensajes rotativos sobre el encabezado de la tienda." },
  { key: "hero", title: "Portada principal", description: "Primer bloque de la página de inicio." },
  { key: "discover", title: "Accesos por categoría", description: "Tres imágenes con enlace debajo de la portada." },
  { key: "icons", title: "Polo Classics", description: "Selección de productos emblemáticos." },
  { key: "editorial", title: "Colección destacada", description: "Bloque editorial con productos de la colección." },
  { key: "looks", title: "Looks", description: "Combinaciones de productos para comprar juntas." },
  { key: "featured", title: "Novedades", description: "Si la lista queda vacía, se muestran los últimos productos publicados." },
  { key: "world", title: "The World of Polo", description: "Bloque de marca con enlace a Historia." },
  { key: "store", title: "Bloque de la tienda", description: "Presentación de la tienda de Boulevard Punta Carretas." },
];

export const CONTENT_HINTS: FieldHints = {
  labels: {
    ...COMMON, enabled: "Visible", messages: "Mensajes", ctas: "Botones", imageLeft: "Imagen izquierda", imageLeftAlt: "Descripción de la imagen izquierda",
    imageRight: "Imagen derecha", imageRightAlt: "Descripción de la imagen derecha", image: "Imagen", alt: "Descripción de la imagen",
    imageMain: "Imagen principal", imageMainAlt: "Descripción de la imagen principal", imageSide: "Imagen secundaria", imageSideAlt: "Descripción de la imagen secundaria",
    imageA: "Imagen A", imageAAlt: "Descripción de la imagen A", imageB: "Imagen B", imageBAlt: "Descripción de la imagen B", productIds: "Productos",
    looks: "Looks", discover: "Accesos",
  },
  help: {
    productIds: "Un producto por línea: código (ej.: h-polo-csf) o dirección (slug). El código figura en Productos.",
    href: "Ruta interna (ej.: /hombre) o dirección https://",
  },
  readonly: ["id"],
  textareas: ["text", "subtitle"],
  productLists: ["productIds"],
  itemNames: { messages: "mensaje", ctas: "botón", discover: "acceso", looks: "look", "": "elemento" },
};

export const SETTINGS_SECTIONS: { key: string; title: string; description: string }[] = [
  { key: "payments", title: "Medios de pago y cuotas", description: "Qué medios se ofrecen en el checkout, con cuántas cuotas y por qué proveedor se procesan." },
  { key: "bank_promotions", title: "Beneficios bancarios", description: "Se muestran en la ficha de producto y en Envíos, retiros y pagos. No aplican descuentos automáticos." },
  { key: "shipping", title: "Envíos y zonas", description: "Costos, plazos y transportista por zona. Las zonas se evalúan en orden: primero las que tienen localidades, luego por departamento y por último la zona con «*»." },
  { key: "pickup", title: "Retiro en tienda", description: "Condiciones del Click & Collect." },
  { key: "omnichannel", title: "Servicios omnicanal", description: "Servicios que se comunican en Nuestra tienda y en las fichas de producto." },
  { key: "policies", title: "Cambios, devoluciones y arrepentimiento", description: "Plazos que se muestran al cliente y que el sistema usa para validar solicitudes." },
  { key: "checkout", title: "Checkout y reservas", description: "Tiempos de reserva de stock mientras se completa el pago." },
  { key: "store_contact", title: "Canales de contacto", description: "Si un canal queda vacío, la tienda lo muestra como «a confirmar»." },
];

export const SETTINGS_HINTS: FieldHints = {
  labels: {
    ...COMMON,
    mode: "Modo de cobro", methods: "Medios de pago", kind: "Tipo", provider: "Procesador", installments: "Cuotas", max: "Cuotas máximas", interestFree: "Sin recargo hasta",
    items: "Beneficios", bank: "Banco o emisor", description: "Descripción",
    freeShippingThreshold: "Envío sin costo desde ($)", zones: "Zonas", name: "Nombre", departments: "Departamentos", localities: "Localidades (opcional)",
    carrier: "Transportista", standard: "Envío estándar", express: "Envío rápido", cost: "Costo ($)", minDays: "Plazo mínimo (días hábiles)", maxDays: "Plazo máximo (días hábiles)",
    free: "Retiro sin costo", holdDays: "Días que se guarda el pedido", requireDocument: "Pedir documento al retirar", allowThirdParty: "Permitir retiro por terceros",
    readyFromStoreText: "Plazo si hay stock en la tienda", readyFromWarehouseText: "Plazo si sale del depósito",
    exchangeInStore: "Cambios de compras online en la tienda", shipFromStore: "Envíos desde la tienda", storeAvailabilityOnProduct: "Mostrar disponibilidad en tienda en la ficha",
    reserveAndPayInStore: "Reservar online y pagar en la tienda", pickupPoints: "Puntos de retiro de terceros", assistedSales: "Venta asistida (WhatsApp o videollamada)",
    exchangeDays: "Plazo para cambios (días corridos)", withdrawalDays: "Plazo de arrepentimiento (días corridos)", withdrawalButton: "Mostrar botón de arrepentimiento",
    claimsHours: "Plazo para reclamar faltantes o daños (horas)", returnShippingPaidBy: "Costo del envío de devolución a cargo de",
    reservationMinutes: "Reserva de stock durante el pago (minutos)", cashPaymentHoldHours: "Plazo para pagar en efectivo (horas)", guestCheckout: "Permitir comprar sin cuenta",
    email: "Correo", phone: "Teléfono", whatsapp: "WhatsApp", instagram: "Instagram",
    "methods.label": "Nombre visible", "zones.methods": "Métodos de envío",
    "zones.methods.standard.label": "Nombre visible", "zones.methods.express.label": "Nombre visible",
  },
  help: {
    mode: "El cobro real requiere credenciales del procesador, contrato comercial y pruebas aprobadas.",
    provider: "«Prueba» usa el simulador. Un procesador sin credenciales cae automáticamente en modo de prueba.",
    departments: "Uno por línea. «*» = resto del país.",
    localities: "Uno por línea. Si se completa, la zona solo aplica a esas localidades.",
    freeShippingThreshold: "Vacío = sin envío gratis por monto.",
    withdrawalDays: "Ver docs/01-investigacion.md: la Ley 17.250 prevé 5 días hábiles y una norma de 2025–2026 llevaría el plazo a 10 días corridos. Validar con asesoría legal.",
    whatsapp: "Número con código de país, sin espacios (ej.: 59899123456).",
    instagram: "Usuario sin @.",
  },
  enums: {
    mode: [{ value: "sandbox", label: "Prueba (sin cobro real)" }, { value: "live", label: "Producción (bloqueado en el prototipo)", disabled: true }],
    provider: [{ value: "sandbox", label: "Prueba (simulador)" }, { value: "mercadopago", label: "Mercado Pago (nivel C)" }, { value: "manual", label: "Confirmación manual" }],
  },
  readonly: ["id", "kind"],
  nullableNumbers: ["freeShippingThreshold"],
  optional: ["localities", "note"],
  fixedArrays: ["methods"],
  itemNames: { items: "beneficio", zones: "zona", "": "elemento" },
};

export const KIND_LABEL: Record<string, string> = { card: "Tarjeta", wallet: "Billetera", cash: "Efectivo", transfer: "Transferencia", giftcard: "Gift card" };
