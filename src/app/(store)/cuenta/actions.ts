"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { q, q1 } from "@/lib/server/db/client";
import { hashPassword, verifyPassword } from "@/lib/server/security/crypto";
import { rateLimit } from "@/lib/server/security/request";
import {
  currentCustomer, loginCustomer, logoutCustomer, passwordRule, profileSchema, registerCustomer, registerSchema,
  requestPasswordReset, resetPassword, updateProfile,
} from "@/lib/server/services/auth";
import { isValidPostalCode, isValidUYPhone } from "@/lib/commerce/validation";
import { DEPARTMENTS_UY } from "@/lib/utils";

export interface FormState { error?: string; fields?: Record<string, string>; message?: string; values?: Record<string, string> }

async function ip() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}
function safeNext(v: FormDataEntryValue | null, fallback = "/cuenta") {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : fallback;
}
function fieldErrors(e: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) { const k = String(i.path[0] ?? "_"); if (!out[k]) out[k] = i.message; }
  return out;
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").trim().toLowerCase();
  const rl1 = rateLimit("login-ip", await ip(), 20, 15 * 60_000);
  const rl2 = rateLimit("login-mail", email, 8, 15 * 60_000);
  if (!rl1.ok || !rl2.ok) return { error: "Demasiados intentos. Esperá unos minutos y volvé a probar.", values: { email } };
  if (!email || !str(fd, "password")) return { error: "Ingresá tu correo y tu contraseña.", values: { email } };
  const r = await loginCustomer(email, str(fd, "password"));
  if (!r.ok) return { error: r.error, values: { email } };
  redirect(safeNext(fd.get("volver")));
}

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const values = { firstName: str(fd, "firstName"), lastName: str(fd, "lastName"), email: str(fd, "email") };
  if (!rateLimit("register", await ip(), 6, 60 * 60_000).ok) return { error: "Demasiados intentos. Probá más tarde.", values };
  const parsed = registerSchema.safeParse({ ...values, password: str(fd, "password"), marketingOptIn: fd.get("marketingOptIn") === "on", acceptTerms: fd.get("acceptTerms") === "on" });
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };
  const r = await registerCustomer(parsed.data);
  if (!r.ok) return { error: r.error, values };
  redirect(safeNext(fd.get("volver")));
}

export async function logoutAction() {
  await logoutCustomer();
  redirect("/");
}

export async function forgotAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").trim();
  if (!rateLimit("forgot", await ip(), 5, 60 * 60_000).ok) return { error: "Demasiados pedidos. Probá más tarde.", values: { email } };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { fields: { email: "Ingresá un correo válido." }, values: { email } };
  await requestPasswordReset(email);
  return { message: "Si hay una cuenta con ese correo, te enviamos un enlace para restablecer la contraseña. Vence en 1 hora." };
}

export async function resetAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!rateLimit("reset", await ip(), 10, 60 * 60_000).ok) return { error: "Demasiados intentos. Probá más tarde." };
  const pw = passwordRule.safeParse(str(fd, "password"));
  if (!pw.success) return { fields: { password: pw.error.issues[0].message } };
  if (str(fd, "password") !== str(fd, "confirm")) return { fields: { confirm: "Las contraseñas no coinciden." } };
  const r = await resetPassword(str(fd, "token"), pw.data);
  if (!r.ok) return { error: r.error };
  redirect("/cuenta?restablecida=1");
}

async function requireCustomerId() {
  const c = await currentCustomer();
  if (!c) redirect("/cuenta/ingresar");
  return c;
}

export async function profileAction(_: FormState, fd: FormData): Promise<FormState> {
  const c = await requireCustomerId();
  const values = { firstName: str(fd, "firstName"), lastName: str(fd, "lastName"), phone: str(fd, "phone") };
  const parsed = profileSchema.safeParse({ ...values, marketingOptIn: fd.get("marketingOptIn") === "on" });
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };
  await updateProfile(c.id, parsed.data);
  revalidatePath("/cuenta", "layout");
  return { message: "Guardamos tus datos." };
}

