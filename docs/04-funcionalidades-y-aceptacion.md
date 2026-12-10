# Funcionalidades y niveles de aceptación

## Cómo leer este documento

Cada funcionalidad tiene uno de los tres niveles que define el brief:

- **A — Implementado:** funciona de punta a punta con la lógica real y está cubierto por pruebas o por verificación automatizada.
- **B — Sandbox / demostración:** funciona de punta a punta, pero contra un simulador claramente identificado o con datos de demostración. No mueve dinero ni contrata servicios.
- **C — Pendiente de integración:** existe la interfaz o el adaptador, pero falta un proveedor, una credencial o una decisión de negocio. No se presenta como funcionando.

Ninguna funcionalidad de nivel B o C aparenta ser real en la interfaz: la barra superior "Prototipo comercial privado", la pasarela sandbox y los textos de configuración lo indican.

## Tienda

| Funcionalidad | Nivel | Detalle |
|---|---|---|
| Inicio editorial configurable (anuncios, hero, departamentos, íconos, editorial, looks, destacados, tienda) | A | Cada bloque se edita en **Admin → Contenido**. |
| Catálogo por departamento y categoría (`/hombre/remeras`, `/mujer`, `/accesorios`…) | A | Datos de productos **de demostración**. |
| Filtros (categoría, talle, color, precio, colección, corte, material, disponibilidad) y orden | A | El estado vive en la URL: se puede compartir y funciona con atrás/adelante. |
| Búsqueda con sugerencias, tolerante a acentos y con "sin resultados" útil | A | `/buscar`, `/api/search/suggest`. |
| Colecciones (Summer 2026, Polo Classics, Lino…) | A | |
| Ficha de producto: colores, talles, stock por talle, guía de talles, zoom, galería, "completá el look", relacionados | A | |
| Aviso de reposición ("Avisame cuando vuelva") | A | Se dispara al reponer stock, ya sea desde inventario o por importación CSV. El correo queda en la bandeja de salida (ver C: correo). |
| Barra fija de compra en móvil | A | Verificada en E2E móvil. |
| Favoritos (sin cuenta en el dispositivo; con cuenta, sincronizados) | A | |
| Bolsa como cajón y como página, con cantidades, cambio de talle, promociones y estimación de envío | A | El precio siempre se recalcula en el servidor. |
| Códigos promocionales (porcentaje, monto, envío sin costo, mínimo de compra, vigencia) | A | Las promociones de ejemplo están marcadas "(demo)". |
| Promociones bancarias por día o tarjeta | C | La estructura es editable en el panel, pero los beneficios reales dependen de acuerdos con bancos. Están deshabilitadas por defecto. |
| Cuenta de cliente: registro, ingreso, recuperación de contraseña, datos, direcciones, pedidos | A | La recuperación genera el correo en la bandeja de salida. |
| Seguimiento de pedido sin cuenta (número + correo) | A | `/pedidos/seguimiento`. |
| Botón de arrepentimiento y solicitudes de cambio o devolución | A | `/arrepentimiento` y `/solicitudes`. Plazo configurable (10 días por defecto). **El texto legal es borrador** (ver `05-seguridad.md`). |
| Páginas informativas (envíos, cambios, FAQ, términos, privacidad, tienda, historia, contacto) | A (estructura) / Borrador (textos) | Se editan desde **Admin → Páginas**. Los textos legales y comerciales son **borradores sujetos a aprobación**. |
| Formulario de contacto y newsletter con consentimiento explícito | A | Con límite de frecuencia por IP. |
| Banner de cookies con consentimiento granular | A | |
| Analítica (GTM, GA4, Meta Pixel) con Consent Mode v2 | C | El código está listo, pero no hay identificadores configurados. Sin ID y sin consentimiento no se carga nada. |

## Checkout y pagos

