import "server-only";
import { q, q1 } from "./db/client";

/**
 * Fotos subidas desde el panel. Se guardan en la base (tabla media_uploads) y no en
 * disco, para que funcionen igual en un servidor propio y en hosting serverless,
 * donde el sistema de archivos no persiste. Límite: 5 MB por imagen.
 * Para catálogos grandes conviene almacenamiento de objetos (ver docs/06-integraciones.md).
 */
export const UPLOAD_MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
export type UploadExt = keyof typeof UPLOAD_MIME;
export const UPLOAD_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

export async function saveUpload(name: string, ext: UploadExt, data: Uint8Array) {
  await q("insert into media_uploads (name, mime, data, bytes) values ($1, $2, $3, $4)", [name, UPLOAD_MIME[ext], data, data.byteLength]);
}

export async function readUpload(name: string) {
  if (!UPLOAD_NAME.test(name)) return null;
  const row = await q1<{ mime: string; data: Uint8Array }>("select mime, data from media_uploads where name = $1", [name]);
  return row ? { mime: row.mime, data: new Uint8Array(row.data) } : null;
}

export async function deleteUpload(name: string) {
  await q("delete from media_uploads where name = $1", [name]);
}

/** Nombres de las fotos subidas, de la más reciente a la más antigua. */
export async function uploadNames() {
  return (await q<{ name: string }>("select name from media_uploads order by created_at desc")).map((r) => r.name);
}
