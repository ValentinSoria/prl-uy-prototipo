# Fase 1 — Investigación de marca y mercado

Fecha de relevamiento: 10 de diciembre de 2026.

## Alcance y limitaciones de acceso

| Fuente | Estado | Cómo se trató |
|---|---|---|
| ralphlauren.com | **No accesible.** Responde con redirección o bloqueo antibot (HTTP 307 en bucle) ante clientes automatizados. | No se extrajeron datos de navegación, fichas ni checkout. Lo que se dice sobre el sitio internacional proviene de resultados de búsqueda y se marca como tal. |
| ralphlauren.global/uy/en | **No accesible** (HTTP 403). | Sin datos verificados de moneda, envío o pagos para Uruguay desde ese sitio. |
| ralphlauren.es | **No accesible** (HTTP 403). | Ídem. |
| clubhouse.com.uy/polo | **Accesible** (HTTP 200). | Se extrajeron listado, precios y filtros. |
| clubhouse.com.uy/preguntas-frecuentes | **Accesible**. | Se extrajeron políticas. |
| clubhouse.com.uy/envios-y-devoluciones | **Accesible**. | Se extrajeron políticas. |
| puntacarretas.com.uy (ficha de la tienda, servicios, contacto) | **Accesible**. | Se extrajo ubicación, horarios del shopping y contacto del shopping. |
| Prensa uruguaya (El Observador, Búsqueda, Montevideo Portal) | Leída a través del buscador, no directamente. | Datos tomados con cautela y marcados. |

Para cerrar la investigación del sitio internacional (navegación, fichas, checkout real, tipografías del sitio) hace falta revisarlo manualmente desde un navegador o con material que facilite la marca. Esa revisión queda listada como pendiente en `docs/09-pendientes-produccion.md`.

## 1. Información confirmada para Polo Ralph Lauren Uruguay

- **Ubicación.** La ficha oficial de tiendas de Ralph Lauren, citada por el buscador, ubica la tienda en *Local B‑1, Boulevard Punta Carretas Shopping Mall, José Ellauri 350, Montevideo*. La ficha del shopping confirma el sector: "Donde lo encuentro: **Boulevard**".
- **Horario.** La ficha de Ralph Lauren indica lunes a sábado de 10:00 a 22:00, según el resumen del buscador. El shopping publica 10 a 22 h todos los días, cerrado el 1 de enero, el 1 de mayo y el 25 de diciembre. **Hay una discrepancia sobre los domingos** que debe confirmar la marca. La demo muestra el horario como configurable y marcado "a confirmar".
- **Teléfono.** El único número publicado es el del shopping: 2711 6940, interno 144 (contacto) o 126 (atención al cliente). **No se encontró un teléfono ni un correo propios de la tienda.**
- **Surtido.** Según la prensa, el local vende ropa y accesorios de las líneas masculina y femenina. **No hay evidencia de niños, calzado, fragancias ni hogar**, y por eso no se presentan como categorías disponibles.
- **Apertura y campaña.** La tienda forma parte de Boulevard, el sector semiabierto que el shopping inauguró el 14 de mayo. La presentación incluyó la colección **Summer 2026** (para hombre, inspirada en Harbor Island; para mujer, en Jamaica). La fecha exacta de apertura de la tienda no coincide entre fuentes.
- **Arquitectura del local.** La prensa describe la fachada como piedra caliza con marcos de bronce envejecido. La demo la usa como referencia de una ilustración, no de una foto.
- **Operador local.** **No se identificó** quién opera la tienda (franquicia, distribuidor o la propia marca). Es un dato crítico para la propuesta comercial.

## 2. Información confirmada para Ralph Lauren en otros mercados

Todo lo siguiente surge de resultados de búsqueda, sin lectura directa de los sitios. **No aplica automáticamente a Uruguay.**

- Envíos a Uruguay desde los sitios de la marca: **sin confirmar**. Las fuentes se contradicen. Un resultado de búsqueda incluía a Uruguay entre los destinos del sitio de EE. UU. Otros indican que ese sitio solo envía dentro de EE. UU. y que la tienda global cubre Europa, Medio Oriente y África.
- En otras tiendas regionales (`ralphlauren.global/bh`, `/qa`), los aranceles los fija la aduana del destino y en algunos casos se pueden prepagar en el checkout. Las ventanas de devolución varían entre 14 y 30 días según el sitio.
- En EE. UU., el envío gratuito está asociado a pedidos hechos con cuenta y las devoluciones son gratuitas dentro de los 30 días.
- En España, la atención al cliente se publica con correo y teléfono, y el envío gratuito está asociado a la opción "Standard Delivery".
- Tipografía: las fuentes consultadas no coinciden en qué fuente usa el logotipo (algunas citan ITC Fenice, otras una romana personalizada). No hay una fuente confiable sobre la tipografía del sitio web, así que **la demo no imita la tipografía de la marca**. Usa Libre Caslon, una serif de herencia estadounidense con licencia abierta, y lo justifica en el sistema de diseño.

