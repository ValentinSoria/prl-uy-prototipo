# Arquitectura técnica

## 1. Decisión de plataforma: a medida, Shopify o headless

El brief pide comparar las tres alternativas. La comparación se hace sobre lo que necesita **esta** tienda: un único local con depósito posible, venta en UYU, medios de pago uruguayos, facturación electrónica DGI, retiro en tienda con stock compartido y un equipo chico que opera el día a día.

| Criterio | A medida (este prototipo) | Shopify (tema + apps) | Headless (Shopify/commercetools + front propio) |
|---|---|---|---|
| Medios de pago uruguayos (OCA, Abitab, Redpagos, cuotas) | Integración directa con el gateway elegido (Mercado Pago, Plexo, Handy, dLocal). | Depende de que el gateway tenga app para Shopify en Uruguay. **No verificado**: hay que confirmarlo con cada proveedor. | Igual que Shopify si el backend es Shopify; con otro backend, igual que a medida. |
| Facturación electrónica (CFE) | Integración directa con el proveedor habilitado. | Requiere una app local o un desarrollo a medida igualmente. | Igual que a medida. |
| Stock compartido tienda + web, retiro con código | Implementado (reservas, transferencias, códigos). | Nativo en Shopify POS + *Locations*, con costo de POS por local. | Lo resuelve el backend elegido. |
| Identidad visual y experiencia editorial | Control total. | Alto con un tema a medida, limitado por la plataforma en checkout. | Control total en el front. |
| Costo inicial | Medio‑alto (desarrollo). Este prototipo ya cubre buena parte. | Bajo‑medio. | Alto. |
| Costo recurrente | Hosting y base (bajo) + mantenimiento. | Suscripción + comisiones + apps (USD, variable según plan). | Suscripción del backend + hosting + mantenimiento. |
| Dependencia y velocidad de cambio | Del equipo de desarrollo. | De la plataforma y sus apps. | De ambos. |
| Riesgo de seguridad y operación | A cargo del proyecto (PCI se delega en el gateway). | Mayormente a cargo de Shopify. | Compartido. |

**Recomendación para el piloto: a medida, sobre este prototipo**, por tres razones. La primera: la parte más específica (medios de pago locales, cuotas, CFE, retiro con stock compartido) se resuelve igual o mejor con integración directa. La segunda: ya está construida y probada. La tercera: el costo recurrente es bajo para el volumen esperable de una sola tienda.

**Cuándo convendría Shopify:** si el operador ya usa Shopify en otros mercados, si prioriza no tener equipo técnico o si confirma que su gateway y su proveedor de CFE tienen apps estables para Uruguay. La arquitectura en capas de este proyecto (reglas puras, servicios y adaptadores) permite migrar el front a un modelo headless sin reescribir la experiencia.

> Los costos de Shopify y de las pasarelas **no se publican como datos**: dependen del plan y de la negociación. Hay que cotizarlos.

## 2. Stack

| Capa | Tecnología | Por qué |
|---|---|---|
| Framework | **Next.js 16 (App Router)**, React 19, TypeScript 5.9 | Renderizado en servidor para SEO y velocidad; *server actions* para el panel; un solo proyecto para tienda, API y administración. |
| Estilos | **Tailwind CSS 4**, con tokens propios en `globals.css` | Sin librería de componentes: la identidad no depende de un kit genérico. |
| Validación | **Zod 4** | Los mismos esquemas validan en cliente y servidor. |
| Base de datos | **PostgreSQL**: `pg` contra Postgres o Supabase en producción; **PGlite** (Postgres en WASM) en la demo local | El mismo SQL corre en ambos. La demo no requiere instalar nada. |
| Pruebas | Vitest (unitarias e integración contra Postgres en memoria) y Playwright (E2E, escritorio y móvil) | |

**Dependencias de producción: 7** (`next`, `react`, `react-dom`, `zod`, `pg`, `@electric-sql/pglite` y `server-only`). No hay librerías de UI, de estado, de formularios ni de íconos. Todo lo demás (carrito, cuotas, validación de cédula y RUT, CSV, gráficos) está implementado en el proyecto.

## 3. Capas

```
Navegador ─┬─ Páginas de tienda (RSC)        ── repositories/catalog, settings
           ├─ Bolsa (estado cliente)         ── /api/cart/quote  (precio SIEMPRE recalculado en servidor)
           ├─ Checkout (cliente)             ── /api/checkout/order ── services/orders ── services/inventory
           │                                                          └─ integrations/payments (adaptador)
           ├─ Pasarela sandbox               ── /api/payments/sandbox/simulate ── webhook firmado
           └─ Panel /admin (RSC + server actions, permisos por rol)

Proveedor de pagos ── /api/webhooks/payments/[provider] ── applyPaymentUpdate (idempotente)
Cron externo        ── /api/cron/expire (CRON_SECRET)    ── expireReservations
```

