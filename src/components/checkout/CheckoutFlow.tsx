"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore } from "@/lib/client/store";
import { useQuote, type DeliveryDTO } from "@/lib/client/useQuote";
import { track } from "@/lib/client/analytics";
import { formatDeliveryWindow, installmentOptions } from "@/lib/commerce/rules";
import { isValidCI, isValidEmail, isValidPostalCode, isValidRUT, isValidUYPhone } from "@/lib/commerce/validation";
import type { PaymentMethodConfig } from "@/data/defaults";
import { DEPARTMENTS_UY, cx, formatPrice, uuid } from "@/lib/utils";
import { IconAlert, IconCheck, IconLock, IconStore, IconTruck } from "../ui/icons";

export interface CheckoutProps {
  methods: PaymentMethodConfig[];
  pickupEnabled: boolean;
  pickupLocations: { id: string; name: string; address: string; hours: string }[];
  pickup: { free: boolean; requireDocument: boolean; allowThirdParty: boolean; holdDays: number; readyFromStoreText: string; readyFromWarehouseText: string };
  cashHoldHours: number;
  reservationMinutes: number;
  customer: { email: string; firstName: string; lastName: string; phone: string; document: string } | null;
  addresses: { id: string; label: string | null; firstName: string; lastName: string; phone: string; department: string; city: string; street: string; number: string; apartment: string; postalCode: string; notes: string }[];
  sandbox: boolean;
}

interface Form {
  email: string; firstName: string; lastName: string; phone: string; document: string; marketingOptIn: boolean;
  deliveryType: "shipping" | "pickup" | ""; locationId: string; pickupWho: "self" | "other"; pickupFirstName: string; pickupLastName: string; pickupDocument: string;
  addrFirstName: string; addrLastName: string; addrPhone: string; department: string; city: string; street: string; number: string; apartment: string; postalCode: string; addrNotes: string;
  shippingMethod: "standard" | "express";
  billingType: "final" | "rut"; rut: string; businessName: string; billingAddress: string;
  methodId: string; installments: number; notes: string; acceptTerms: boolean;
}
const EMPTY: Form = {
  email: "", firstName: "", lastName: "", phone: "", document: "", marketingOptIn: false,
  deliveryType: "", locationId: "", pickupWho: "self", pickupFirstName: "", pickupLastName: "", pickupDocument: "",
  addrFirstName: "", addrLastName: "", addrPhone: "", department: "Montevideo", city: "", street: "", number: "", apartment: "", postalCode: "", addrNotes: "",
  shippingMethod: "standard", billingType: "final", rut: "", businessName: "", billingAddress: "", methodId: "", installments: 1, notes: "", acceptTerms: false,
};
const STORAGE = "prl.checkout.v1";
const STEPS = ["Contacto", "Entrega", "Facturación", "Pago", "Revisión"] as const;
type Errors = Partial<Record<keyof Form, string>>;

const validDoc = (v: string) => (/^[\d.\-\s]+$/.test(v) ? isValidCI(v) : /^[A-Za-z0-9]{5,20}$/.test(v));

function validateStep(step: number, f: Form, p: CheckoutProps): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (!isValidEmail(f.email)) e.email = "Ingresá un correo válido.";
    if (!f.firstName.trim()) e.firstName = "Ingresá tu nombre.";
    if (!f.lastName.trim()) e.lastName = "Ingresá tu apellido.";
    if (!isValidUYPhone(f.phone)) e.phone = "Ingresá un celular o teléfono uruguayo (ej.: 099 123 456).";
    if (f.document && !validDoc(f.document)) e.document = "Revisá el número de documento (cédula con dígito verificador).";
  }
  if (step === 1) {
    if (!f.deliveryType) e.deliveryType = "Elegí cómo querés recibir tu pedido.";
    if (f.deliveryType === "pickup") {
      if (!f.locationId) e.locationId = "Elegí la tienda de retiro.";
      if (f.pickupWho === "self" && p.pickup.requireDocument && !f.document) e.document = "Para retirar necesitamos tu documento. Agregalo en Contacto.";
      if (f.pickupWho === "other") {
        if (!f.pickupFirstName.trim()) e.pickupFirstName = "Ingresá el nombre.";
        if (!f.pickupLastName.trim()) e.pickupLastName = "Ingresá el apellido.";
        if (!validDoc(f.pickupDocument)) e.pickupDocument = "Ingresá un documento válido.";
      }
    }
    if (f.deliveryType === "shipping") {
      if (!f.addrFirstName.trim()) e.addrFirstName = "Ingresá el nombre de quien recibe.";
      if (!f.addrLastName.trim()) e.addrLastName = "Ingresá el apellido.";
      if (!isValidUYPhone(f.addrPhone)) e.addrPhone = "Ingresá un teléfono de contacto válido.";
      if (!f.department) e.department = "Elegí el departamento.";
      if (f.city.trim().length < 2) e.city = "Ingresá la localidad o barrio.";
      if (f.street.trim().length < 2) e.street = "Ingresá la calle.";
      if (!f.number.trim()) e.number = "Ingresá el número de puerta (o «S/N»).";
      if (f.postalCode && !isValidPostalCode(f.postalCode)) e.postalCode = "El código postal tiene 5 dígitos.";
    }
  }
  if (step === 2 && f.billingType === "rut") {
    if (!isValidRUT(f.rut)) e.rut = "El RUT no es válido. Son 12 dígitos con dígito verificador.";
    if (f.businessName.trim().length < 2) e.businessName = "Ingresá la razón social.";
    if (f.billingAddress.trim().length < 4) e.billingAddress = "Ingresá el domicilio fiscal.";
  }
  if (step === 3 && !f.methodId) e.methodId = "Elegí un medio de pago.";
  if (step === 4 && !f.acceptTerms) e.acceptTerms = "Para confirmar necesitás aceptar los términos y condiciones.";
  return e;
}

