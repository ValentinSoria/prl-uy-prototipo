# Integraciones

Estado de cada integración con su nivel: **A** implementado, **B** sandbox o demostración, **C** pendiente. Ninguna integración de nivel C está simulada como si funcionara. Donde no hay proveedor, el sistema lo dice en el panel (**Admin → Configuración → Pagos** muestra el estado de cada adaptador) y en `/prototipo`.

## 1. Pagos

### Arquitectura

Cada pasarela implementa la interfaz `PaymentProvider` (`src/lib/server/integrations/payments/types.ts`):

```ts
interface PaymentProvider {
  id: string; label: string;
  readiness: "sandbox" | "pending-credentials";
  isConfigured(): boolean;
  createCheckout(req): Promise<{ redirectUrl: string; providerRef?: string }>;  // inicia el pago en el proveedor
  parseWebhook(req, rawBody): Promise<PaymentUpdate | null>;                    // verifica la firma y traduce el estado
}
```

El flujo es el mismo para cualquier proveedor:

1. El checkout crea el pedido (reserva el stock) y un registro en `payments`.
2. Se llama a `createCheckout`, y el cliente es redirigido a la página del proveedor. **El sitio nunca ve los datos de la tarjeta.**
3. El proveedor notifica a `POST /api/webhooks/payments/{proveedor}`. Allí se verifica la firma, se registra el evento en `payment_events` (único por proveedor e id) y se aplica `applyPaymentUpdate`, que es idempotente.
4. Según el resultado: **aprobado** confirma el stock y avanza el pedido; **rechazado** deja el pedido reintentable con otro medio sin perder la reserva; **pendiente** (efectivo) mantiene la reserva hasta el plazo de pago; **cancelado o vencido** libera el stock; **reembolsado** pasa a `refunded`.

Cada medio de pago (Visa, OCA, Abitab, etc.) se configura en el panel con su proveedor, sus cuotas máximas y sin recargo, y su visibilidad. El **modo "live" está bloqueado** en el prototipo: el servidor fuerza `sandbox` al guardar.

### Pasarela sandbox — nivel B

- La página `/pago/sandbox/{id}` está identificada como simulación. Permite **aprobar**, **rechazar** (con motivo), dejar **pendiente** y, para Abitab y Redpagos, generar un **código de pago en efectivo**.
- El enlace a la pasarela lleva un token firmado, así que no se puede operar sobre el pago de otra persona.
- La simulación genera un webhook **firmado con HMAC‑SHA256** (`PAYMENTS_SANDBOX_WEBHOOK_SECRET`) que recorre exactamente el mismo camino que un webhook real.
- Se habilita solo con `DEMO_MODE` distinto de `false`.

### Mercado Pago (Checkout Pro) — nivel C

- El adaptador está escrito según la documentación pública: crea la preferencia con `X-Idempotency-Key`, `external_reference`, cuotas y URLs de retorno; valida la firma `x-signature` del webhook; y consulta el pago para mapear su estado.
- **No fue probado contra la API real** porque no hay credenciales. Se activa solo si existen `MERCADOPAGO_ACCESS_TOKEN` y `MERCADOPAGO_WEBHOOK_SECRET`.
- Antes de usarlo hay que:
  1. obtener credenciales de prueba de la cuenta del operador;
  2. probar en sandbox de Mercado Pago aprobación, rechazo, pendiente (Abitab/Redpagos) y reembolso;
  3. confirmar cuotas, comisiones y plazos de acreditación;
  4. configurar la URL del webhook en el panel de Mercado Pago.

### Otras pasarelas — nivel C

Plexo, Handy y dLocal son alternativas por evaluar comercialmente (ver `01-investigacion.md`). Para sumar una, alcanza con implementar la interfaz y registrarla en `PROVIDERS`. Los criterios de elección son: aceptación de OCA y tarjetas locales, cuotas sin recargo financiadas por el comercio, redes de cobranza, modelo de redirección (para mantener el alcance PCI mínimo), comisión y plazo de acreditación.

### Reembolsos

Hoy el panel marca el pedido como reembolsado y registra el movimiento. **No ejecuta la devolución en la pasarela.** Con un proveedor real, hay que agregar `refund()` a la interfaz.

## 2. Facturación electrónica (CFE) — nivel C

- El checkout ya captura lo necesario: consumidor final (cédula opcional) o **factura con RUT** (RUT validado con dígito verificador, razón social y domicilio fiscal).
- Falta contratar un **proveedor de facturación electrónica habilitado por DGI** y emitir el comprobante al aprobarse el pago: **e‑Ticket** para consumidor final y **e‑Factura** con RUT. Las notas de crédito corresponden a devoluciones y arrepentimientos.
- El punto de enganche natural es `applyPaymentUpdate` (pago aprobado) y `updateReturnRequest` (devolución completada), con una cola de reintentos si el proveedor no responde.

