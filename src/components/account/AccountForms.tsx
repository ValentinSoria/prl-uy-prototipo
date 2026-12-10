"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  forgotAction, loginAction, passwordAction, profileAction, registerAction, resetAction, saveAddressAction, type FormState,
} from "@/app/(store)/cuenta/actions";
import { IconAlert, IconCheck } from "@/components/ui/icons";
import { DEPARTMENTS_UY } from "@/lib/utils";

const init: FormState = {};

function Input({ name, label, state, type = "text", autoComplete, optional, hint, defaultValue, inputMode, maxLength = 120, className }: {
  name: string; label: string; state: FormState; type?: string; autoComplete?: string; optional?: boolean; hint?: string; defaultValue?: string;
  inputMode?: "numeric" | "tel" | "email" | "text"; maxLength?: number; className?: string;
}) {
  const err = state.fields?.[name];
  const id = `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">{label}{optional && <span className="ml-1 normal-case tracking-normal text-muted">(opcional)</span>}</label>
      <input id={id} name={name} type={type} autoComplete={autoComplete} inputMode={inputMode} maxLength={maxLength} className="field-input"
        defaultValue={state.values?.[name] ?? defaultValue} aria-invalid={!!err} aria-describedby={err ? `${id}-err` : hint ? `${id}-hint` : undefined} />
      {err ? <p id={`${id}-err`} className="field-error"><IconAlert size={15} className="mt-px shrink-0" />{err}</p> : hint ? <p id={`${id}-hint`} className="field-hint">{hint}</p> : null}
    </div>
  );
}

function PasswordInput({ name, label, state, autoComplete, hint }: { name: string; label: string; state: FormState; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  const err = state.fields?.[name];
  const id = `f-${name}`;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="field-label">{label}</label>
        <button type="button" className="text-[12px] text-muted underline underline-offset-2" onClick={() => setShow((s) => !s)} aria-controls={id} aria-pressed={show}>{show ? "Ocultar" : "Mostrar"}</button>
      </div>
      <input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} maxLength={128} className="field-input"
        aria-invalid={!!err} aria-describedby={err ? `${id}-err` : hint ? `${id}-hint` : undefined} />
      {err ? <p id={`${id}-err`} className="field-error"><IconAlert size={15} className="mt-px shrink-0" />{err}</p> : hint ? <p id={`${id}-hint`} className="field-hint">{hint}</p> : null}
    </div>
  );
}

function Status({ state }: { state: FormState }) {
  if (state.error) return <p className="flex gap-2 border border-error/30 bg-error-bg p-3 text-[14px] text-error" role="alert"><IconAlert size={18} className="shrink-0" />{state.error}</p>;
  if (state.message) return <p className="flex gap-2 border border-success/30 bg-success-bg p-3 text-[14px] text-success" role="status"><IconCheck size={18} className="shrink-0" />{state.message}</p>;
  if (state.fields && Object.keys(state.fields).length) return <p className="sr-only" role="alert">Revisá los campos marcados.</p>;
  return null;
}

export function LoginForm({ volver }: { volver: string }) {
  const [state, action, pending] = useActionState(loginAction, init);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="volver" value={volver} />
      <Status state={state} />
      <Input name="email" label="Correo electrónico" type="email" autoComplete="email" inputMode="email" state={state} />
      <PasswordInput name="password" label="Contraseña" autoComplete="current-password" state={state} />
      <Link href="/cuenta/recuperar" className="justify-self-start text-[13px] underline underline-offset-4">¿Olvidaste tu contraseña?</Link>
      <button type="submit" className="btn btn-primary mt-2" disabled={pending}>{pending ? "Ingresando…" : "Ingresar"}</button>
    </form>
  );
}

export function RegisterForm({ volver }: { volver: string }) {
  const [state, action, pending] = useActionState(registerAction, init);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="volver" value={volver} />
      <div className="sm:col-span-2"><Status state={state} /></div>
      <Input name="firstName" label="Nombre" autoComplete="given-name" maxLength={60} state={state} />
      <Input name="lastName" label="Apellido" autoComplete="family-name" maxLength={60} state={state} />
      <Input name="email" label="Correo electrónico" type="email" autoComplete="email" inputMode="email" state={state} className="sm:col-span-2" />
      <div className="sm:col-span-2"><PasswordInput name="password" label="Contraseña" autoComplete="new-password" hint="Al menos 10 caracteres, con letras y números." state={state} /></div>
      <label className="flex gap-3 text-[14px] text-ink-soft sm:col-span-2"><input type="checkbox" name="marketingOptIn" className="check" />Quiero recibir novedades y promociones por correo (opcional).</label>
      <div className="sm:col-span-2">
        <label className="flex gap-3 text-[14px]"><input type="checkbox" name="acceptTerms" className="check" aria-invalid={!!state.fields?.acceptTerms} aria-describedby={state.fields?.acceptTerms ? "f-terms-err" : undefined} />
          <span>Leí y acepto los <Link href="/terminos" target="_blank" className="link-text">términos y condiciones</Link> y la <Link href="/privacidad" target="_blank" className="link-text">política de privacidad</Link>.</span></label>
        {state.fields?.acceptTerms && <p id="f-terms-err" className="field-error">{state.fields.acceptTerms}</p>}
      </div>
      <button type="submit" className="btn btn-primary mt-2 sm:col-span-2" disabled={pending}>{pending ? "Creando la cuenta…" : "Crear cuenta"}</button>
    </form>
  );
}

export function ForgotForm({ demo }: { demo: boolean }) {
  const [state, action, pending] = useActionState(forgotAction, init);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <Status state={state} />
      {!state.message && <>
        <Input name="email" label="Correo electrónico" type="email" autoComplete="email" inputMode="email" state={state} />
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Enviando…" : "Enviar enlace"}</button>
      </>}
      {state.message && demo && <p className="text-[13px] text-muted">En la demostración los correos no se envían: quedan registrados en la bandeja de salida del panel de administración.</p>}
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetAction, init);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <Status state={state} />
      <PasswordInput name="password" label="Nueva contraseña" autoComplete="new-password" hint="Al menos 10 caracteres, con letras y números." state={state} />
      <PasswordInput name="confirm" label="Repetí la contraseña" autoComplete="new-password" state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Guardando…" : "Guardar contraseña"}</button>
    </form>
  );
}

export function ProfileForm({ customer }: { customer: { firstName: string; lastName: string; phone: string; email: string; marketingOptIn: boolean } }) {
  const [state, action, pending] = useActionState(profileAction, init);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2"><Status state={state} /></div>
      <Input name="firstName" label="Nombre" autoComplete="given-name" maxLength={60} defaultValue={customer.firstName} state={state} />
      <Input name="lastName" label="Apellido" autoComplete="family-name" maxLength={60} defaultValue={customer.lastName} state={state} />
      <div>
        <label htmlFor="f-email-ro" className="field-label">Correo electrónico</label>
        <input id="f-email-ro" className="field-input text-muted" value={customer.email} readOnly aria-describedby="f-email-ro-hint" />
        <p id="f-email-ro-hint" className="field-hint">Para cambiarlo, escribinos desde Contacto.</p>
      </div>
      <Input name="phone" label="Celular" type="tel" inputMode="tel" autoComplete="tel" optional maxLength={20} defaultValue={customer.phone} state={state} />
      <fieldset className="sm:col-span-2 mt-2">
        <legend className="field-label">Preferencias de comunicación</legend>
        <label className="flex gap-3 text-[14px]"><input type="checkbox" name="marketingOptIn" className="check" defaultChecked={customer.marketingOptIn} />Quiero recibir novedades, lanzamientos y promociones por correo.</label>
        <p className="field-hint mt-2">Los correos sobre tus pedidos se envían siempre: son parte del servicio.</p>
      </fieldset>
      <button type="submit" className="btn btn-primary justify-self-start sm:col-span-2" disabled={pending}>{pending ? "Guardando…" : "Guardar cambios"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(passwordAction, init);
  return (
    <form action={action} className="grid max-w-md gap-4" noValidate>
      <Status state={state} />
      <PasswordInput name="current" label="Contraseña actual" autoComplete="current-password" state={state} />
      <PasswordInput name="password" label="Nueva contraseña" autoComplete="new-password" hint="Al menos 10 caracteres, con letras y números." state={state} />
      <button type="submit" className="btn btn-secondary justify-self-start" disabled={pending}>{pending ? "Guardando…" : "Cambiar contraseña"}</button>
    </form>
  );
}

export interface AddressValues { id: string; label: string; firstName: string; lastName: string; phone: string; department: string; city: string; street: string; number: string; apartment: string; postalCode: string; notes: string; isDefault: boolean }

export function AddressForm({ address }: { address?: AddressValues }) {
  const [state, action, pending] = useActionState(saveAddressAction, init);
  const v = (k: keyof AddressValues) => String(address?.[k] ?? "");
  const depErr = state.fields?.department;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-6" noValidate>
      <input type="hidden" name="id" value={address?.id ?? ""} />
      <div className="sm:col-span-6"><Status state={state} /></div>
      <Input name="label" label="Nombre de la dirección" optional hint="Ej.: Casa, Trabajo" maxLength={30} defaultValue={v("label")} state={state} className="sm:col-span-6" />
      <Input name="firstName" label="Nombre de quien recibe" autoComplete="shipping given-name" maxLength={60} defaultValue={v("firstName")} state={state} className="sm:col-span-3" />
      <Input name="lastName" label="Apellido" autoComplete="shipping family-name" maxLength={60} defaultValue={v("lastName")} state={state} className="sm:col-span-3" />
      <div className="sm:col-span-3">
        <label htmlFor="f-department" className="field-label">Departamento</label>
        <select id="f-department" name="department" className="field-input" defaultValue={state.values?.department ?? (v("department") || "Montevideo")} aria-invalid={!!depErr} autoComplete="shipping address-level1">
          {DEPARTMENTS_UY.map((d) => <option key={d}>{d}</option>)}
        </select>
        {depErr && <p className="field-error">{depErr}</p>}
      </div>
      <Input name="city" label="Localidad o barrio" autoComplete="shipping address-level2" maxLength={60} defaultValue={v("city")} state={state} className="sm:col-span-3" />
      <Input name="street" label="Calle" autoComplete="shipping address-line1" maxLength={80} defaultValue={v("street")} state={state} className="sm:col-span-4" />
      <Input name="number" label="Número" maxLength={10} defaultValue={v("number")} state={state} className="sm:col-span-2" />
      <Input name="apartment" label="Apto. / Block" optional autoComplete="shipping address-line2" maxLength={20} defaultValue={v("apartment")} state={state} className="sm:col-span-2" />
      <Input name="postalCode" label="Código postal" optional inputMode="numeric" autoComplete="shipping postal-code" maxLength={5} defaultValue={v("postalCode")} state={state} className="sm:col-span-2" />
      <Input name="phone" label="Teléfono" type="tel" inputMode="tel" autoComplete="shipping tel" maxLength={20} defaultValue={v("phone")} state={state} className="sm:col-span-2" />
      <Input name="notes" label="Indicaciones para la entrega" optional maxLength={200} defaultValue={v("notes")} state={state} className="sm:col-span-6" />
      <label className="flex gap-3 text-[14px] sm:col-span-6"><input type="checkbox" name="isDefault" className="check" defaultChecked={address?.isDefault} />Usar como dirección principal</label>
      <div className="flex flex-wrap gap-3 sm:col-span-6">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Guardando…" : "Guardar dirección"}</button>
        <Link href="/cuenta/direcciones" className="btn btn-secondary">Cancelar</Link>
      </div>
    </form>
  );
}
