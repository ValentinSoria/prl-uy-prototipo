"use server";

import { revalidatePath } from "next/cache";
import { DEFAULT_CONTENT, type Content } from "@/data/defaults";
import { CONTENT_HINTS, CONTENT_SECTIONS } from "@/components/admin/structured-hints";
import { actorOf, adminFor, done } from "@/lib/server/admin";
import { audit, getContent, saveContent } from "@/lib/server/repositories/settings";
import { mergeDefaults, parseStructured, validateCommon, versionOf } from "@/lib/server/structured";

export async function saveContentAction(fd: FormData) {
  const admin = await adminFor("content");
  const key = String(fd.get("key")) as keyof Content;
  const back = "/admin/contenido";
  if (!CONTENT_SECTIONS.some((s) => s.key === key)) done(back, { error: "Sección inexistente." });
  const current = mergeDefaults(DEFAULT_CONTENT[key], (await getContent())[key]);
  if (String(fd.get("version")) !== versionOf(current)) done(back, { error: "Otra persona modificó esta sección mientras editabas. Revisá los valores actuales y volvé a guardar." }, { seccion: key });
  const parsed = parseStructured(current, DEFAULT_CONTENT[key], fd, CONTENT_HINTS, key);
  const checked = await validateCommon(parsed.value, CONTENT_HINTS);
  const errors = [...parsed.errors, ...checked.errors];
  if (errors.length) done(back, { error: errors.slice(0, 6).join(" · ") }, { seccion: key });
  await saveContent(key, checked.value as Content[typeof key], actorOf(admin));
  await audit(actorOf(admin), "content_update", "content", key, {});
  revalidatePath("/", "layout");
  done(back, { ok: "Cambios publicados en la tienda." }, { seccion: key });
}

export async function resetContentAction(fd: FormData) {
  const admin = await adminFor("content");
  const key = String(fd.get("key")) as keyof Content;
  if (!CONTENT_SECTIONS.some((s) => s.key === key)) done("/admin/contenido", { error: "Sección inexistente." });
  await saveContent(key, structuredClone(DEFAULT_CONTENT[key]), actorOf(admin));
  await audit(actorOf(admin), "content_reset", "content", key, {});
  revalidatePath("/", "layout");
  done("/admin/contenido", { ok: "Se restauró el contenido original de la propuesta." }, { seccion: key });
}
