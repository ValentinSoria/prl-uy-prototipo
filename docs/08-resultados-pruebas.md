# Resultados de pruebas

Fecha de ejecución: 10 de diciembre de 2026, sobre la versión final del prototipo.

Todos los resultados son **mediciones de laboratorio** en el entorno de desarrollo: servidor local, base PGlite y navegador Chromium automatizado. **No son mediciones de usuarios reales ni de un hosting de producción.** Ninguna cifra de este documento es una métrica comercial.

## 1. Resumen

| Prueba | Herramienta | Resultado |
|---|---|---|
| Tipos (TypeScript estricto) | `tsc --noEmit` | Sin errores |
| Build de producción | `next build` | Exitoso, sin advertencias |
| Unitarias e integración | Vitest | **50 de 50** aprobadas (9 archivos) |
| Punta a punta | Playwright (escritorio 1440 px y Pixel 7) | **13 de 13** aprobadas |
| Punta a punta por IP de red (como un celular en el mismo Wi‑Fi) | Playwright con `E2E_BASE_URL=http://IP:3100` | **13 de 13** aprobadas, después de la corrección de la sección 3 |
| Recorrido de la tienda | Script Playwright | **80 de 80** páginas con estado 200, sin errores de consola y sin enlaces vacíos ni anclas rotas |
| Recorrido del panel (rol Administración) | Script Playwright | **63 de 63** vistas limpias: estado 200, sin errores de consola, sin enlaces vacíos ni redirecciones inesperadas |
| Flujos del panel | Scripts Playwright | 36 verificaciones de configuración, contenido, permisos, usuarios e importación, más el flujo completo de retiro y de productos: todas aprobadas |
| Accesibilidad automatizada | Script propio (23 páginas) | 0 observaciones (después de las correcciones de la sección 5) |
| Contraste de texto | Script propio + medición sobre píxeles reales | Sin fallas (después de las correcciones) |
| Desborde horizontal | Playwright | Sin desborde a 320 y 375 px (tienda) ni a 375 px (19 vistas del panel) |
| Rendimiento | Playwright + PerformanceObserver | Ver la sección 4 |

## 2. Pruebas unitarias y de integración (Vitest)

Las pruebas de integración corren contra una base Postgres real **en memoria** (PGlite, `PGLITE_DIR=memory://`): ejercitan el mismo SQL, las restricciones y las transacciones que usa la aplicación.

| Archivo | Qué verifica |
|---|---|
| `validation.test.ts` (7) | Cédula uruguaya con dígito verificador (con o sin puntos y guion); RUT módulo 11, prefijo y posiciones 9 y 10; teléfonos móviles y fijos, con o sin +598; correo y código postal |
| `rules.test.ts` (11) | Zonas de envío (prioridad de localidad, departamento y comodín; tildes); envío gratis solo en el método estándar; descuentos (porcentaje, monto, envío; vencidos, futuros, agotados, mínimo); cuotas por medio; máquinas de estado de pedido y pago |
| `csv.test.ts` (4) | Neutralización de fórmulas (inyección CSV); BOM y CRLF para Excel; lectura con coma o punto y coma, comillas y saltos de línea; ida y vuelta |
| `utils.test.ts` (2) | Identificadores únicos (UUID v4) también en contextos no seguros (`http://IP`), sin `crypto.randomUUID` |
| `site.test.ts` (5) | Dirección del sitio: `SITE_URL` tiene prioridad; si falta, se usa el dominio de producción de Vercel; sin configuración, `localhost`. URL de la base: `DATABASE_URL`, `POSTGRES_URL` o sus variantes con prefijo |
| `access.test.ts` (4) | Contraseña de acceso: token estable que cambia con la contraseña o el secreto; comparación en tiempo constante; solo redirige a rutas internas. La lista de fotos editoriales coincide con la carpeta |
| `media.integration.test.ts` (3) | Fotos subidas en la base: se guardan y devuelven los mismos bytes, aparecen en la biblioteca, la validación de contenidos las reconoce, se rechazan nombres inválidos y se borran |
| `structured.test.ts` (5) | Formularios de configuración: conservación de tipos, números inválidos, campos de solo lectura, bloqueo del modo producción, alta y baja de elementos |
| `orders.integration.test.ts` (9) | Seed de 30 a 40 productos marcados demo; **sin sobreventa con compras simultáneas**; idempotencia del checkout; rechazo de total adulterado; cuotas por encima del máximo; webhook repetido aplicado una sola vez y descuento de stock; firma HMAC; vencimiento de reservas; stock por debajo de lo reservado |