| Funcionalidad | Nivel | Detalle |
|---|---|---|
| Checkout en pasos (contacto → entrega → facturación → pago → revisión → confirmación) | A | Validación por paso en cliente y de nuevo completa en servidor. |
| Validaciones uruguayas: cédula con dígito verificador, RUT de 12 dígitos con verificador, teléfonos, departamentos | A | Con pruebas unitarias. |
| Factura con RUT (razón social, domicilio fiscal) | A (captura) / C (emisión) | Los datos se guardan en el pedido; la emisión del CFE está pendiente (ver integraciones). |
| Envío por zonas y métodos editables (estándar, en el día, express), envío gratis desde un monto | A | Costos y plazos **de ejemplo**, a definir con el operador logístico. |
| Retiro en tienda: elección de local, retira el titular o un tercero, código de retiro, plazo de guarda | A | Flujo completo probado: preparar → listo → código → entregado. |
| Cuotas por medio de pago (máximo y sin recargo) | A (lógica) / C (condiciones reales) | Las cuotas reales dependen del gateway y del adquirente. |
| Reserva de stock durante el pago y vencimiento automático | A | 60 min (tarjeta) y 72 h (efectivo), configurables. |
| Idempotencia del pedido, recálculo de total y aviso de "el total cambió" | A | Probado en integración. |
| Pasarela de pagos **sandbox** (aprobar, rechazar, pendiente, efectivo con código) | B | Página propia `/pago/sandbox/…`, identificada como simulación. Los webhooks son firmados (HMAC). |
| Recuperación ante pago rechazado (reintentar con otro medio sin perder la reserva) | A (lógica) / B (pasarela) | |
| Pagos reales con Mercado Pago (Checkout Pro) | C | Adaptador escrito según la documentación pública, **sin probar contra la API real** por falta de credenciales. Deshabilitado. |
| Otras pasarelas (Plexo, Handy, dLocal) | C | La interfaz `PaymentProvider` permite agregarlas. Requieren contrato. |
| Nunca se almacenan datos de tarjeta | A | El formulario de tarjeta no existe en el sitio: el pago ocurre en la página del proveedor. |

## Panel de administración

| Funcionalidad | Nivel | Detalle |
|---|---|---|
| Ingreso seguro, roles (Administración, Gerencia, Tienda) y permisos por pantalla y acción | A | Verificado con el rol Tienda: ve solo lo que corresponde. |
| Tablero con métricas calculadas por período (ventas diarias, pedidos pagados, ticket promedio, participación del retiro en tienda, pendientes por estado, alertas de stock, más vendidos, medios de pago) | A (cálculo) / B (datos) | Calculadas en SQL sobre los pedidos de la base. Los pedidos sembrados son **de demostración** y se identifican como tales. |
| Pedidos: filtros, detalle, historial, cambio de estado validado, cancelación con liberación de stock, reembolso | A (flujo) / C (reembolso real en el gateway) | |
| Retiros: cola de la tienda, marcar listo, verificación por código, entrega | A | |
| Devoluciones y arrepentimientos: aprobar, recibir, reingresar stock, rechazar | A | |
| Productos: alta, edición, precios, precio tachado validado, colores, variantes, fotos (subida con validación de tipo real) | A | Las fotos se guardan en disco local (ver C: almacenamiento). |
| Inventario por ubicación, ajustes con motivo, historial de movimientos, stock bajo | A | |
| Importación CSV (stock por ubicación, precios) y exportación CSV (productos, inventario, pedidos) | A | La importación primero valida; aplica solo si se confirma. Los CSV llevan BOM para abrirse bien en Excel. |
| Contenidos de la home y páginas informativas con vista previa | A | |
| Configuración de pagos, cuotas, promociones bancarias, envíos, retiro, políticas y contacto | A | Con reglas de negocio validadas. El modo "live" de pagos está bloqueado en el prototipo. |
| Promociones (códigos) | A | |
| Locales (horarios, retiro, envío desde) | A | Impide desactivar un local con retiros en curso. |
| Usuarios del panel (alta con contraseña temporal, cambio de rol, desactivación) | A | |
| Bandeja de salida de correos (todas las notificaciones transaccionales) | B | Es la forma demostrable de ver los correos sin enviarlos. |
| Registro de auditoría | A | |
| Consultas del formulario de contacto | A | |

## Plataforma

| Funcionalidad | Nivel | Detalle |
|---|---|---|
| SEO: metadatos, canonical, Open Graph, datos estructurados (Product, BreadcrumbList, ClothingStore), sitemap | A | |
| Bloqueo de indexación durante la etapa privada (`noindex` + `robots.txt`) | A | Se libera con `SITE_INDEXABLE=true`. |
| Responsive desde 320 px y accesibilidad AA (objetivo) | A | Ver resultados medidos en `08-resultados-pruebas.md`. |
| Correo transaccional real | C | Hoy va a la bandeja de salida. |
| Facturación electrónica (CFE) | C | |
| Integración con operador logístico (etiquetas, tracking) | C | Hoy el número de seguimiento se carga a mano en el pedido. |
| Fotos subidas guardadas en la base (funcionan en servidor propio y en Vercel) | A | Para catálogos grandes, almacenamiento de objetos con CDN (pendiente, prioridad baja). |
| Contraseña de acceso a toda la demo (`DEMO_ACCESS_PASSWORD`) | A | Para publicar el prototipo en una URL sin que quede abierto. |
