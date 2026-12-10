# Polo Ralph Lauren Uruguay — Prototipo comercial de tienda digital

> **Prototipo comercial privado.** No es una tienda oficial, no está autorizado por Ralph Lauren Corporation ni por el operador local, y **no procesa pagos reales**. Los productos, precios, stocks, pedidos y métricas son **de demostración**. El sitio envía `noindex` y su `robots.txt` bloquea a todos los buscadores mientras `SITE_INDEXABLE` no sea `true`.

Es una tienda completa y funcional, con su panel de administración. Fue pensada para presentar a los responsables comerciales de la tienda de Boulevard Punta Carretas Shopping (Montevideo) y está preparada para convertirse en la plataforma de venta real una vez aprobada.

## Contenido

| Documento | Qué cubre |
|---|---|
| [`docs/01-investigacion.md`](docs/01-investigacion.md) | Investigación de marca y mercado, fuentes, niveles de confirmación y supuestos |
| [`docs/02-sistema-de-diseno.md`](docs/02-sistema-de-diseno.md) | Tokens, tipografía, componentes, movimiento y criterios de dirección de arte |
| [`docs/03-arquitectura.md`](docs/03-arquitectura.md) | Stack, comparación a medida / Shopify / headless, modelo de datos, flujos |
| [`docs/04-funcionalidades-y-aceptacion.md`](docs/04-funcionalidades-y-aceptacion.md) | Funcionalidad por funcionalidad, con su nivel A / B / C |
| [`docs/05-seguridad.md`](docs/05-seguridad.md) | Medidas de seguridad, datos personales y normativa a revisar |
| [`docs/06-integraciones.md`](docs/06-integraciones.md) | Pagos, facturación electrónica, logística, correo, archivos y analítica |
| [`docs/07-recursos-visuales.md`](docs/07-recursos-visuales.md) | Origen y licencia de cada imagen y tipografía |
| [`docs/08-resultados-pruebas.md`](docs/08-resultados-pruebas.md) | Pruebas ejecutadas y resultados medidos |
| [`docs/09-pendientes-produccion.md`](docs/09-pendientes-produccion.md) | Lo que falta para vender de verdad |
| [`docs/10-resumen-comercial.md`](docs/10-resumen-comercial.md) | Resumen ejecutivo para la presentación |

## Requisitos

- Node.js 20.9 o superior (probado con Node 22).
- npm 10 o superior.
- No hace falta instalar Postgres para la demo: sin `DATABASE_URL`, el proyecto usa **PGlite** (Postgres compilado a WebAssembly) y guarda la base en `./.data/pgdata`.

## Puesta en marcha (demo local)

```bash
npm install
cp .env.example .env.local
# Editá .env.local y completá al menos:
#   SESSION_SECRET  → node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
#   ADMIN_SEED_PASSWORD → una contraseña de 10 caracteres o más para los usuarios demo
npm run dev
```

Abrí `http://localhost:3000`. En el primer arranque, el servidor:

1. aplica las migraciones de `db/migrations/` (registradas en la tabla `schema_migrations`);
2. si no hay productos, carga los **datos de demostración**: 38 productos, variantes, stock en tienda y depósito, configuración, contenidos, promociones de ejemplo, usuarios y algunos pedidos marcados `is_demo`.

### Accesos de demostración

| Usuario | Rol | Dónde |
|---|---|---|
| `admin@demo.local` (o `ADMIN_SEED_EMAIL`) | Administración: todos los permisos | `/admin` |
| `gerencia@demo.local` | Gerencia comercial: todo menos usuarios | `/admin` |
| `tienda@demo.local` | Equipo de tienda: pedidos, retiros, devoluciones e inventario | `/admin` |
| `cliente@demo.local` | Cliente | `/cuenta` |

Todos usan la contraseña de `ADMIN_SEED_PASSWORD`. Si no la definís, el seed genera una aleatoria y la muestra **una sola vez** en la consola del servidor. Después de la presentación conviene cambiarla desde **Admin → Mi contraseña** o crear usuarios nuevos desde **Admin → Usuarios**.

### Reiniciar la demo

