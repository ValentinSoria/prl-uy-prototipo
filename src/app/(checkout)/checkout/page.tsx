import type { Metadata } from "next";
import { CheckoutFlow } from "@/components/checkout/CheckoutFlow";
import { getPickupLocations, getSettings } from "@/lib/server/repositories/settings";
import { currentCustomer } from "@/lib/server/services/auth";
import { q } from "@/lib/server/db/client";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function Page() {
  const [settings, locations, customer] = await Promise.all([getSettings(), getPickupLocations(), currentCustomer()]);
  const addresses = customer
    ? await q<{ id: string; label: string | null; first_name: string; last_name: string; phone: string | null; department: string; city: string; street: string; number: string; apartment: string | null; postal_code: string | null; notes: string | null }>(
        "select * from customer_addresses where customer_id = $1 order by is_default desc, created_at desc", [customer.id])
    : [];
  return (
    <>
      <p className="eyebrow text-muted">Tu compra</p>
      <h1 className="display-lg mt-3">Finalizar compra</h1>
      <CheckoutFlow
        methods={settings.payments.methods.filter((m) => m.enabled)}
        pickupEnabled={settings.pickup.enabled && locations.length > 0}
        pickupLocations={locations.map((l) => ({ id: l.id, name: l.name, address: `${l.address ?? ""}, ${l.city ?? ""}`, hours: l.hours.map((h) => `${h.days}: ${h.hours}`).join(" · ") }))}
        pickup={{ free: settings.pickup.free, requireDocument: settings.pickup.requireDocument, allowThirdParty: settings.pickup.allowThirdParty, holdDays: settings.pickup.holdDays, readyFromStoreText: settings.pickup.readyFromStoreText, readyFromWarehouseText: settings.pickup.readyFromWarehouseText }}
        cashHoldHours={settings.checkout.cashPaymentHoldHours}
        reservationMinutes={settings.checkout.reservationMinutes}
        customer={customer ? { email: customer.email, firstName: customer.first_name ?? "", lastName: customer.last_name ?? "", phone: customer.phone ?? "", document: customer.document ?? "" } : null}
        addresses={addresses.map((a) => ({ id: a.id, label: a.label, firstName: a.first_name, lastName: a.last_name, phone: a.phone ?? "", department: a.department, city: a.city, street: a.street, number: a.number, apartment: a.apartment ?? "", postalCode: a.postal_code ?? "", notes: a.notes ?? "" }))}
        sandbox={settings.payments.mode === "sandbox"}
      />
    </>
  );
}
