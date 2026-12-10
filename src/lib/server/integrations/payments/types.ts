import type { PaymentStatus } from "@/lib/commerce/types";

/**
 * Contrato común para pasarelas de pago. La tienda nunca recibe ni almacena
 * datos de tarjeta: el cliente completa el pago en el entorno del proveedor
 * (redirect / checkout alojado) y el estado llega por webhook firmado.
 */
export interface CheckoutRequest {
  paymentId: string;
  orderNumber: string;
  amount: number;
  currency: "UYU";
  method: string;
  installments: number;
  payer: { email: string; firstName: string; lastName: string };
  items: { title: string; quantity: number; unitPrice: number }[];
  returnUrl: string;
  notificationUrl: string;
}

export interface CheckoutSession { redirectUrl: string; providerRef?: string }

export interface PaymentUpdate {
  provider: string;
  eventId: string;
  paymentId: string;
  status: PaymentStatus;
  providerRef?: string;
  reason?: string;
  voucherCode?: string;
}

export interface PaymentProvider {
  id: string;
  label: string;
  /** Nivel de madurez de la integración (ver docs/06-integraciones.md) */
  readiness: "sandbox" | "pending-credentials";
  isConfigured(): boolean;
  createCheckout(req: CheckoutRequest): Promise<CheckoutSession>;
  /** Verifica la firma del webhook y lo traduce a un PaymentUpdate (o null si se ignora). */
  parseWebhook(req: Request, rawBody: string): Promise<PaymentUpdate | null>;
}