```bash
npm run db:reset   # borra .data/pgdata; al volver a iniciar se recrea y se siembra
```

> El seed también puede ejecutarse durante `npm run build`. Creá `.env.local` con `ADMIN_SEED_PASSWORD` **antes** del primer build. Si no, los usuarios demo quedan con una contraseña aleatoria, que se imprime en la salida del build. Para corregirlo: `npm run db:reset` y volver a construir.

## Ver la demo desde el celular

Hay que usar el **modo producción** (`build` + `start`). El modo desarrollo bloquea sus recursos internos cuando se entra desde otra dirección que no sea `localhost`. Se verificó: responde 403 y la página no queda interactiva.

### Opción A: celular y computadora en la misma red Wi‑Fi

```bash
npm install
cp .env.example .env.local      # completar SESSION_SECRET y ADMIN_SEED_PASSWORD
npm run build
npm run start -- -H 0.0.0.0     # escucha en todas las interfaces, puerto 3000
```

1. Averiguá la IP local de la computadora:
   - Windows: `ipconfig` → "Dirección IPv4"
   - macOS: `ipconfig getifaddr en0`
   - Linux: `hostname -I`
2. En el celular, conectado al **mismo Wi‑Fi**, abrí `http://ESA-IP:3000` (por ejemplo, `http://192.168.1.20:3000`).
3. Si no carga, revisá:
   - el firewall: en Windows, aceptá "Permitir acceso" para Node.js en redes privadas;
   - que la red no aísle a los dispositivos entre sí (pasa en muchas redes de invitados, oficinas y shoppings);
   - que no haya una VPN activa en ninguno de los dos equipos.

Toda la tienda, el checkout con la pasarela de prueba y el panel funcionan por `http://IP`. Para comprobarlo, la suite E2E puede correrse contra la IP de la red: `E2E_BASE_URL=http://TU-IP:3100 npm run test:e2e`.

### Opción B: un enlace que funcione desde cualquier lugar (sin computadora)

Publicá la demo en Vercel con una base Postgres gratuita (Neon) y una **contraseña de acceso**: quien no la tenga solo ve la pantalla de ingreso. Los pasos están en **Despliegue → Vercel + Neon**.

## Variables de entorno

Están todas en `.env.example`, comentadas. Resumen:

