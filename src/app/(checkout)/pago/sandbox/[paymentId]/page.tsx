import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { q1 } from "@/lib/server/db/client";
import { sandboxLinkToken } from "@/lib/server/integrations/payments/providers";
import { safeEqual } from "@/lib/server/security/crypto";
import { getSettings } from "@/lib/server/repositories/settings";
import { SandboxGateway } from "@/components/checkout/SandboxGateway";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Pasarela de pruebas", robots: { index: false } };

/** Pasarela SIMULADA (sandbox). Reemplaza la pantalla del proveedor real en la demo. */
export default async function Page(props: PageProps<"/pago/sandbox/[paymentId]">) {
  if (process.env.DEMO_MODE === "false") notFound();
  const [{ paymentId }, sp] = await Promise.all([props.params, props.searchParams]);
  const t = typeof sp.t === "string" ? sp.t : "";
  if (!/^[0-9a-f-]{36}$/i.test(paymentId) || !t || !safeEqual(t, sandboxLinkToken(paymentId))) notFound();
  const pay = await q1<{ id: string; method: string; status: string; amount: number; installments: number; number: string; access_token: string; order_status: string }>(
    `select p.id, p.method, p.status, p.amount, p.installments, o.number, o.access_token, o.status as order_status from payments p join orders o on o.id = p.order_id where p.id = $1 and p.provider = 'sandbox'`, [paymentId]);
  if (!pay) notFound();
  const settings = await getSettings();
  const method = settings.payments.methods.find((m) => m.id === pay.method);
  return (
    <div className="mx-auto max-w-xl">
      <div className="border border-dashed border-warning/60 bg-warning-bg px-4 py-3 text-[13px] text-warning">
        <strong>Pasarela de pruebas.</strong> Esta pantalla reemplaza a la del medio de pago real (Mercado Pago, banco, etc.). No ingreses datos de tarjeta: elegí el resultado a simular.
      </div>
      <div className="mt-6 border border-line bg-paper p-6 sm:p-8">
        <p className="eyebrow text-muted">Pago del pedido {pay.number}</p>
        <p className="display-md mt-3 tabular">{formatPrice(pay.amount)}</p>
        <p className="mt-1 text-[14px] text-muted">{method?.label ?? pay.method}{pay.installments > 1 ? ` · ${pay.installments} cuotas` : ""}</p>
        <SandboxGateway paymentId={pay.id} t={t} status={pay.status} orderStatus={pay.order_status} isCash={method?.kind === "cash"} returnUrl={`/pedidos/${pay.access_token}`} />
      </div>
    </div>
  );
}