### Verificación con PostgreSQL 16 real

Además de PGlite, se probó la aplicación contra un servidor PostgreSQL 16 local, tal como se conectaría Neon en Vercel:

- **Variable con prefijo.** Con la URL de la base en `STORAGE_DATABASE_URL`, el build de producción aplicó las 4 migraciones y cargó el catálogo (34 productos). Después, las 13 pruebas E2E pasaron contra esa base.
- **Arranque simultáneo.** Cuatro servidores arrancaron a la vez contra una base vacía y consultaron `/api/health` en paralelo. Los cuatro respondieron bien y la base quedó con una sola carga de datos: 4 migraciones, 34 productos, 3 usuarios del panel y 13 pedidos demo. No hubo duplicados ni errores. Esto confirma que el candado de migración funciona.

## 3. Pruebas de punta a punta (Playwright, build de producción)

| Proyecto | Prueba |
|---|---|
| Escritorio | El inicio se identifica como prototipo, con `noindex` y sin errores de consola |
| Escritorio | Catálogo: los filtros se reflejan en la URL compartible; búsqueda |
| Escritorio | Ficha: exige talle y agrega a la bolsa |
| Escritorio | Checkout: valida los datos y completa una compra con retiro en tienda (pasarela de prueba) |
| Escritorio | Pago rechazado: se reintenta con otro medio y se aprueba |
| Escritorio | SEO técnico: `robots.txt` bloquea todo y el sitemap responde |
| Escritorio | Panel: retiro en tienda de punta a punta (preparar, avisar, código incorrecto rechazado, entrega con código) |
| Escritorio | Panel: el equipo de tienda no accede a configuración ni a usuarios |
| Escritorio | Panel: un cambio de configuración se refleja en la tienda y se valida |
| Escritorio | Panel: acceso sin sesión redirige al ingreso |
| Móvil (Pixel 7) | Sin desborde horizontal a 320 px (8 páginas) |
| Móvil (Pixel 7) | Sin desborde horizontal a 375 px (8 páginas) |
| Móvil (Pixel 7) | Menú móvil y barra de compra fija en la ficha |

Comando: `npm run build && npm run test:e2e`. Tiempo total de la última corrida: alrededor de 1 minuto.

**Acceso desde otra IP (celular en la red local).** Al probar la tienda por `http://IP-de-la-red` apareció un error que las pruebas por `localhost` no detectaban. `crypto.randomUUID` solo existe en contextos seguros (HTTPS o `localhost`), y el checkout lo usaba para la clave de idempotencia: por IP, el checkout no se cargaba. Se reemplazó por una función con alternativa basada en `crypto.getRandomValues` (`uuid()` en `src/lib/utils.ts`, con prueba unitaria) y la suite completa pasó por IP. El modo desarrollo (`next dev`) bloquea sus recursos internos desde otras IP (responde 403), así que para el celular hay que usar `build` + `start` (ver README).

### Demo publicada con contraseña de acceso

Se verificó con un iPhone 13 emulado, entrando por la IP de la red, con `DEMO_ACCESS_PASSWORD` activa. Las 12 verificaciones pasaron:

- sin contraseña, redirige a `/acceso` conservando el destino;
- las API responden 401 y `/api/health` sigue accesible;
- una contraseña incorrecta se rechaza; con la correcta, vuelve a la página pedida;
- las fotos y el optimizador de imágenes funcionan;
- el checkout está operativo;
- se sube una foto desde el panel y se sirve desde la base;
- no hay errores de consola.

## 4. Rendimiento (laboratorio)

**Condiciones:**

- Build de producción (`next start`) en la misma máquina que el navegador.
- Mediana de 3 cargas con caché fría, después de una visita de calentamiento del servidor.
- LCP y CLS medidos con `PerformanceObserver`. "Transferido" es la suma de `transferSize` de los recursos.
- El perfil móvil emula un Pixel 7 con red limitada a 1,6 Mbps y 150 ms de latencia, y CPU 4 veces más lenta.

| Página | Escritorio · LCP | Escritorio · CLS | Móvil limitado · LCP | Móvil limitado · CLS | Transferido (móvil) |
|---|---|---|---|---|---|
| Inicio `/` | 196 ms | 0 | 1.900 ms | 0 | 459 KB |
| Departamento `/hombre` | 192 ms | 0 | 984 ms | 0 | 272 KB |
| Ficha de producto | 172 ms | 0 | 840 ms | 0 | 258 KB |
| Checkout | 88 ms | 0 | 768 ms | 0 | 242 KB |