- **`src/lib/commerce/`** reúne reglas puras, sin acceso a datos, compartidas entre cliente y servidor: precios, descuentos, cuotas, envío y validaciones uruguayas (cédula con dígito verificador, RUT, teléfono y código postal). Tienen pruebas unitarias.
- **`src/lib/server/services/`** contiene la lógica transaccional: pedidos, inventario, autenticación, carrito y notificaciones.
- **`src/lib/server/integrations/`** contiene los adaptadores externos. Hoy hay pagos (sandbox y Mercado Pago); cada uno implementa la misma interfaz `PaymentProvider`.
- **`src/proxy.ts`** (el antiguo *middleware*) solo intercepta `/admin`: exige sesión antes de renderizar. Además, cada página y cada acción verifican el permiso concreto.

## 4. Modelo de datos

Esquema en `db/migrations/0001_init.sql` (27 tablas) más `0003_favorites.sql`. Las principales:

| Dominio | Tablas |
|---|---|
| Catálogo | `categories`, `collections`, `products`, `product_colors`, `variants` |
| Stock | `locations` (tienda, depósito), `inventory` (por variante y ubicación: `on_hand`, `reserved`), `inventory_movements` (historial) |
| Clientes | `customers`, `customer_addresses`, `customer_favorites`, `password_resets` |
| Pedidos | `orders`, `order_items`, `order_events` (historial visible), `payments`, `payment_events` (webhooks recibidos), `return_requests` |
| Comercial | `promotions`, `settings` (JSON versionado por sección), `content_blocks`, `pages` |
| Operación | `admin_users`, `audit_log`, `email_outbox`, `restock_requests`, `newsletter_subscribers`, `contact_messages` |

### Prevención de sobreventa

Funciona en tres niveles:

1. **Restricción en la base:** `check (reserved <= on_hand)` y `check (on_hand >= 0)` en `inventory`. Ninguna combinación de código puede dejar stock negativo ni reservar de más.
2. **Reserva atómica:** `update inventory set reserved = reserved + $n where … and on_hand - reserved >= $n`. Si no actualiza ninguna fila, el producto se agotó entre la bolsa y el pago, y el pedido no se crea.
3. **Asignación por ubicación:** `allocate()` elige de dónde sale cada unidad. Para envío, prioriza el depósito; para retiro, la tienda elegida. Si hay que traer la prenda desde el depósito, el pedido queda marcado "requiere transferencia" y el plazo de retiro se informa según la configuración.

La prueba de integración `orders.integration.test.ts` lanza compras **simultáneas** sobre la última unidad y verifica que solo una se confirma.

### Ciclo de vida de un pedido

```
pending_payment ──(pago aprobado)──► paid ──► preparing ──┬─► shipped ──► delivered
      │                                                    └─► ready_for_pickup ──(código correcto)──► picked_up
      ├──(rechazado: puede reintentar con otro medio, la reserva se mantiene)
      ├──(vence la reserva o se cancela)──► cancelled  (libera stock)
      └── paid / … ──(reembolso)──► refunded
```

- Estados de pago: `pending`, `approved`, `rejected`, `cancelled` y `refunded`.
- La reserva dura `reservationMinutes` (60 por defecto). Para efectivo (Abitab o Redpagos) dura `cashPaymentHoldHours` (72 por defecto).
- Cada transición queda en `order_events`, que se muestra al cliente, y en `audit_log`, que es interno. Las transiciones inválidas se rechazan en el servidor.

### Idempotencia

- **Checkout:** el cliente envía una `idempotencyKey` (UUID por intento). Un segundo envío con la misma clave devuelve el mismo pedido: un doble clic o un reintento de red no generan pedidos duplicados.
- **Precio:** el servidor recalcula todo. Si el total cambió desde que el cliente lo vio (por precio, promoción o envío), responde `total_changed` y el checkout muestra el nuevo total antes de confirmar.
- **Webhooks:** `payment_events` tiene una restricción única `(provider, event_id)`. Un evento repetido se ignora, y un pago ya aprobado no puede volver a `rejected`.

### Configuración editable

`settings` guarda cada sección (pagos, promociones bancarias, envíos, retiro, omnicanalidad, políticas, checkout y contacto) como JSON. El panel genera el formulario a partir de la estructura del valor por defecto (`src/lib/server/structured.ts`), valida tipos y reglas de negocio, y usa **control de concurrencia optimista**: si dos personas editan a la vez, la segunda recibe un aviso en lugar de pisar los cambios.

## 5. Rendimiento

- Las páginas de catálogo y producto se renderizan en el servidor. El JavaScript del cliente se limita a la bolsa, los filtros, el selector de variantes y el checkout.
- `next/image` con AVIF y WebP, `sizes` ajustados y prioridad solo en la imagen principal.
- Las fuentes son locales, con `preload` solo en la display principal.
- La analítica no se carga sin consentimiento.
- Las mediciones están en `docs/08-resultados-pruebas.md`.
