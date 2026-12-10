/**
 * Contenido inicial de páginas informativas.
 * BORRADORES sujetos a revisión comercial y legal. Los valores (costos, plazos,
 * ventanas de cambio) NO se escriben aquí: se leen de la configuración
 * (admin > Configuración) y se insertan en las páginas de forma dinámica, para
 * que exista una sola fuente de verdad.
 */
export const PAGES: { slug: string; title: string; summary: string; legal: boolean; body: string }[] = [
  {
    slug: "envios-y-retiros",
    title: "Envíos y retiros",
    summary: "Cómo recibir o retirar tu compra.",
    legal: false,
    body: `## Envío a domicilio
Enviamos a todo Uruguay. El costo y el plazo dependen de la zona y se muestran antes de pagar, sin cargos adicionales al final.

Te avisamos por correo cuando tu pedido sale de nuestro depósito o tienda, con el número de seguimiento del operador logístico.

### Recepción
El paquete puede recibirlo cualquier persona mayor de edad en la dirección indicada. Si no hay nadie, el operador deja aviso y coordina un nuevo intento.

## Retiro en tienda
Elegí **Retiro en Boulevard Punta Carretas** al finalizar la compra. Te avisamos por correo cuando tu pedido está listo, con un código de retiro.

### Para retirar
- Presentá el código de retiro y tu cédula de identidad.
- Si retira otra persona, indicá su nombre y documento durante la compra.
- Guardamos tu pedido durante el plazo indicado más abajo. Pasado ese plazo, nos comunicamos con vos.`,
  },
  {
    slug: "cambios-y-devoluciones",
    title: "Cambios y devoluciones",
    summary: "Plazos, condiciones y cómo iniciar un cambio.",
    legal: true,
    body: `## Cambios
Podés cambiar tu compra online por otro talle, color o producto, en la tienda de Boulevard Punta Carretas o desde tu cuenta.

### Condiciones
- Prenda sin uso, sin lavar y con todas sus etiquetas.
- Comprobante de compra (factura electrónica o número de pedido).
- Los productos comprados en liquidación se cambian durante el período de liquidación.

## Cómo iniciar un cambio o una devolución
- **Con cuenta:** entrá a *Mi cuenta › Pedidos*, elegí el pedido y seleccioná *Solicitar cambio o devolución*.
- **Sin cuenta:** usá *Seguimiento de pedidos* con tu número de pedido y correo electrónico.
- **En tienda:** acercate con tu prenda y el comprobante.

## Derecho de arrepentimiento
En las compras a distancia tenés derecho a arrepentirte de la compra dentro del plazo legal, sin necesidad de indicar el motivo. Podés ejercerlo desde el **Botón de arrepentimiento**, disponible en el pie de todas las páginas.

Si pagaste con tarjeta de crédito o en cuotas, gestionamos la anulación o devolución del pago ante el medio de pago.

> Texto borrador: el plazo y las condiciones deben validarse con asesoría legal según la normativa vigente (Ley 17.250 y sus modificaciones).`,
  },
  {
    slug: "preguntas-frecuentes",
    title: "Preguntas frecuentes",
    summary: "Respuestas rápidas sobre compras, envíos, pagos y cambios.",
    legal: false,
    body: `## Compras
### ¿Necesito una cuenta para comprar?
No. Podés comprar como invitado; solo te pedimos un correo electrónico para enviarte la confirmación y el seguimiento.

### ¿Cómo sé cuál es mi talle?
Cada producto tiene su guía de talles e información de calce. Si tenés dudas, escribinos y te asesoramos.

### ¿Los precios incluyen IVA?
Sí. Todos los precios están expresados en pesos uruguayos e incluyen IVA.

## Pagos
### ¿Qué medios de pago aceptan?
Los medios habilitados se muestran en el paso de pago del checkout. No almacenamos los datos de tu tarjeta: el pago se procesa en un entorno seguro del proveedor de pagos.

### ¿Puedo pagar en cuotas?
Sí, con las tarjetas y en las condiciones que se informan en el checkout antes de confirmar.

### ¿Puedo pedir factura con RUT?
Sí. En el paso de facturación elegí *Factura con RUT* e ingresá el número y la razón social.

## Envíos y retiros
### ¿Puedo retirar en la tienda?
Sí, en Boulevard Punta Carretas Shopping. Te avisamos cuando el pedido está listo.

### ¿Cómo sigo mi pedido?
Desde *Mi cuenta* o, sin cuenta, desde *Seguimiento de pedidos* con tu número de pedido y correo.

## Cambios
### ¿Puedo cambiar en la tienda algo que compré online?
Sí. Llevá la prenda con su etiqueta y el comprobante.`,
  },
  {
    slug: "privacidad",
    title: "Política de privacidad",
    summary: "Cómo tratamos tus datos personales.",
    legal: true,
    body: `> **Borrador sujeto a revisión legal.** Debe completarse con los datos del responsable de la base de datos y su inscripción ante la URCDP.

## Responsable
[Razón social del operador], RUT [número], con domicilio en [dirección], es responsable de las bases de datos de clientes de este sitio, conforme a la Ley N.º 18.331 de Protección de Datos Personales y su reglamentación.

## Qué datos recolectamos
- Datos de contacto y entrega: nombre, correo, teléfono, dirección.
- Datos de facturación: documento o RUT y razón social, cuando corresponda.
- Historial de compras y solicitudes de cambio.
- Datos de navegación, solo con tu consentimiento para finalidades de medición o publicidad.

**No almacenamos números de tarjeta ni códigos de seguridad.** Los pagos se procesan en entornos de proveedores certificados.

## Para qué los usamos
- Procesar y entregar tus compras, gestionar cambios y atención al cliente.
- Emitir la factura electrónica correspondiente.
- Enviarte novedades, solo si nos diste tu consentimiento expreso. Podés retirarlo en cualquier momento.

## Tus derechos
Podés ejercer los derechos de acceso, rectificación, actualización, inclusión y supresión escribiendo a [correo de contacto].

## Cookies
Usamos cookies necesarias para el funcionamiento del sitio (sesión, carrito). Las cookies de medición y publicidad se activan solo si las aceptás en el aviso de cookies.`,
  },
  {
    slug: "terminos",
    title: "Términos y condiciones",
    summary: "Condiciones de uso y de compra del sitio.",
    legal: true,
    body: `> **Borrador sujeto a revisión legal.**

## Identificación
Este sitio es operado por [razón social], RUT [número], domicilio [dirección], en su carácter de [distribuidor autorizado / franquiciado] de Polo Ralph Lauren en Uruguay.

## Precios y disponibilidad
Los precios se expresan en pesos uruguayos e incluyen IVA. La disponibilidad se confirma al momento del pago. Si un producto deja de estar disponible después de la compra, te contactamos para ofrecerte un cambio o la devolución total.

## Formación del contrato
La compra se perfecciona con la confirmación del pago. Te enviamos la confirmación por correo electrónico con el número de pedido.

## Entrega
Los costos y plazos de entrega se informan antes de confirmar la compra, según la zona y modalidad elegida.

## Cambios, devoluciones y arrepentimiento
Ver *Cambios y devoluciones*. El derecho de arrepentimiento se ejerce desde el Botón de arrepentimiento.

## Promociones
Cada promoción tiene sus propias condiciones. Las promociones no son acumulables salvo indicación expresa.

## Ley aplicable
Estos términos se rigen por las leyes de la República Oriental del Uruguay.`,
  },
];