export function CheckoutFlow(props: CheckoutProps) {
  const store = useStore();
  const [f, setF] = useState<Form>(EMPTY);
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const idemKey = useRef<string>("");
  const stepRefs = useRef<(HTMLElement | null)[]>([]);

  // Restaurar datos (si la persona vuelve atrás o recarga, no pierde lo cargado)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE);
      const saved = raw ? JSON.parse(raw) as { f: Form; step: number; maxStep: number; key: string } : null;
      const base = { ...EMPTY, ...(saved?.f ?? {}) };
      if (props.customer && !saved) Object.assign(base, { email: props.customer.email, firstName: props.customer.firstName, lastName: props.customer.lastName, phone: props.customer.phone, document: props.customer.document });
      if (!base.locationId && props.pickupLocations[0]) base.locationId = props.pickupLocations[0].id;
      base.acceptTerms = false;
      setF(base);
      if (saved) { setStep(Math.min(saved.step, 3)); setMaxStep(Math.min(saved.maxStep, 3)); }
      idemKey.current = saved?.key ?? uuid();
    } catch {
      idemKey.current = uuid();
    }
    setRestored(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!restored) return;
    try { sessionStorage.setItem(STORAGE, JSON.stringify({ f: { ...f, acceptTerms: false }, step, maxStep, key: idemKey.current })); } catch { /* sin almacenamiento */ }
  }, [f, step, maxStep, restored]);

  const delivery: DeliveryDTO = f.deliveryType === "pickup" ? { type: "pickup", locationId: f.locationId } : f.deliveryType === "shipping" && f.department ? { type: "shipping", department: f.department, city: f.city, method: f.shippingMethod } : null;
  const { quote, loading } = useQuote(store.cart, { promoCode: store.promo, delivery, enabled: store.hydrated });
  const method = props.methods.find((m) => m.id === f.methodId);
  const insts = useMemo(() => installmentOptions(method, quote?.total ?? 0), [method, quote?.total]);
  const allPickupFromStore = quote ? quote.lines.every((l) => l.pickupAvailable >= l.qty) : true;

  useEffect(() => { if (quote && store.hydrated) track("begin_checkout", { currency: "UYU", value: quote.total }); }, [!!quote]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Si el método de envío elegido no existe en la zona, se usa el primero disponible.
    if (f.deliveryType === "shipping" && quote?.shippingOptions.length && !quote.shippingOptions.some((o) => o.id === f.shippingMethod)) set("shippingMethod", quote.shippingOptions[0].id);
  }, [quote?.shippingOptions]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (f.installments > (insts.at(-1)?.n ?? 1)) set("installments", 1); }, [insts]); // eslint-disable-line react-hooks/exhaustive-deps

  function set<K extends keyof Form>(k: K, v: Form[K]) {
    setF((cur) => ({ ...cur, [k]: v }));
    setErrors((cur) => (cur[k] ? { ...cur, [k]: undefined } : cur));
  }

  const goTo = (i: number) => {
    setStep(i);
    setServerError(null);
    requestAnimationFrame(() => stepRefs.current[i]?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const next = () => {
    const e = validateStep(step, f, props);
    if (step === 1 && f.deliveryType === "shipping" && quote && !quote.shippingOptions.length) e.department = "No tenemos envíos para esa zona. Probá con retiro en tienda.";
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    if (step === 1) track(f.deliveryType === "pickup" ? "select_pickup" : "add_shipping_info", { shipping_tier: f.deliveryType === "pickup" ? "retiro" : f.shippingMethod });
    if (step === 3) track("add_payment_info", { payment_type: f.methodId });
    const n = step + 1;
    setMaxStep((m) => Math.max(m, n));
    goTo(n);
  };

  const blocked = !quote || quote.lines.length === 0 || quote.lines.some((l) => l.issue) || store.cart.length !== quote.lines.length;

  async function submit() {
    const allErrors = [0, 1, 2, 3, 4].reduce<Errors>((acc, i) => ({ ...acc, ...validateStep(i, f, props) }), {});
    if (Object.values(allErrors).some(Boolean)) {
      setErrors(allErrors);
      const first = [0, 1, 2, 3, 4].find((i) => Object.values(validateStep(i, f, props)).some(Boolean)) ?? 4;
      if (first < 4) goTo(first);
      return;
    }
    if (!quote || blocked || submitting) return;
    setSubmitting(true);
    setServerError(null);
    const body = {
      idempotencyKey: idemKey.current,
      lines: store.cart,
      contact: { email: f.email, firstName: f.firstName, lastName: f.lastName, phone: f.phone, document: f.document },
      delivery: f.deliveryType === "pickup"
        ? { type: "pickup", locationId: f.locationId, person: f.pickupWho === "self" ? { who: "self" } : { who: "other", firstName: f.pickupFirstName, lastName: f.pickupLastName, document: f.pickupDocument } }
        : { type: "shipping", method: f.shippingMethod, address: { firstName: f.addrFirstName, lastName: f.addrLastName, phone: f.addrPhone, department: f.department, city: f.city, street: f.street, number: f.number, apartment: f.apartment, postalCode: f.postalCode, notes: f.addrNotes } },
      billing: f.billingType === "rut" ? { type: "rut", rut: f.rut, businessName: f.businessName, address: f.billingAddress } : { type: "final" },
      payment: { methodId: f.methodId, installments: f.installments },
      promoCode: store.promo,
      notes: f.notes,
      marketingOptIn: f.marketingOptIn,
      acceptTerms: true,
      expectedTotal: quote.total,
    };
    try {
      const r = await fetch("/api/checkout/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => null);
      if (r.ok && d?.ok) {
        store.clearCart();
        sessionStorage.removeItem(STORAGE);
        window.location.assign(d.redirectUrl);
        return;
      }
      if (r.status === 422 && d?.fields) {
        setServerError(d.error ?? "Revisá los datos marcados.");
        const mapped: Errors = {};
        for (const [k, v] of Object.entries(d.fields as Record<string, string>)) {
          const key = ({ "contact.email": "email", "contact.phone": "phone", "contact.document": "document", "billing.rut": "rut" } as Record<string, keyof Form>)[k];
          if (key) mapped[key] = v;
        }
        setErrors(mapped);
      } else {
        setServerError(d?.error ?? "No pudimos confirmar el pedido. No se realizó ningún cobro. Intentá de nuevo.");
      }
    } catch {
      setServerError("Se interrumpió la conexión. Si el problema persiste, revisá tu correo antes de reintentar: no se duplicará el pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!store.hydrated || !restored) return <div key="co-loading" className="skeleton mt-8 h-96" aria-busy="true" aria-label="Cargando checkout" />;
  if (store.cart.length === 0) {
    return (
      <div key="co-empty" className="mx-auto mt-16 max-w-lg border border-line bg-paper px-6 py-14 text-center">
        <p className="font-display text-2xl">Tu bolsa está vacía</p>
        <p className="mt-3 text-muted">Agregá productos para iniciar la compra.</p>
        <Link href="/novedades" className="btn btn-primary mt-8">Ver novedades</Link>
      </div>
    );
  }

  const field = (k: keyof Form, label: string, opts: { type?: string; autoComplete?: string; hint?: string; placeholder?: string; inputMode?: "numeric" | "tel" | "email" | "text"; optional?: boolean; className?: string; maxLength?: number } = {}) => (
    <div className={opts.className}>
      <label htmlFor={`co-${k}`} className="field-label">{label}{opts.optional && <span className="ml-1 normal-case tracking-normal text-muted">(opcional)</span>}</label>
      <input id={`co-${k}`} type={opts.type ?? "text"} value={String(f[k] ?? "")} onChange={(e) => set(k, e.target.value as never)} autoComplete={opts.autoComplete} inputMode={opts.inputMode}
        placeholder={opts.placeholder} maxLength={opts.maxLength ?? 120} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `co-${k}-err` : opts.hint ? `co-${k}-hint` : undefined} className="field-input" />
      {errors[k] ? <p id={`co-${k}-err`} className="field-error"><IconAlert size={15} className="mt-px shrink-0" />{errors[k]}</p> : opts.hint ? <p id={`co-${k}-hint`} className="field-hint">{opts.hint}</p> : null}
    </div>
  );

  const sp = { current: step, maxStep, onEdit: goTo, refs: stepRefs };
  const loc = props.pickupLocations.find((l) => l.id === f.locationId);
  const shipOpt = quote?.shippingOptions.find((o) => o.id === f.shippingMethod);

  return (
    <div key="co-flow" className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-14">
      <div className="lg:col-span-7">
        <Progress step={step} maxStep={maxStep} onGo={goTo} />
        {props.sandbox && (
          <p className="mb-6 flex gap-3 border border-warning/30 sm:mb-8 bg-warning-bg p-4 text-[13.5px] text-warning"><IconAlert size={18} className="mt-0.5 shrink-0" />
            <span><strong>Modo de prueba.</strong> El pago se simula en una pasarela de pruebas: no se realizan cobros ni se solicitan datos de tarjeta.</span>
          </p>
        )}

        <Step i={0} {...sp} summary={<>{f.firstName} {f.lastName} · {f.email} · {f.phone}</>}>
          {!props.customer && <p className="mb-5 text-[14px] text-muted">¿Tenés cuenta? <Link href="/cuenta/ingresar?volver=/checkout" className="link-text text-ink">Ingresá</Link> para usar tus datos guardados. También podés comprar como invitado.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("email", "Correo electrónico", { type: "email", autoComplete: "email", inputMode: "email", className: "sm:col-span-2", hint: "Te enviamos la confirmación y el seguimiento a este correo." })}
            {field("firstName", "Nombre", { autoComplete: "given-name", maxLength: 60 })}
            {field("lastName", "Apellido", { autoComplete: "family-name", maxLength: 60 })}
            {field("phone", "Celular", { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "099 123 456" })}
            {field("document", "Cédula de identidad", { inputMode: "numeric", optional: !(props.pickup.requireDocument && f.deliveryType === "pickup"), hint: "Necesaria si vas a retirar en la tienda.", maxLength: 20 })}
          </div>
          <label className="mt-5 flex gap-3 text-[14px] text-ink-soft"><input type="checkbox" className="check" checked={f.marketingOptIn} onChange={(e) => set("marketingOptIn", e.target.checked)} />Quiero recibir novedades y promociones por correo (opcional).</label>
          <button type="button" onClick={next} className="btn btn-primary mt-7 w-full sm:w-auto">Continuar a entrega</button>
        </Step>

        <Step i={1} {...sp} summary={f.deliveryType === "pickup" ? <>Retiro en {loc?.name}{f.pickupWho === "other" ? ` · retira ${f.pickupFirstName} ${f.pickupLastName}` : ""}</> : <>{f.street} {f.number}{f.apartment ? ` ap. ${f.apartment}` : ""}, {f.city}, {f.department} · {shipOpt?.label} {shipOpt && `(${shipOpt.cost === 0 ? "sin costo" : formatPrice(shipOpt.cost)})`}</>}>
          <fieldset>
            <legend className="sr-only">Método de entrega</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {props.pickupEnabled && (
                <label className="option-card flex cursor-pointer gap-3 p-4">
                  <input type="radio" name="delivery" className="radio" checked={f.deliveryType === "pickup"} onChange={() => set("deliveryType", "pickup")} />
                  <span className="flex-1"><span className="flex items-center gap-2 font-medium"><IconStore size={18} />Retiro en tienda</span>
                    <span className="mt-1 block text-[13px] text-muted">{props.pickup.free ? "Sin costo" : ""} · {allPickupFromStore ? props.pickup.readyFromStoreText : props.pickup.readyFromWarehouseText}</span></span>
                </label>
              )}
              <label className="option-card flex cursor-pointer gap-3 p-4">
                <input type="radio" name="delivery" className="radio" checked={f.deliveryType === "shipping"} onChange={() => set("deliveryType", "shipping")} />
                <span className="flex-1"><span className="flex items-center gap-2 font-medium"><IconTruck size={18} />Envío a domicilio</span>
                  <span className="mt-1 block text-[13px] text-muted">A todo el país · costo según zona</span></span>
              </label>
            </div>
            {errors.deliveryType && <p className="field-error" role="alert">{errors.deliveryType}</p>}
          </fieldset>

          {f.deliveryType === "pickup" && (
            <div className="mt-6 space-y-5">
              {props.pickupLocations.length > 1 ? (
                <div><label htmlFor="co-loc" className="field-label">Tienda</label><select id="co-loc" className="field-input" value={f.locationId} onChange={(e) => set("locationId", e.target.value)}>{props.pickupLocations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
              ) : loc && (
                <div className="border border-line bg-paper p-4 text-[14px]"><p className="font-medium">{loc.name}</p><p className="text-muted">{loc.address}</p><p className="mt-1 text-muted">{loc.hours}</p></div>
              )}
              <p className="text-[13.5px] text-ink-soft">Te avisamos por correo cuando esté listo, con un código de retiro. Lo guardamos {props.pickup.holdDays} días.{props.pickup.requireDocument && " Para retirarlo se presenta el código y la cédula de quien retira."}</p>
              {props.pickup.allowThirdParty && (
                <fieldset>
                  <legend className="field-label">¿Quién retira?</legend>
                  <div className="flex flex-wrap gap-5 text-[14px]">
                    <label className="flex items-center gap-2"><input type="radio" className="radio" name="who" checked={f.pickupWho === "self"} onChange={() => set("pickupWho", "self")} />Yo</label>
                    <label className="flex items-center gap-2"><input type="radio" className="radio" name="who" checked={f.pickupWho === "other"} onChange={() => set("pickupWho", "other")} />Otra persona</label>
                  </div>
                </fieldset>
              )}
              {f.pickupWho === "other" && (
                <div className="grid gap-4 sm:grid-cols-3">
                  {field("pickupFirstName", "Nombre", { maxLength: 60 })}
                  {field("pickupLastName", "Apellido", { maxLength: 60 })}
                  {field("pickupDocument", "Documento", { inputMode: "numeric", maxLength: 20 })}
                </div>
              )}
              {errors.document && <p className="field-error" role="alert">{errors.document} <button type="button" className="underline" onClick={() => goTo(0)}>Ir a Contacto</button></p>}
            </div>
          )}

          {f.deliveryType === "shipping" && (
            <div className="mt-6">
              {props.addresses.length > 0 && (
                <div className="mb-5">
                  <label htmlFor="co-saved" className="field-label">Direcciones guardadas</label>
                  <select id="co-saved" className="field-input" defaultValue="" onChange={(e) => {
                    const a = props.addresses.find((x) => x.id === e.target.value);
                    if (a) setF((cur) => ({ ...cur, addrFirstName: a.firstName, addrLastName: a.lastName, addrPhone: a.phone, department: a.department, city: a.city, street: a.street, number: a.number, apartment: a.apartment, postalCode: a.postalCode, addrNotes: a.notes }));
                  }}>
                    <option value="">Elegí una dirección…</option>
                    {props.addresses.map((a) => <option key={a.id} value={a.id}>{a.label ? `${a.label}: ` : ""}{a.street} {a.number}, {a.city}</option>)}
                  </select>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-6">
                {field("addrFirstName", "Nombre de quien recibe", { autoComplete: "shipping given-name", className: "sm:col-span-3", maxLength: 60 })}
                {field("addrLastName", "Apellido", { autoComplete: "shipping family-name", className: "sm:col-span-3", maxLength: 60 })}
                <div className="sm:col-span-3">
                  <label htmlFor="co-department" className="field-label">Departamento</label>
                  <select id="co-department" className="field-input" value={f.department} onChange={(e) => set("department", e.target.value)} aria-invalid={!!errors.department} autoComplete="shipping address-level1">
                    {DEPARTMENTS_UY.map((d) => <option key={d}>{d}</option>)}
                  </select>
                  {errors.department && <p className="field-error">{errors.department}</p>}
                </div>
                {field("city", "Localidad o barrio", { autoComplete: "shipping address-level2", className: "sm:col-span-3", placeholder: f.department === "Montevideo" ? "Ej.: Punta Carretas" : "Ej.: Ciudad de la Costa", maxLength: 60 })}
                {field("street", "Calle", { autoComplete: "shipping address-line1", className: "sm:col-span-4", maxLength: 80 })}
                {field("number", "Número", { className: "sm:col-span-2", maxLength: 10 })}
                {field("apartment", "Apto. / Block", { optional: true, className: "sm:col-span-2", autoComplete: "shipping address-line2", maxLength: 20 })}
                {field("postalCode", "Código postal", { optional: true, inputMode: "numeric", className: "sm:col-span-2", autoComplete: "shipping postal-code", maxLength: 5 })}
                {field("addrPhone", "Teléfono", { type: "tel", inputMode: "tel", className: "sm:col-span-2", autoComplete: "shipping tel" })}
                {field("addrNotes", "Indicaciones para la entrega", { optional: true, className: "sm:col-span-6", placeholder: "Ej.: portería hasta las 20 h", maxLength: 200 })}
              </div>
              <button type="button" className="mt-3 text-[13px] underline underline-offset-4" onClick={() => setF((c) => ({ ...c, addrFirstName: c.firstName, addrLastName: c.lastName, addrPhone: c.phone }))}>Usar mis datos de contacto</button>

              <fieldset className="mt-6">
                <legend className="field-label">Método de envío</legend>
                {loading && !quote?.shippingOptions.length ? <div className="skeleton h-16" /> : quote?.shippingOptions.length ? (
                  <div className="grid gap-3">
                    {quote.shippingOptions.map((o) => (
                      <label key={o.id} className="option-card flex cursor-pointer items-start gap-3 p-4">
                        <input type="radio" name="ship" className="radio" checked={f.shippingMethod === o.id} onChange={() => set("shippingMethod", o.id)} />
                        <span className="flex-1"><span className="block font-medium">{o.label}</span><span className="block text-[13px] text-muted">{formatDeliveryWindow(o.minDays, o.maxDays)}{o.note ? ` · ${o.note}` : ""} · {o.zoneName}</span></span>
                        <span className="text-[14px] tabular">{o.cost === 0 ? "Sin costo" : formatPrice(o.cost)}</span>
                      </label>
                    ))}
                  </div>
                ) : <p className="text-[14px] text-error">No hay envíos disponibles para esa zona. Podés elegir retiro en tienda.</p>}
              </fieldset>
            </div>
          )}
          <button type="button" onClick={next} className="btn btn-primary mt-7 w-full sm:w-auto">Continuar a facturación</button>
        </Step>

        <Step i={2} {...sp} summary={f.billingType === "rut" ? <>e-Factura · {f.businessName} · RUT {f.rut}</> : <>e-Ticket · Consumidor final</>}>
          <fieldset>
            <legend className="sr-only">Tipo de comprobante</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="option-card flex cursor-pointer gap-3 p-4"><input type="radio" className="radio" name="billing" checked={f.billingType === "final"} onChange={() => set("billingType", "final")} /><span><span className="block font-medium">Consumidor final</span><span className="block text-[13px] text-muted">e-Ticket a tu nombre</span></span></label>
              <label className="option-card flex cursor-pointer gap-3 p-4"><input type="radio" className="radio" name="billing" checked={f.billingType === "rut"} onChange={() => set("billingType", "rut")} /><span><span className="block font-medium">Empresa (RUT)</span><span className="block text-[13px] text-muted">e-Factura con razón social</span></span></label>
            </div>
          </fieldset>
          {f.billingType === "rut" && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {field("rut", "RUT", { inputMode: "numeric", maxLength: 14, placeholder: "12 dígitos" })}
              {field("businessName", "Razón social", { autoComplete: "organization" })}
              {field("billingAddress", "Domicilio fiscal", { className: "sm:col-span-2", maxLength: 160 })}
            </div>
          )}
          <p className="mt-4 text-[12.5px] text-muted">El comprobante fiscal electrónico (CFE) se emite al confirmarse el pago. Integración con el proveedor de facturación electrónica pendiente.</p>
          <button type="button" onClick={next} className="btn btn-primary mt-7 w-full sm:w-auto">Continuar al pago</button>
        </Step>

        <Step i={3} {...sp} summary={<>{method?.label}{method?.kind === "card" && f.installments > 1 ? ` · ${f.installments} cuotas` : ""}</>}>
          <fieldset>
            <legend className="sr-only">Medio de pago</legend>
            <div className="grid gap-3">
              {props.methods.map((m) => (
                <label key={m.id} className="option-card flex cursor-pointer items-start gap-3 p-4">
                  <input type="radio" name="method" className="radio" checked={f.methodId === m.id} onChange={() => { set("methodId", m.id); set("installments", 1); }} />
                  <span className="flex-1">
                    <span className="block font-medium">{m.label}</span>
                    <span className="block text-[13px] text-muted">{m.kind === "cash" ? `${m.note ?? ""}. Reservamos tus productos ${props.cashHoldHours} h.` : m.note}{m.kind === "card" && (m.installments?.interestFree ?? 1) > 1 ? ` · Hasta ${m.installments!.interestFree} cuotas sin recargo` : ""}</span>
                  </span>
                </label>
              ))}
            </div>
            {errors.methodId && <p className="field-error" role="alert">{errors.methodId}</p>}
          </fieldset>
          {method?.kind === "card" && insts.length > 1 && (
            <div className="mt-5 max-w-sm">
              <label htmlFor="co-inst" className="field-label">Cuotas</label>
              <select id="co-inst" className="field-input" value={f.installments} onChange={(e) => set("installments", Number(e.target.value))}>
                {insts.map((o) => <option key={o.n} value={o.n}>{o.n === 1 ? `1 pago de ${formatPrice(quote?.total ?? 0)}` : `${o.n} cuotas de ${formatPrice(o.amount)}${o.interestFree ? " sin recargo" : " (recargo según emisor)"}`}</option>)}
              </select>
            </div>
          )}
          <p className="mt-5 flex items-start gap-2 text-[12.5px] text-muted"><IconLock size={16} className="shrink-0" />Al confirmar, vas a completar el pago en el entorno seguro de la pasarela. Nunca te pedimos los datos de la tarjeta en este sitio.</p>
          <button type="button" onClick={next} className="btn btn-primary mt-7 w-full sm:w-auto">Revisar el pedido</button>
        </Step>

        <Step i={4} {...sp} summary={null}>
          <dl className="grid gap-5 text-[14px] sm:grid-cols-2">
            <div><dt className="label-caps text-muted">Contacto</dt><dd className="mt-1.5">{f.firstName} {f.lastName}<br />{f.email}<br />{f.phone}</dd></div>
            <div><dt className="label-caps text-muted">Entrega</dt><dd className="mt-1.5">{f.deliveryType === "pickup" ? <>Retiro en {loc?.name}<br />{loc?.address}</> : <>{f.addrFirstName} {f.addrLastName}<br />{f.street} {f.number}{f.apartment ? `, ap. ${f.apartment}` : ""}<br />{f.city}, {f.department}<br />{shipOpt?.label} · {shipOpt && formatDeliveryWindow(shipOpt.minDays, shipOpt.maxDays)}</>}</dd></div>
            <div><dt className="label-caps text-muted">Facturación</dt><dd className="mt-1.5">{f.billingType === "rut" ? <>e-Factura<br />{f.businessName} · RUT {f.rut}</> : "e-Ticket · Consumidor final"}</dd></div>
            <div><dt className="label-caps text-muted">Pago</dt><dd className="mt-1.5">{method?.label}{f.installments > 1 ? ` · ${f.installments} cuotas` : ""}</dd></div>
          </dl>
          <div className="mt-6">
            <label htmlFor="co-notes" className="field-label">Comentarios sobre el pedido <span className="normal-case tracking-normal text-muted">(opcional)</span></label>
            <textarea id="co-notes" value={f.notes} onChange={(e) => set("notes", e.target.value)} maxLength={300} rows={2} className="field-input" />
          </div>
          <label className="mt-6 flex gap-3 text-[14px]">
            <input type="checkbox" className="check" checked={f.acceptTerms} onChange={(e) => set("acceptTerms", e.target.checked)} aria-invalid={!!errors.acceptTerms} aria-describedby={errors.acceptTerms ? "co-terms-err" : undefined} />
            <span>Leí y acepto los <Link href="/terminos" target="_blank" className="link-text">términos y condiciones</Link> y la <Link href="/privacidad" target="_blank" className="link-text">política de privacidad</Link>.</span>
          </label>
          {errors.acceptTerms && <p id="co-terms-err" className="field-error" role="alert">{errors.acceptTerms}</p>}
          {serverError && <div className="mt-5 flex gap-3 border border-error/30 bg-error-bg p-4 text-[14px] text-error" role="alert"><IconAlert size={18} className="mt-0.5 shrink-0" /><span>{serverError} {blocked && <Link href="/bolsa" className="underline">Revisar la bolsa</Link>}</span></div>}
          <button type="button" onClick={submit} disabled={submitting || blocked || loading} data-loading={submitting} className="btn btn-primary mt-7 w-full">
            {submitting ? "Confirmando…" : `Confirmar y pagar ${quote ? formatPrice(quote.total) : ""}`}
          </button>
          <p className="mt-3 text-center text-[12.5px] text-muted">Reservamos tus productos {method?.kind === "cash" ? `${props.cashHoldHours} horas` : `${props.reservationMinutes} minutos`} mientras completás el pago.</p>
        </Step>
      </div>

      <aside aria-label="Resumen del pedido" className="lg:col-span-5">
        <div className="border border-line bg-paper p-5 sm:p-7 lg:sticky lg:top-6">
          <h2 className="flex items-baseline justify-between gap-3"><span className="font-display text-[24px] leading-none">Tu pedido</span>{quote && <span className="text-[12px] tracking-[0.14em] text-muted uppercase">{quote.itemCount} {quote.itemCount === 1 ? "artículo" : "artículos"}</span>}</h2>
          {quote && quote.issues.length > 0 && <div className="mt-4 border border-warning/30 bg-warning-bg p-3 text-[13px] text-warning" role="alert">{quote.issues.map((i) => <p key={i}>{i}</p>)}<Link href="/bolsa" className="mt-1 inline-block underline">Revisar la bolsa</Link></div>}
          {quote && <ul className={cx("mt-3 max-h-[340px] space-y-4 overflow-y-auto pr-1 pt-2", loading && "opacity-60")}>
            {quote?.lines.map((l) => (
              <li key={l.variantId} className="flex gap-3">
                <span className="relative shrink-0"><img src={l.image} alt="" className="aspect-[4/5] w-16 bg-cream object-contain" /><span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-navy-900 text-[11px] text-ivory">{l.qty}</span></span>
                <span className="flex-1 text-[13.5px]"><span className="block">{l.name}</span><span className="text-muted">{l.colorName} · {l.size}</span></span>
                <span className="text-[13.5px] tabular">{formatPrice(l.lineTotal)}</span>
              </li>
            ))}
          </ul>}
          {!quote && (
            /* Reserva el alto del resumen mientras llega la cotización del servidor, para que el formulario de código no salte. */
            <div aria-hidden="true">
              <div className="skeleton mt-4" style={{ height: Math.min(340, store.cart.length * 96 - 16) }} />
              <div className="skeleton mt-5 h-[142px]" />
            </div>
          )}
          {quote && (
            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[14px]" aria-live="polite">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{formatPrice(quote.subtotal)}</dd></div>
              {quote.discount > 0 && <div className="flex justify-between text-success"><dt>Descuento ({quote.promo?.code})</dt><dd className="tabular">− {formatPrice(quote.discount)}</dd></div>}
              <div className="flex justify-between"><dt>{f.deliveryType === "pickup" ? "Retiro en tienda" : "Envío"}</dt><dd className="tabular">{quote.shippingCost === null ? <span className="text-muted">A calcular</span> : quote.shippingCost === 0 ? "Sin costo" : formatPrice(quote.shippingCost)}</dd></div>
              <div className="flex items-baseline justify-between border-t border-line pt-4"><dt className="text-[13px] tracking-[0.14em] uppercase">Total</dt><dd key={quote.total} className="font-display text-[26px] leading-none tabular anim-fade">{formatPrice(quote.total)}</dd></div>
              <p className="text-[12px] text-muted">IVA incluido. Sin costos adicionales.</p>
            </dl>
          )}
          {store.promo && quote?.promoError && <p className="mt-3 text-[13px] text-error">{quote.promoError} <button type="button" className="underline" onClick={() => store.setPromo(null)}>Quitar código</button></p>}
          {!store.promo && <PromoInline />}
        </div>
      </aside>
    </div>
  );
}

function Step({ i, current: step, maxStep, onEdit, refs, children, summary }: {
  i: number; current: number; maxStep: number; onEdit: (i: number) => void; refs: React.RefObject<(HTMLElement | null)[]>; children: ReactNode; summary: ReactNode;
}) {
  const done = i < step || (i <= maxStep && i !== step);
  const active = i === step;
  return (
    <section ref={(el) => { refs.current[i] = el; }} aria-labelledby={`step-${i}`} data-active={active || undefined}
      className={cx("scroll-mt-[calc(var(--header-h)+16px)] border-b border-line first:pt-0", active ? "py-7 sm:py-9" : "py-5 sm:py-6")}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={`step-${i}`} className={cx("flex items-baseline gap-4 font-display leading-tight transition-colors", active ? "text-[26px] sm:text-[30px]" : "text-[20px] sm:text-[22px]", i > maxStep && "text-muted")}>
          <span className={cx("inline-flex w-7 shrink-0 font-sans text-[11px] tracking-[0.16em] tabular", done ? "text-navy-900" : "text-muted")} aria-hidden="true">
            {done && !active ? <IconCheck size={14} className="translate-y-0.5" /> : String(i + 1).padStart(2, "0")}
          </span>
          <span>{STEPS[i]}{done && !active && <span className="sr-only"> (completado)</span>}</span>
        </h2>
        {done && !active && <button type="button" onClick={() => onEdit(i)} className="link-underline shrink-0 text-[13px]">Editar<span className="sr-only"> {STEPS[i]}</span></button>}
      </div>
      {active ? <div className="mt-7 pl-0 anim-swap sm:pl-11">{children}</div> : done && summary ? <div className="mt-2 pl-11 text-[14px] text-ink-soft">{summary}</div> : null}
    </section>
  );
}

/** Indicador de progreso: los pasos ya completados se pueden revisar con un clic. */
function Progress({ step, maxStep, onGo }: { step: number; maxStep: number; onGo: (i: number) => void }) {
  return (
    <nav aria-label="Progreso de la compra" className="mb-10">
      <p className="mb-3 text-[12px] tracking-[0.14em] text-muted uppercase sm:hidden" aria-hidden="true">Paso {step + 1} de {STEPS.length} · <span className="text-ink">{STEPS[step]}</span></p>
      <ol className="grid grid-cols-5 gap-1.5 sm:gap-3">
        {STEPS.map((s, i) => {
          const reached = i <= Math.max(step, maxStep);
          const current = i === step;
          const content = (
            <>
              <span className="block h-[2px] overflow-hidden bg-line">
                <span className="block h-full origin-left bg-navy-900 transition-[scale] duration-500 ease-[var(--ease-out-expo)]" style={{ scale: reached ? "1 1" : "0 1" }} />
              </span>
              <span className={cx("mt-2.5 flex items-baseline gap-2 text-left text-[11px] tracking-[0.14em] uppercase max-sm:sr-only", current ? "text-ink" : reached ? "text-ink-soft" : "text-muted")}>
                <span className="tabular">{String(i + 1).padStart(2, "0")}</span><span className="truncate">{s}</span>
              </span>
            </>
          );
          return (
            <li key={s} className="min-w-0">
              {reached && !current
                ? <button type="button" onClick={() => onGo(i)} className="group block w-full hover:[&_.truncate]:underline hover:[&_.truncate]:underline-offset-4"><span className="sr-only">Volver al paso </span>{content}</button>
                : <div aria-current={current ? "step" : undefined}>{content}</div>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function PromoInline() {
  const { setPromo } = useStore();
  const [code, setCode] = useState("");
  return (
    <form className="mt-4 flex gap-2 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); if (code.trim()) setPromo(code.trim().toUpperCase()); }}>
      <label htmlFor="co-promo" className="sr-only">Código de descuento</label>
      <input id="co-promo" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Código de descuento" className="field-input !min-h-10 flex-1 !text-[14px] uppercase" maxLength={40} />
      <button type="submit" className="btn btn-secondary btn-sm !min-h-10">Aplicar</button>
    </form>
  );
}
