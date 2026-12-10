/**
 * Verificación al iniciar el servidor de producción: sin SESSION_SECRET las sesiones
 * no se pueden firmar de forma segura, así que el servidor no arranca (en lugar de
 * fallar más tarde, en cada request que traiga una cookie de sesión).
 * No aplica durante `next build`, para poder compilar sin secretos.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") return;
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error("SESSION_SECRET debe definirse (mínimo 32 caracteres) en producción. Ver README → Variables de entorno.");
  }
}
