import "server-only";
import path from "node:path";

/**
 * Carpeta de fotos subidas desde el panel. En la demo es disco local (.data/uploads).
 * En producción (serverless) debe reemplazarse por almacenamiento de objetos
 * (Supabase Storage, S3 o similar): ver docs/06-integraciones.md.
 */
export function uploadsDir() {
  return process.env.UPLOADS_DIR ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOADS_DIR) : path.join(process.cwd(), ".data", "uploads");
}