## 3. Información disponible en Club House (multimarca uruguaya)

Leída directamente del sitio (plataforma Fenicio eCommerce).

**Surtido y precios de Polo Ralph Lauren**
- Tiene 28 artículos, todos de Hombre / Vestimenta (sweaters, remeras, camisas y pantalones).
- **Los precios se publican en USD.** Algunos ejemplos: "Sweater Polo Ralph Lauren - Crew neck Polo Black" a USD 139,00, varios sweaters a USD 195,00 y "Remera Polo Ralph Lauren Classic" a USD 139,00.
- Los filtros son categoría, color, género, composición, uso, estilo y precio. El orden puede ser por recomendados, recientes, categoría o precio de menor a mayor y de mayor a menor.

**Pagos**
- "Aceptamos Visa, Oca, Master Card, y redes de cobranza como Abitab y Red Pagos a través de Mercado Pagos."
- Usan un sitio seguro con certificado PCI DSS y no almacenan datos de tarjeta.
- Para facturar con RUT, el cliente marca la casilla "Factura con RUT" y completa razón social y número de RUT.

**Envíos y retiro**
- En Montevideo envían con **The Way** a $ 150. Al resto del país envían con **DAC** a $ 270. La página de preguntas frecuentes también menciona $ 150 para Ciudad de la Costa.
- El retiro en tienda ("Pick up store") no tiene costo. Club House lo ofrece en sus locales de Montevideo y Punta del Este.
- El plazo es de 3 a 5 días hábiles en Montevideo y para retiro, y de 5 a 7 días hábiles en el interior. En otra sección se indica "hasta 7 días hábiles".
- Para retirar en tienda, el cliente tiene 15 días desde el aviso. Solo puede retirar el titular de la tarjeta, presentando comprobante y cédula.
- Los estados de pedido son: Pedido recibido, Preparando pedido, Listo para enviar, Pedido en tránsito, Listo para retirar y Pedido entregado.

**Cambios y reclamos**
- El plazo de cambio es de 60 días desde la compra, en tienda o por web. Hay que presentar boleta o ticket de cambio, y la prenda debe estar sin uso, sin lavar y con etiquetas.
- Lo comprado en liquidación solo se cambia durante la liquidación. Si el envío del cambio no es por un defecto, lo paga el cliente.
- Los reclamos se aceptan dentro de las 48 horas de recibida la compra.

**Atención**
- Teléfono +598 2705 8376, de lunes a viernes de 9 a 18 h, más WhatsApp y correo.

## 4. Mercado, normativa y proveedores (para la propuesta)

### Normativa a considerar (verificación legal pendiente)
- **Ley 17.250 de Relaciones de Consumo, art. 16.** El texto original da al consumidor que compra a distancia 5 días hábiles para rescindir.
- **Rendición de Cuentas 2025 / botón de arrepentimiento.** Según fuentes del MEF y prensa de noviembre de 2026, el plazo pasa a **10 días corridos** y los sitios deberán mostrar un enlace visible, el **"botón de arrepentimiento"**, desde la página de inicio. Algunas fuentes dan como fecha de vigencia el **1 de enero de 2027**, pero las fuentes no coinciden sobre su estado legislativo. **La demo ya lo implementa y lo deja configurable.** Hay que confirmar el texto y la vigencia en IMPO.
- **Ley 18.331 de Protección de Datos Personales** y su reglamentación. Exige consentimiento informado, finalidad y derechos ARCO, y la inscripción de bases ante la URCDP.
- **Facturación electrónica (DGI, CFE).** Corresponde e‑Ticket para consumidor final y e‑Factura con RUT. Se integra con un proveedor de facturación habilitado.
- **Ley 19.210 de Inclusión Financiera.** Prevé beneficios de IVA para pagos con medios electrónicos. **El porcentaje vigente y su aplicación deben confirmarse con el asesor contable** antes de mostrar precios diferenciados.

### Pasarelas de pago (sin contacto comercial; las tarifas no se publican o varían según la fuente)
| Opción | Qué ofrece (según fuentes secundarias) | Estado en la propuesta |
|---|---|---|
| Mercado Pago (Checkout Pro / API) | Tarjetas, cuotas y redes de cobranza (Abitab/Redpagos). Club House la usa para redes de cobranza. | Adaptador preparado, **pendiente de credenciales**. |
| Plexo | Gateway con certificación PCI, varios adquirentes locales. Tarifas a cotizar. | Alternativa a evaluar. |
| Handy | Un contrato para cobrar con los medios locales. Tarifas no publicadas. | Alternativa a evaluar. |
| dLocal / dLocal Go | Pagos locales e internacionales, tarifa negociable. | Alternativa a evaluar. |
| OCA | Emisor local. Su aceptación online depende del adquirente o gateway elegido. | Se muestra como medio configurable. |

