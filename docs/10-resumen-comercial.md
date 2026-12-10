# Resumen comercial

**Propuesta:** tienda digital para Polo Ralph Lauren Uruguay — Boulevard Punta Carretas Shopping
**Estado:** prototipo comercial privado y funcional, con pagos en modo de prueba
**Fecha:** diciembre de 2026

> Documento de propuesta. No contiene ventas, métricas comerciales ni condiciones confirmadas. Precios, stocks, pedidos y políticas del prototipo son **de demostración** y se pueden configurar.

## La oportunidad

La tienda de Boulevard Punta Carretas acerca a Montevideo la experiencia completa de la marca. La investigación encontró venta online local de Polo Ralph Lauren solo a través de un multimarca (Club House), con un surtido acotado: 28 artículos, todos de hombre, con precios en USD. No se pudo confirmar que los sitios internacionales de la marca envíen a Uruguay (las fuentes se contradicen); aunque lo hicieran, no serían un canal local. No se encontró un canal digital propio que extienda la experiencia de la tienda, muestre el surtido de hombre, mujer y accesorios y aproveche el stock del local.

## Qué se presenta

Una tienda online completa, que funciona y puede recorrerse de punta a punta:

- **Experiencia de marca:** estética editorial sobria (azul marino, marfil, serif clásica), con el producto icónico como eje: Polo Classics, piqué, Oxford, punto trenzado. Alrededor del 85 % es lenguaje internacional de la marca y el 15 % es adaptación local.
- **Comprar como se compra en Uruguay:**
  - pesos uruguayos y cuotas por tarjeta (Visa, Mastercard, OCA);
  - Mercado Pago, Abitab y Redpagos;
  - factura con RUT;
  - envíos por departamento y **retiro en la tienda de Punta Carretas con código**;
  - botón de arrepentimiento;
  - temporadas del hemisferio sur.
- **Una sola fuente de stock** para la tienda y la web: reservas al comprar, sin sobreventa, aviso de reposición y traslado desde el depósito cuando haga falta.
- **Panel de gestión para el equipo:**
  - pedidos, retiros en tienda, devoluciones, inventario por local, productos y precios;
  - contenidos de la home, promociones, envíos, medios de pago y cuotas;
  - usuarios con roles (administración, gerencia, tienda), importación y exportación en Excel/CSV;
  - tablero de indicadores.
  - Todo se cambia sin programar.
- **Base técnica lista para crecer:** rendimiento medido en laboratorio dentro de los umbrales "bueno" de Google, accesibilidad verificada, SEO técnico preparado (bloqueado mientras sea privado) y medición con consentimiento.

## Qué está listo y qué falta

| | Estado |
|---|---|
| **A · Funciona hoy** | Catálogo, búsqueda y filtros; ficha con talles y stock; bolsa; checkout completo con validaciones uruguayas; retiro en tienda con código; cuentas de clientes; arrepentimiento y cambios; panel completo con roles; stock por local sin sobreventa; importación y exportación; SEO y accesibilidad. |
| **B · Funciona en modo de prueba** | Pagos (pasarela simulada, claramente identificada: aprobación, rechazo, reintento, efectivo con código); correos (se ven en el panel, no se envían); productos, pedidos y métricas de demostración. |
| **C · Requiere decisión o contrato** | Autorización de la marca y uso de su material; pasarela real (adaptador de Mercado Pago preparado); facturación electrónica DGI; operador logístico; envío de correos; textos legales definitivos; catálogo y fotos reales. |

El detalle está en `04-funcionalidades-y-aceptacion.md` y la lista completa de pendientes en `09-pendientes-produccion.md`.

## Por qué una solución a medida

Para una sola tienda con medios de pago, cuotas, facturación y retiro propios de Uruguay, la integración directa resuelve lo específico del mercado sin depender de apps de terceros. Además, el costo recurrente queda bajo: hosting y base de datos. La arquitectura permite pasar a un modelo *headless* o integrarse con los sistemas del operador si en el futuro conviene. La comparación con Shopify y headless está en `03-arquitectura.md`.

## Próximos pasos propuestos

1. **Presentación y recorrido en vivo** del prototipo con el equipo comercial: compra con retiro en tienda, pago rechazado y reintento, y gestión del pedido desde el panel.
2. **Definiciones del negocio:** operador y razón social, autorización de marca, moneda, políticas de envío y cambios, cuotas y promociones bancarias.
3. **Elección de proveedores:** pasarela de pagos, facturación electrónica, logística y correo.
4. **Etapa de puesta en producción:** integraciones reales, catálogo y fotos oficiales, revisión legal, pruebas con compras reales y lanzamiento controlado.

Los plazos y costos de cada etapa se cotizarán una vez definidos los proveedores. **No se publican cifras sin confirmar.**
