# Pendientes para pasar a producción

El prototipo **no está preparado para cobrar dinero real**. Esta lista separa lo que depende de **decisiones del negocio**, de **contratos con proveedores** y de **trabajo técnico**, con el responsable sugerido para cada punto. La prioridad 1 bloquea el lanzamiento; la 2 es necesaria en los primeros meses; la 3 es mejora.

## 1. Decisiones de negocio y autorizaciones

| # | Pendiente | Prioridad | Responsable |
|---|---|---|---|
| 1.1 | **Autorización de la marca** para operar una tienda online con el nombre, el logotipo y el material de Polo Ralph Lauren en Uruguay. Hasta entonces el sitio sigue siendo privado y con `noindex`. | 1 | Operador local / Ralph Lauren |
| 1.2 | **Identificar al operador** (razón social, RUT, domicilio) para términos, privacidad, facturación y contacto. | 1 | Operador local |
| 1.3 | **Moneda de venta:** la demo usa UYU según el brief, mientras Club House publica en USD. Hay que definir y alinear con la lista de precios oficial. | 1 | Comercial |
| 1.4 | **Catálogo real:** productos, fotos, descripciones, composición, guías de talle y precios. Reemplaza los 38 productos de demostración. Se carga por panel o por importación CSV (hoy cubre stock y precios; la carga masiva de productos nuevos es trabajo técnico, ver 3.6). | 1 | Comercial / Marca |
| 1.5 | **Políticas comerciales:** costos y plazos de envío por zona, envío gratis, retiro, plazo de guarda, plazo de cambio, cuotas sin recargo y promociones bancarias. Hoy son **valores de ejemplo** editables. | 1 | Comercial |
| 1.6 | **Horario y contacto de la tienda:** hay una discrepancia sobre los domingos entre la ficha de la marca y el shopping, y no hay teléfono ni correo propios de la tienda. | 1 | Tienda |
| 1.7 | **Modelo de stock:** si la tienda usa un POS y si hay depósito separado; frecuencia de sincronización. | 1 | Operaciones |
| 1.8 | Revisar en persona el sitio internacional (ralphlauren.com y ralphlauren.global): no fue accesible para la investigación automatizada. | 2 | Marca / Agencia |

## 2. Proveedores y contratos

| # | Pendiente | Prioridad | Notas |
|---|---|---|---|
| 2.1 | **Pasarela de pagos:** elegir entre Mercado Pago, Plexo, Handy o dLocal, firmar contrato y obtener credenciales. El adaptador de Mercado Pago ya existe (sin probar contra la API real). | 1 | Ver `06-integraciones.md` §1 |
| 2.2 | **Facturación electrónica (CFE)** con un proveedor habilitado por DGI: e‑Ticket, e‑Factura y notas de crédito. | 1 | Ver §2 |
| 2.3 | **Operador logístico** para Montevideo e interior; idealmente con API de etiquetas y seguimiento. | 1 | Ver §3 |
| 2.4 | **Correo transaccional** (Resend, Postmark o SES) y configuración de SPF, DKIM y DMARC en el dominio. | 1 | Ver §5 |
| 2.5 | **Dominio y hosting** (Vercel + Supabase sugerido) con plan de pago, *backups* y región adecuada. | 1 | |
| 2.6 | Cuentas de **GTM, GA4 y Meta** a nombre del operador, si se van a usar. | 2 | |

## 3. Trabajo técnico

| # | Pendiente | Prioridad | Estimación orientativa |
|---|---|---|---|
| 3.1 | Integrar y certificar la pasarela elegida (aprobación, rechazo, pendiente, reembolso real con `refund()`, conciliación). | 1 | 1–2 semanas, según el proveedor |
| 3.2 | Integrar CFE con cola de reintentos y reimpresión desde el panel. | 1 | 1–2 semanas |
| 3.3 | Envío real de correos con plantillas HTML con la marca (hoy son texto) y la bandeja de salida como registro. | 1 | 3–5 días |
| 3.4 | Pasar las fotos subidas de la base a almacenamiento de objetos con CDN (Supabase Storage o S3) cuando el catálogo real lo justifique. | 3 | 2–3 días |
| 3.5 | **Seguridad:** Content-Security-Policy, 2FA para el panel, invalidación de sesiones al cambiar la contraseña y *rate limiting* compartido (Redis o Postgres). | 1 | 1 semana |
| 3.6 | Importación masiva de **productos nuevos** por CSV (hoy cubre stock y precios) o integración con el maestro de productos del operador. | 2 | 3–5 días |
| 3.7 | Sincronización con el POS de la tienda, si existe. | 2 | Depende del sistema |
| 3.8 | Integración logística (cotización, etiquetas, tracking automático). | 2 | 1 semana |
| 3.9 | Prueba de accesibilidad con lector de pantalla (NVDA y VoiceOver) y con usuarios. Hoy solo hay verificación automatizada. | 2 | 2–3 días |
| 3.10 | Medición de rendimiento en campo (Core Web Vitals reales) después del lanzamiento. Hoy solo hay medición de laboratorio. | 2 | Continuo |
| 3.11 | *Pentest* externo y `npm audit` en CI. | 1 | Proveedor externo |
| 3.12 | Monitoreo de errores (Sentry o similar) y alertas sobre webhooks fallidos y reservas vencidas. | 2 | 1–2 días |
| 3.13 | Catálogo y búsqueda: hoy se filtra en el servidor sobre el catálogo completo cargado desde Postgres, con texto normalizado sin acentos. Es adecuado para decenas o pocos cientos de productos. Con un catálogo grande, conviene llevar filtros y búsqueda a SQL (`tsvector` o `pg_trgm`) o a un servicio de búsqueda. | 2 | 3–5 días |
| 3.14 | Gift cards y transferencia bancaria (configuradas pero deshabilitadas). | 3 | |

## 4. Legal y contable (borradores a revisar)

| # | Pendiente | Prioridad |
|---|---|---|
| 4.1 | Revisión legal de **términos y condiciones, privacidad, cambios y devoluciones**, y del texto y la vigencia del **botón de arrepentimiento** (Ley 17.250 y Rendición de Cuentas 2025). | 1 |
| 4.2 | Inscribir la base de datos ante la **URCDP** (Ley 18.331) y definir el procedimiento de derechos y los plazos de conservación. | 1 |
| 4.3 | Confirmar con el contador el tratamiento de la **Ley 19.210** (devolución de IVA por pago electrónico) y si se muestra en el checkout. | 1 |
| 4.4 | Política de cookies definitiva, una vez decididas las herramientas de analítica. | 2 |
| 4.5 | Licencias de imagen: reemplazar la fotografía de Pexels por material oficial o confirmar su uso comercial. | 1 |

## 5. Antes de abrir al público

1. Ejecutar `npm run db:reset` o crear la base de producción vacía y cargar el catálogo real. **No llevar los pedidos ni usuarios de demostración a producción.**
2. Definir `DEMO_MODE=false`, `SESSION_SECRET` nuevo, `CRON_SECRET`, credenciales de la pasarela y `SITE_URL` definitivo.
3. Crear usuarios reales del panel y eliminar los de demostración.
4. Hacer una compra real de punta a punta con cada medio de pago y reembolsarla.
5. Recién con la aprobación de la marca: `SITE_INDEXABLE=true`, enviar el sitemap a Search Console y quitar la barra "Prototipo comercial privado". Hoy se muestra siempre, a propósito, y se retira de los layouts `(store)` y `(checkout)`.