export async function passwordAction(_: FormState, fd: FormData): Promise<FormState> {
  const c = await requireCustomerId();
  if (!rateLimit("pw-change", c.id, 8, 15 * 60_000).ok) return { error: "Demasiados intentos. Esperá unos minutos." };
  const row = await q1<{ password_hash: string | null }>("select password_hash from customers where id = $1", [c.id]);
  if (!(await verifyPassword(str(fd, "current"), row?.password_hash))) return { fields: { current: "La contraseña actual no es correcta." } };
  const pw = passwordRule.safeParse(str(fd, "password"));
  if (!pw.success) return { fields: { password: pw.error.issues[0].message } };
  await q("update customers set password_hash = $2, updated_at = now() where id = $1", [c.id, await hashPassword(pw.data)]);
  return { message: "Actualizamos tu contraseña." };
}

const addressSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  label: z.string().trim().max(30).optional().default(""),
  firstName: z.string().trim().min(1, "Ingresá el nombre.").max(60),
  lastName: z.string().trim().min(1, "Ingresá el apellido.").max(60),
  phone: z.string().trim().refine(isValidUYPhone, "Ingresá un teléfono uruguayo válido."),
  department: z.string().refine((d) => (DEPARTMENTS_UY as readonly string[]).includes(d), "Elegí un departamento."),
  city: z.string().trim().min(2, "Ingresá la localidad o el barrio.").max(60),
  street: z.string().trim().min(2, "Ingresá la calle.").max(80),
  number: z.string().trim().min(1, "Ingresá el número.").max(10),
  apartment: z.string().trim().max(20).optional().default(""),
  postalCode: z.string().trim().refine((v) => !v || isValidPostalCode(v), "El código postal tiene 5 dígitos.").optional().default(""),
  notes: z.string().trim().max(200).optional().default(""),
  isDefault: z.boolean(),
});
const ADDRESS_FIELDS = ["id", "label", "firstName", "lastName", "phone", "department", "city", "street", "number", "apartment", "postalCode", "notes"] as const;

export async function saveAddressAction(_: FormState, fd: FormData): Promise<FormState> {
  const c = await requireCustomerId();
  const values = Object.fromEntries(ADDRESS_FIELDS.map((k) => [k, str(fd, k)]));
  const parsed = addressSchema.safeParse({ ...values, isDefault: fd.get("isDefault") === "on" });
  if (!parsed.success) return { fields: fieldErrors(parsed.error), values };
  const a = parsed.data;
  const count = await q1<{ n: number }>("select count(*)::int as n from customer_addresses where customer_id = $1", [c.id]);
  if (!a.id && (count?.n ?? 0) >= 10) return { error: "Podés guardar hasta 10 direcciones.", values };
  const isDefault = a.isDefault || (count?.n ?? 0) === 0;
  if (isDefault) await q("update customer_addresses set is_default = false where customer_id = $1", [c.id]);
  const params = [c.id, a.label || null, a.firstName, a.lastName, a.phone, a.department, a.city, a.street, a.number, a.apartment || null, a.postalCode || null, a.notes || null, isDefault];
  if (a.id) {
    const r = await q("update customer_addresses set label=$2, first_name=$3, last_name=$4, phone=$5, department=$6, city=$7, street=$8, number=$9, apartment=$10, postal_code=$11, notes=$12, is_default = is_default or $13 where customer_id = $1 and id = $14 returning id", [...params, a.id]);
    if (!r.length) return { error: "No encontramos esa dirección.", values };
  } else {
    await q("insert into customer_addresses (customer_id, label, first_name, last_name, phone, department, city, street, number, apartment, postal_code, notes, is_default) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)", params);
  }
  revalidatePath("/cuenta/direcciones");
  redirect("/cuenta/direcciones?guardada=1");
}

export async function deleteAddressAction(fd: FormData) {
  const c = await requireCustomerId();
  const id = str(fd, "id");
  if (!z.string().uuid().safeParse(id).success) return;
  const row = await q1<{ is_default: boolean }>("delete from customer_addresses where customer_id = $1 and id = $2 returning is_default", [c.id, id]);
  if (row?.is_default) await q("update customer_addresses set is_default = true where id = (select id from customer_addresses where customer_id = $1 order by created_at desc limit 1)", [c.id]);
  revalidatePath("/cuenta/direcciones");
}

export async function defaultAddressAction(fd: FormData) {
  const c = await requireCustomerId();
  const id = str(fd, "id");
  if (!z.string().uuid().safeParse(id).success) return;
  await q("update customer_addresses set is_default = (id = $2) where customer_id = $1", [c.id, id]);
  revalidatePath("/cuenta/direcciones");
}