## 3. Logística — nivel C

- Las zonas (Montevideo, área metropolitana, interior), los métodos (estándar, en el día, express), los costos, los plazos y el umbral de envío gratis se editan en **Admin → Configuración → Envíos**. **Los valores cargados son de ejemplo.**
- El operador de cada zona figura como "A definir". Como referencia local, Club House usa The Way (Montevideo) y DAC (interior). No se asume ningún contrato.
- Hoy el número de seguimiento y el operador se cargan a mano al marcar el pedido como enviado, y el cliente los ve en su pedido y en el correo.
- Una integración real agregaría la cotización en línea, la generación de etiquetas y el *tracking* automático por webhook o consulta.

## 4. Retiro en tienda y omnicanalidad — nivel A

- El stock se maneja por ubicación (tienda Punta Carretas y depósito), con reserva al comprar.
- Si la prenda está en el depósito, el pedido queda marcado "requiere traslado" y se informa el plazo correspondiente.
- El **código de retiro** se genera al marcar el pedido como listo y se valida en la tienda. Puede retirar el titular o un tercero autorizado (configurable), y el plazo de guarda es configurable (15 días por defecto).
- **Pendiente:** si la tienda usa un sistema de punto de venta (POS), sincronizar su stock con `inventory`. Mientras tanto, la importación CSV de stock por ubicación sirve como puente.

## 5. Correo transaccional — nivel B (bandeja de salida) / C (envío real)

Plantillas implementadas: confirmación de pedido, pago pendiente (con código de efectivo), pago rechazado, listo para retirar (con código), enviado, entregado, retirado, cancelado, reembolsado, solicitud de cambio, arrepentimiento recibido, recuperación de contraseña, aviso de reposición, consulta recibida, bienvenida al newsletter, cuenta creada y alta de usuario del panel.

- Hoy todos los correos se guardan en `email_outbox` y se ven en **Admin → Correos**, que es la forma demostrable de revisarlos.
- Para enviarlos de verdad, hay que implementar el envío en `src/lib/server/services/notifications.ts` con un proveedor (Resend, Postmark o Amazon SES) y configurar SPF, DKIM y DMARC en el dominio. La bandeja de salida puede seguir como registro y cola de reintentos.

## 6. Almacenamiento de fotos — nivel A

- Las fotos subidas desde **Admin → Productos** se validan por contenido (JPEG, PNG o WebP), con un máximo de 5 MB. Se guardan en la base, en la tabla `media_uploads` (migración `0004`), y se sirven en `/media/uploads/…` con caché de larga duración.
- Guardarlas en la base hace que funcionen igual en un servidor propio y en hosting *serverless* (Vercel), donde el disco no persiste ni se comparte entre instancias.
- Para un catálogo real con muchas fotos conviene pasar a almacenamiento de objetos con CDN (Supabase Storage o S3). El cambio se concentra en `src/lib/server/uploads.ts`.
- Las fotografías editoriales del proyecto están en `public/media/editorial` y se listan en `src/data/editorial-media.ts`. Una prueba unitaria verifica que la lista coincida con la carpeta.

## 7. Analítica y publicidad — nivel C (código listo, sin identificadores)

- `src/components/store/ThirdPartyTags.tsx` carga **Google Tag Manager** (o GA4 directo) y **Meta Pixel** solo si hay un identificador configurado **y** el usuario dio su consentimiento para esa categoría.
- Usa **Google Consent Mode v2**: por defecto todo está denegado y se actualiza al aceptar. El banner de cookies distingue entre necesarias, analítica y marketing.
- Eventos de comercio con nomenclatura GA4, emitidos en `dataLayer`:
  - catálogo: `view_item_list`, `select_item`, `view_item`, `select_variant`, `size_guide_open`, `search`;
  - bolsa: `add_to_cart`, `remove_from_cart`, `view_cart`;
  - checkout: `begin_checkout`, `add_shipping_info` / `select_pickup`, `add_payment_info`, `purchase`;
  - otros: `add_to_wishlist`, `restock_request`, `newsletter_signup`.
- Sin identificadores no se carga ningún *script* de terceros. Para activarlo, hay que definir `NEXT_PUBLIC_GTM_ID` (o `NEXT_PUBLIC_GA4_ID`) y `NEXT_PUBLIC_META_PIXEL_ID`, y actualizar la política de cookies.

## 8. Cron — nivel A

`GET /api/cron/expire`, protegido con `Authorization: Bearer $CRON_SECRET`, vence las reservas de pedidos impagos y libera el stock. Además, el sistema hace este vencimiento de forma perezosa en cada operación de checkout, así que el cron es una garantía adicional, no un requisito para la consistencia.