| Variable | Obligatoria | Uso |
|---|---|---|
| `SESSION_SECRET` | Sí en producción | Firma HMAC de las cookies de sesión (mínimo 32 caracteres). Sin ella, `npm run start` no sirve ninguna ruta |
| `SITE_URL` | Recomendado | URL canónica, sitemap, enlaces en correos. En Vercel, si falta, se usa el dominio de producción del proyecto |
| `SITE_INDEXABLE` | No | `false` (por defecto) → `noindex` + `robots.txt` que bloquea todo |
| `DEMO_MODE` | No | Por defecto activo: barra "Prototipo", pasarela sandbox y datos demo. Solo `false` lo desactiva |
| `DATABASE_URL` (o `POSTGRES_URL`) | En hosting | Postgres real (Neon, Supabase o propio). Vacío → PGlite local. En Vercel es obligatoria |
| `DEMO_ACCESS_PASSWORD` | Recomendado al publicar | Contraseña para entrar a toda la demo. Sin ella, el sitio no pide contraseña |
| `DATABASE_SSL_CA`, `DATABASE_POOL_MAX` | No | Certificado CA y tamaño del pool para Postgres gestionado |
| `PGLITE_DIR` | No | Carpeta de PGlite. `memory://` → base en memoria (la usan las pruebas) |
| `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` | No | Credenciales de los usuarios demo creados por el seed |
| `PAYMENTS_SANDBOX_WEBHOOK_SECRET` | Recomendado | Firma HMAC de los webhooks de la pasarela sandbox |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | No (nivel C) | Adaptador de Mercado Pago, pendiente de credenciales |
| `CRON_SECRET` | En producción | Protege `/api/cron/expire` (vencimiento de reservas) |
| `EMAIL_PROVIDER`, `EMAIL_FROM` | No | Hoy solo `outbox`: los correos quedan en **Admin → Correos** |
| `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | No | Analítica; solo se carga con consentimiento |

Ninguna clave secreta se expone al navegador. Las únicas variables `NEXT_PUBLIC_*` son identificadores públicos de analítica.

## Scripts

```bash
npm run dev         # desarrollo en :3000
npm run build       # build de producción
npm run start       # servidor de producción en :3000
npm run typecheck   # TypeScript (ejecutar antes: npx next typegen)
npm test            # pruebas unitarias e integración (Vitest, base en memoria)
npm run test:e2e    # pruebas de punta a punta (Playwright). Requiere `npm run build` previo
```

Las pruebas E2E levantan su propio servidor de producción en el puerto 3100, con una base descartable en `.data/pgdata-e2e`.

## Despliegue

### Vercel + Neon (recomendado para la demo privada)

1. **Proyecto en Vercel:** importá el repositorio o desplegalo con la CLI (`npx vercel deploy`). Para un nombre de dominio neutro, usá un proyecto como `prl-uy-prototipo`: evitá nombres que parezcan el sitio oficial.
2. **Base de datos:** en el proyecto, abrí **Storage → Create Database → Neon** (plan gratuito) y conectala al proyecto. Vercel define `DATABASE_URL` (o `POSTGRES_URL`) automáticamente. Las migraciones se aplican solas y el catálogo de demostración se carga en el primer build. Conviene elegir la región de la base igual a la de las funciones (por defecto, Washington, `iad1` / `us-east-1`).
3. **Variables de entorno** (Settings → Environment Variables, entorno *Production*):
   - `SESSION_SECRET`: 32 caracteres o más, al azar.
   - `ADMIN_SEED_PASSWORD`: contraseña de los usuarios demo. Definila **antes** del primer build.
   - `DEMO_ACCESS_PASSWORD`: contraseña para entrar a la demo.
   - No hace falta definir `SITE_URL` ni `DEMO_MODE`: la dirección se toma del dominio de producción del proyecto y el modo demostración está activo por defecto. No definas `SITE_INDEXABLE`.
4. **Volvé a desplegar** (Deployments → Redeploy) para que el build tome la base y las variables.
5. Abrí `https://TU-PROYECTO.vercel.app` desde el celular, ingresá la contraseña de acceso y listo. El panel está en `/admin`.

Notas:
- Las fotos subidas desde el panel se guardan en la base, así que funcionan en Vercel sin configuración extra.
- El vencimiento de reservas ocurre de forma perezosa en cada operación de checkout. Opcionalmente, un cron puede llamar a `GET /api/cron/expire` con `Authorization: Bearer $CRON_SECRET`.
- Con Supabase en lugar de Neon el proceso es el mismo: `0002_rls.sql` activa RLS en todas las tablas sin políticas públicas, así que la clave `anon` no puede leer ni escribir nada.

### Opción servidor Node propio

```bash
npm ci && npm run build
NODE_ENV=production SESSION_SECRET=... DATABASE_URL=... npm run start
```

Detrás de un proxy inverso con HTTPS (Nginx o Caddy). Con PGlite y sin `DATABASE_URL` también funciona, pero solo es apto para una demo de una sola instancia, porque la base vive en el disco del servidor.

## Estructura

```
src/
  app/(store)/        tienda: inicio, catálogo, producto, bolsa, cuenta, páginas informativas
  app/(checkout)/     checkout y pasarela sandbox (layout sin distracciones)
  app/admin/          panel: login y (panel)/… con permisos por rol
  app/api/            cotización, pedidos, webhooks, búsqueda, cron, salud
  components/         UI por dominio (store, catalog, product, cart, checkout, account, admin)
  lib/commerce/       reglas puras compartidas (precios, cuotas, validaciones UY)
  lib/server/         base de datos, servicios, repositorios, seguridad, integraciones
  data/               catálogo demo, configuración y contenidos por defecto
db/migrations/        SQL versionado (esquema, RLS, favoritos)
tests/unit/           Vitest
e2e/                  Playwright
docs/                 documentación del proyecto
```
