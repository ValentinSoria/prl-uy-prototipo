import "server-only";
import { z } from "zod";
import { q, q1 } from "../db/client";
import { hashPassword, randomToken, sha256, verifyPassword } from "../security/crypto";
import { ADMIN_COOKIE, CUSTOMER_COOKIE, clearCookie, readSession, setSessionCookie } from "../security/session";
import { sendEmail } from "./notifications";
import { isValidEmail, isValidUYPhone } from "@/lib/commerce/validation";
import { siteUrl } from "@/lib/site";

const site = () => siteUrl();
const CUSTOMER_TTL = 60 * 60 * 24 * 30; // 30 días
const ADMIN_TTL = 60 * 60 * 10; // 10 horas (jornada)

export const passwordRule = z.string().min(10, "Usá al menos 10 caracteres.").max(128).refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Combiná letras y números.");
const email = z.string().trim().toLowerCase().max(120).refine(isValidEmail, "Ingresá un correo válido.");

// ── Clientes ─────────────────────────────────────────────────
export interface CustomerRow { id: string; email: string; first_name: string | null; last_name: string | null; phone: string | null; document: string | null; marketing_opt_in: boolean; created_at: string }

export const registerSchema = z.object({
  firstName: z.string().trim().min(1, "Ingresá tu nombre.").max(60),
  lastName: z.string().trim().min(1, "Ingresá tu apellido.").max(60),
  email,
  password: passwordRule,
  marketingOptIn: z.boolean().optional().default(false),
  acceptTerms: z.literal(true, { error: "Necesitamos que aceptes los términos y la política de privacidad." }),
});

export async function registerCustomer(input: z.infer<typeof registerSchema>) {
  const exists = await q1("select 1 from customers where email = $1", [input.email]);
  if (exists) return { ok: false as const, error: "Ya existe una cuenta con ese correo. Ingresá o recuperá tu contraseña." };
  const hash = await hashPassword(input.password);
  const row = await q1<{ id: string }>(
    "insert into customers (email, password_hash, first_name, last_name, marketing_opt_in, marketing_opt_in_at) values ($1,$2,$3,$4,$5, case when $5 then now() end) returning id",
    [input.email, hash, input.firstName, input.lastName, input.marketingOptIn]);
  if (input.marketingOptIn) await q("insert into newsletter_subscribers (email, first_name, source) values ($1,$2,'registro') on conflict (email) do nothing", [input.email, input.firstName]);
  await setSessionCookie(CUSTOMER_COOKIE, row!.id, "customer", CUSTOMER_TTL);
  await sendEmail(input.email, "Tu cuenta fue creada", "account_created", [`Hola, ${input.firstName}:`, "", "Tu cuenta quedó creada. Desde Mi cuenta podés seguir tus pedidos, guardar direcciones y favoritos.", `${site()}/cuenta`]);
  return { ok: true as const };
}

export async function loginCustomer(mail: string, password: string) {
  const row = await q1<{ id: string; password_hash: string | null }>("select id, password_hash from customers where email = $1", [mail.trim().toLowerCase()]);
  const ok = await verifyPassword(password, row?.password_hash);
  if (!row || !ok) return { ok: false as const, error: "Correo o contraseña incorrectos." };
  await setSessionCookie(CUSTOMER_COOKIE, row.id, "customer", CUSTOMER_TTL);
  return { ok: true as const };
}

export async function logoutCustomer() {
  await clearCookie(CUSTOMER_COOKIE);
}

export async function currentCustomer(): Promise<CustomerRow | null> {
  const s = await readSession(CUSTOMER_COOKIE, "customer");
  if (!s) return null;
  return q1<CustomerRow>("select id, email, first_name, last_name, phone, document, marketing_opt_in, created_at from customers where id = $1", [s.sub]);
}

/** Siempre responde igual (no revela si el correo existe). El enlace vence en 1 hora y es de un solo uso. */
export async function requestPasswordReset(mail: string) {
  const row = await q1<{ id: string; first_name: string | null }>("select id, first_name from customers where email = $1", [mail.trim().toLowerCase()]);
  if (!row) return;
  const token = randomToken(32);
  await q("delete from password_resets where customer_id = $1 or expires_at < now()", [row.id]);
  await q("insert into password_resets (token_hash, customer_id, expires_at) values ($1,$2, now() + interval '1 hour')", [sha256(token), row.id]);
  await sendEmail(mail.trim().toLowerCase(), "Restablecé tu contraseña", "password_reset", [
    `Hola${row.first_name ? `, ${row.first_name}` : ""}:`, "", "Recibimos un pedido para restablecer tu contraseña. El enlace vence en 1 hora:",
    `${site()}/cuenta/restablecer?token=${token}`, "", "Si no lo pediste, ignorá este correo.",
  ], { kind: "password_reset" });
}

