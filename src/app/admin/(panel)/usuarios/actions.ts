"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actorOf, adminFor, done, str } from "@/lib/server/admin";
import { q, q1 } from "@/lib/server/db/client";
import { audit } from "@/lib/server/repositories/settings";
import { hashPassword } from "@/lib/server/security/crypto";
import { sendEmail } from "@/lib/server/services/notifications";
import { ROLE_LABEL, type AdminRole } from "@/lib/server/services/auth";

const BACK = "/admin/usuarios";
const ROLES = ["owner", "manager", "store"] as const;

/** Contraseña temporal legible: 4 grupos de 4 caracteres sin ambiguos (0/O, 1/l). */
function tempPassword() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const groups = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join(""));
  return `${groups.join("-")}-${randomInt(10)}`;
}

export interface UserFormState { ok?: string; error?: string; password?: string; email?: string }

const createSchema = z.object({
  name: z.string().trim().min(2, "Ingresá el nombre.").max(80),
  email: z.string().trim().toLowerCase().email("Correo no válido.").max(160),
  role: z.enum(ROLES, { error: "Elegí un rol." }),
});

export async function createUserAction(_: UserFormState, fd: FormData): Promise<UserFormState> {
  const admin = await adminFor("users");
  const p = createSchema.safeParse({ name: fd.get("name"), email: fd.get("email"), role: fd.get("role") });
  if (!p.success) return { error: p.error.issues.map((i) => i.message).join(" · ") };
  if (await q1("select 1 from admin_users where email = $1", [p.data.email])) return { error: "Ya existe un usuario con ese correo." };
  const password = tempPassword();
  await q("insert into admin_users (email, name, password_hash, role) values ($1,$2,$3,$4)", [p.data.email, p.data.name, await hashPassword(password), p.data.role]);
  await sendEmail(p.data.email, "Tu acceso al panel de la tienda", "admin_user_created", [
    `Hola, ${p.data.name}:`, "", `Te dieron acceso al panel de gestión con el rol «${ROLE_LABEL[p.data.role]}».`,
    "La contraseña temporal te la entrega la persona que creó tu usuario, por un canal separado. Cambiala desde «Mi contraseña» al ingresar.",
  ], { kind: "admin_user_created" });
  await audit(actorOf(admin), "admin_user_create", "admin_user", p.data.email, { role: p.data.role });
  revalidatePath(BACK);
  return { ok: "Usuario creado.", password, email: p.data.email };
}

export async function resetUserPasswordAction(_: UserFormState, fd: FormData): Promise<UserFormState> {
  const admin = await adminFor("users");
  const id = str(fd, "id");
  const u = await q1<{ email: string }>("select email from admin_users where id = $1", [id]);
  if (!u) return { error: "Usuario inexistente." };
  if (id === admin.id) return { error: "Para cambiar tu propia contraseña usá «Mi contraseña»." };
  const password = tempPassword();
  await q("update admin_users set password_hash = $2 where id = $1", [id, await hashPassword(password)]);
  await audit(actorOf(admin), "admin_user_password_reset", "admin_user", u.email, {});
  return { ok: "Contraseña restablecida.", password, email: u.email };
}

async function activeOwners(exceptId: string) {
  return (await q1<{ n: number }>("select count(*)::int as n from admin_users where role = 'owner' and active and id <> $1", [exceptId]))?.n ?? 0;
}

export async function updateUserAction(fd: FormData) {
  const admin = await adminFor("users");
  const id = str(fd, "id");
  const role = str(fd, "role") as AdminRole;
  const active = fd.get("active") === "on";
  if (!ROLES.includes(role as (typeof ROLES)[number])) done(BACK, { error: "Rol no válido." });
  const u = await q1<{ email: string; role: AdminRole; active: boolean }>("select email, role, active from admin_users where id = $1", [id]);
  if (!u) done(BACK, { error: "Usuario inexistente." });
  if (id === admin.id && (role !== u.role || !active)) done(BACK, { error: "No podés cambiar tu propio rol ni desactivar tu usuario." });
  if (u.role === "owner" && (role !== "owner" || !active) && (await activeOwners(id)) === 0) done(BACK, { error: "Tiene que quedar al menos un usuario activo con rol Administración." });
  await q("update admin_users set role = $2, active = $3 where id = $1", [id, role, active]);
  await audit(actorOf(admin), "admin_user_update", "admin_user", u.email, { before: { role: u.role, active: u.active }, after: { role, active } });
  done(BACK, { ok: `Usuario ${u.email} actualizado.${!active && u.active ? " Perdió el acceso de inmediato." : ""}` });
}
