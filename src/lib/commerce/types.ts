// Tipos compartidos entre servidor y cliente. Sin dependencias de servidor.

export type Department = "hombre" | "mujer" | "accesorios";
export type ImageKind = "front" | "back" | "detail" | "lifestyle";

export interface ProductImage {
  url: string;
  kind: ImageKind;
  alt: string;
}

export interface ProductColor {
  id: string;
  code: string;
  name: string;
  hex: string;
  hex2: string | null;
  pattern: string;
  family: string;
  images: ProductImage[];
}

export interface Variant {
  id: string;
  sku: string;
  colorId: string;
  size: string;
  sizeSort: number;
  price: number;
  /** Unidades vendibles online (stock - reservas) sumando ubicaciones habilitadas */
  available: number;
  /** Unidades disponibles en tiendas con retiro habilitado */
  pickupAvailable: number;
  active: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  fit: string | null;
  description: string;
  department: Department;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  collectionIds: string[];
  garment: string;
  material: string | null;
  composition: string | null;
  care: string[];
  details: string[];
  fitNotes: string | null;
  price: number;
  compareAtPrice: number | null;
  isNew: boolean;
  featured: boolean;
  isIcon: boolean;
  status: "active" | "draft" | "archived";
  sizeChart: string | null;
  relatedIds: string[];
  completeLookIds: string[];
  colors: ProductColor[];
  variants: Variant[];
  isDemo: boolean;
}

export interface ProductCardColor {
  code: string;
  name: string;
  hex: string;
  hex2: string | null;
  pattern: string;
  image: string;
  hoverImage: string | null;
  alt: string;
}

export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  fit: string | null;
  price: number;
  compareAtPrice: number | null;
  isNew: boolean;
  department: Department;
  categoryName: string;
  colors: ProductCardColor[];
  available: boolean;
}

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "preparing"
  | "ready_for_pickup"
  | "shipped"
  | "delivered"
  | "picked_up"
  | "cancelled"
  | "refunded";

export type PaymentStatus = "pending" | "approved" | "rejected" | "cancelled" | "refunded";
export type Fulfillment = "shipping" | "pickup";

export interface CartLine {
  variantId: string;
  qty: number;
}

/** Línea de carrito validada por el servidor (precio y stock vigentes) */
export interface QuotedLine {
  variantId: string;
  productId: string;
  slug: string;
  sku: string;
  name: string;
  fit: string | null;
  colorCode: string;
  colorName: string;
  size: string;
  image: string;
  unitPrice: number;
  qty: number;
  requestedQty: number;
  available: number;
  pickupAvailable: number;
  lineTotal: number;
  issue: null | "out_of_stock" | "qty_reduced" | "unavailable";
  sizes: { size: string; variantId: string; available: number }[];
  colors: { code: string; name: string; hex: string; variantIdForSize: string | null }[];
}

export interface Quote {
  lines: QuotedLine[];
  subtotal: number;
  discount: number;
  shippingCost: number | null;
  total: number;
  promo: { code: string; description: string; kind: string } | null;
  promoError: string | null;
  freeShipping: boolean;
  itemCount: number;
  issues: string[];
}