export async function resetPassword(token: string, password: string) {
  const row = await q1<{ customer_id: string }>("update password_resets set used_at = now() where token_hash = $1 and used_at is null and expires_at > now() returning customer_id", [sha256(token)]);
  if (!row) return { ok: false as const, error: "El enlace venció o ya se usó. Pedí uno nuevo." };
  await q("update customers set password_hash = $2, updated_at = now() where id = $1", [row.customer_id, await hashPassword(password)]);
  await setSessionCookie(CUSTOMER_COOKIE, row.customer_id, "customer", CUSTOMER_TTL);
  return { ok: true as const };
}

export const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Ingresá tu nombre.").max(60),
  lastName: z.string().trim().min(1, "Ingresá tu apellido.").max(60),
  phone: z.string().trim().max(20).refine((v) => !v || isValidUYPhone(v), "Teléfono no válido.").optional().default(""),
  marketingOptIn: z.boolean(),
});

export async function updateProfile(customerId: string, p: z.infer<typeof profileSchema>) {
  await q(`update customers set first_name = $2, last_name = $3, phone = nullif($4,''), updated_at = now(),
     marketing_opt_in_at = case when $5 and not marketing_opt_in then now() when not $5 then null else marketing_opt_in_at end, marketing_opt_in = $5 where id = $1`,
    [customerId, p.firstName, p.lastName, p.phone, p.marketingOptIn]);
  const c = await q1<{ email: string }>("select email from customers where id = $1", [customerId]);
  if (c && !p.marketingOptIn) await q("delete from newsletter_subscribers where email = $1", [c.email]);
  if (c && p.marketingOptIn) await q("insert into newsletter_subscribers (email, first_name, source) values ($1,$2,'cuenta') on conflict (email) do nothing", [c.email, p.firstName]);
}

// ── Administración ───────────────────────────────────────────
export type AdminRole = "owner" | "manager" | "store";
export interface AdminUser { id: string; email: string; name: string; role: AdminRole }

export type Permission =
  | "dashboard" | "orders" | "pickups" | "returns" | "inventory" | "products" | "content" | "settings" | "users" | "emails" | "import";

const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  owner: ["dashboard", "orders", "pickups", "returns", "inventory", "products", "content", "settings", "users", "emails", "import"],
  manager: ["dashboard", "orders", "pickups", "returns", "inventory", "products", "content", "settings", "emails", "import"],
  store: ["dashboard", "orders", "pickups", "returns", "inventory"],
};
export const ROLE_LABEL: Record<AdminRole, string> = { owner: "Administración", manager: "Gerencia comercial", store: "Equipo de tienda" };

export function can(user: Pick<AdminUser, "role"> | null, perm: Permission) {
  return !!user && ROLE_PERMISSIONS[user.role].includes(perm);
}

export async function loginAdmin(mail: string, password: string) {
  const row = await q1<{ id: string; password_hash: string; active: boolean }>("select id, password_hash, active from admin_users where email = $1", [mail.trim().toLowerCase()]);
  const ok = await verifyPassword(password, row?.password_hash);
  if (!row || !ok || !row.active) return { ok: false as const, error: "Credenciales incorrectas o usuario inactivo." };
  await q("update admin_users set last_login_at = now() where id = $1", [row.id]);
  await setSessionCookie(ADMIN_COOKIE, row.id, "admin", ADMIN_TTL);
  return { ok: true as const };
}

export async function logoutAdmin() {
  await clearCookie(ADMIN_COOKIE);
}

/** Revalida contra la base en cada request: un usuario desactivado pierde el acceso al instante. */
export async function currentAdmin(): Promise<AdminUser | null> {
  const s = await readSession(ADMIN_COOKIE, "admin");
  if (!s) return null;
  return q1<AdminUser>("select id, email, name, role from admin_users where id = $1 and active", [s.sub]);
}
