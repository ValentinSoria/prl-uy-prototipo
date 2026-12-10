/**
 * URL pública del sitio: SITE_URL si está definida; en Vercel, el dominio de producción
 * del proyecto (variable de sistema VERCEL_PROJECT_PRODUCTION_URL); si no, localhost.
 */
export function siteUrl() {
  const explicit = process.env.SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const isHttps = () => siteUrl().startsWith("https://");