Todas las páginas quedan por debajo de los umbrales "bueno" de Core Web Vitals (LCP < 2,5 s y CLS < 0,1) **en estas condiciones de laboratorio**. El inicio móvil (1,9 s) es la página con menos margen, por el peso de la fotografía del hero. Los valores reales dependerán del hosting, de la CDN, de la red de cada usuario y de las fotos definitivas. Hay que medirlos en campo después del lanzamiento.

**Problema detectado y corregido.** La primera medición dio un **CLS de 0,115 en el checkout de escritorio**, por encima del umbral de 0,1. Tenía dos causas:

1. El esqueleto de carga y el contenido final compartían el mismo nodo del DOM, y el pie de página quedaba visible y se desplazaba.
2. El resumen del pedido crecía al llegar la cotización.

Se separaron los estados con claves distintas, se reservó el alto del área principal y del resumen, y se volvió a medir: **CLS 0 con la bolsa vacía y con productos**.

## 5. Accesibilidad (automatizada)

El script recorre 23 páginas de la tienda, el checkout y el ingreso al panel. Verifica `lang`, título, un único `h1` visible, `<main>`, `alt` en todas las imágenes, nombre accesible en enlaces y botones, etiqueta en todos los campos, ids duplicados, saltos de nivel de encabezado y enlace "Saltar al contenido".

| Hallazgo | Corrección |
|---|---|
| Catálogo: salto de `h1` a `h3` (títulos de producto) | Encabezado `h2` "Productos" para lectores de pantalla |
| Checkout sin enlace "Saltar al contenido" | Agregado |
| Talle agotado con contraste 3,44:1 (es un control activo, porque permite pedir aviso de reposición) | Color de texto con contraste de 6,4:1 o más, conservando el tachado |
| Títulos de pasos futuros del checkout con contraste 3,44:1 | Mismo ajuste |
| **Texto del hero sobre fotografía con contraste de 1,6 a 1,9:1** (camisas blancas detrás del texto) | Velo inferior más denso, distinto en móvil y escritorio. Medido sobre los píxeles reales de la foto: de 6 a 6,7:1 en escritorio y de 7,6 a 8,3:1 en móvil |
| Dos textos alternativos que no describían la foto (`sweater-marfil.jpg`, `tenis-hombre.jpg`) | Reescritos tras revisar cada imagen |

Resultado final: **0 observaciones** en las 23 páginas. El contraste de todo el texto sobre fotografía se midió en 9 páginas, en escritorio y en móvil.

**Límites de esta verificación:** es automatizada y no reemplaza una auditoría WCAG 2.2 completa. Falta probar con lectores de pantalla reales (NVDA, VoiceOver), navegación solo con teclado en todos los flujos y usuarios con discapacidad. Está listado en `09-pendientes-produccion.md`.

## 6. Seguridad verificada en pruebas

- Compras simultáneas sobre la última unidad: solo una se confirma (integración).
- Webhook con firma inválida: rechazado. Webhook repetido: aplicado una sola vez. Un pago aprobado no vuelve a rechazado (integración).
- Total adulterado por el cliente: rechazado (integración).
- Rol Tienda: sin acceso a configuración, usuarios, precios ni exportación de productos (E2E y flujo del panel; la exportación responde 403).
- Subida de un archivo que no es imagen con extensión `.jpg`: rechazado (flujo del panel).
- Enlaces `javascript:` en contenidos: rechazados (flujo del panel).
- Límite de intentos de ingreso al panel: se activó durante las pruebas, tal como está diseñado. Hubo que reiniciar el servidor de desarrollo para continuar.
- Servidor de producción sin `SESSION_SECRET`: no sirve ninguna ruta (verificado manualmente).
- `robots.txt` y la cabecera `X-Robots-Tag` bloquean la indexación (E2E y verificación manual).

## 7. Cómo reproducir

```bash
npm install
npx next typegen && npx tsc --noEmit
npm test
npm run build && npm run test:e2e
```

Los scripts de recorrido, accesibilidad y rendimiento se usaron durante el desarrollo y no forman parte del repositorio. Las pruebas que conviene mantener en CI son las de Vitest y Playwright.