### Logística
- Hay referencia local confirmada: Club House usa The Way (Montevideo) y DAC (interior).
- Otros operadores a evaluar: UES, Correo Uruguayo y servicios de última milla. **No se asume ningún contrato.**

## 5. Síntesis: ADN de marca aplicado a la propuesta

Estas conclusiones combinan conocimiento general de la marca con las restricciones de esta investigación. Las que dependen de material oficial quedan marcadas.

- **Herencia estadounidense y vida ecuestre.** El polo como deporte, el club y la costa. Se traduce en fotografía de polo, picadero y náutica, y en una paleta de azul marino, marfil, verde inglés y cuero.
- **Lo clásico por sobre lo tendencia.** Composición sobria, mucho aire, serif clásica en titulares y sans neutra para lo comercial. Ningún efecto que envejezca rápido.
- **El producto icónico como eje.** El polo de piqué, la camisa Oxford, el sweater de punto trenzado, la gorra y el chino ordenan la sección "Polo Classics" y la arquitectura del catálogo.
- **Comunicación breve y segura.** Titulares cortos, sin adjetivos vacíos. Algunos nombres en inglés se conservan cuando son propios de la marca (*Polo Classics*, *Summer 2026*, *Custom Slim Fit*).
- **Adaptación local (≈15 %).** Se concentra en la comodidad de compra: pesos uruguayos, cuotas, retiro en Punta Carretas, envíos por zona, botón de arrepentimiento, facturación con RUT y temporadas del hemisferio sur. Punta del Este y la costa aparecen como referencia, no como turismo.

## 6. Supuestos detectados

1. Se asume que la tienda operaría su propio e‑commerce con inventario compartido con el local. **Confirmar el modelo operativo** (franquicia o distribuidor) y si existe un depósito.
2. La moneda queda en UYU, como pide el brief. **Club House publica en USD**: hay que definir con la marca qué moneda se usa.
3. Todos los precios de la demo son **de demostración**. Los ejemplos de Club House (USD 139–195) solo sirven de orden de magnitud.
4. Las políticas (plazos, costos, cambios y retiro gratuito) son **propuestas configurables** y no se publican como reales.

## Fuentes consultadas

- [Club House — Polo Ralph Lauren](https://www.clubhouse.com.uy/polo) · [Preguntas frecuentes](https://www.clubhouse.com.uy/preguntas-frecuentes) · [Envíos y devoluciones](https://www.clubhouse.com.uy/envios-y-devoluciones)
- [Punta Carretas Shopping — Polo Ralph Lauren](https://www.puntacarretas.com.uy/tiendas/indumentaria-unisex/polo-ralph-lauren/) · [Servicios y horarios](https://www.puntacarretas.com.uy/servicios/)
- [Ralph Lauren — ficha de la tienda de Montevideo](https://www.ralphlauren.global/locations/UY/Montevideo/591104359353042) (vía buscador)
- [El Observador — apertura y colección de verano](https://www.elobservador.com.uy/brand-studio/polo-ralph-lauren-abrio-una-nueva-tienda-punta-carretas-shopping-su-coleccion-verano-n6060700)
- [Búsqueda — noche de apertura](https://www.busqueda.com.uy/sociales/polo-ralph-lauren-abrio-un-nuevo-local-punta-carretas-shopping-una-noche-moda-y-arte-n5418505)
- [Montevideo Portal — inauguración de Boulevard](https://www.montevideo.com.uy/Negocios-y-Tendencias/Punta-Carretas-Shopping-inauguro-Boulevard-su-nueva-apuesta-abierta-a-la-ciudad-uc962071)
- [IMPO — Ley 17.250](https://www.impo.com.uy/bases/leyes/17250-2000) · [IMPO — Rendición de Cuentas, art. 108](https://impo.com.uy/bases/leyes/20531-2026/108) · [MEF — botón de arrepentimiento](https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias/udeco-informo-sobre-cambios-compras-web-nuevo-boton-arrepentimiento-10-dias)
- [Firox — pasarelas de pago en Uruguay](https://firox.uy/blog/pasarelas-de-pago-online-en-uruguay) · [Nebula — guía de pasarelas](https://nebula.uy/blog/guia-pasarelas-de-pago-uruguay/)
- Fotografía de demostración: Pexels (licencia Pexels, uso comercial permitido). El detalle por imagen está en `docs/07-recursos-visuales.md`.
