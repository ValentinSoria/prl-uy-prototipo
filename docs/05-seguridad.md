# Seguridad, datos personales y normativa

> Este documento describe lo que está **implementado y verificado** en el prototipo y lo que **falta** antes de operar con clientes reales. **No es un dictamen legal.** Los puntos normativos se presentan como borradores para revisar con un asesor legal y uno contable en Uruguay.

## 1. Medidas implementadas

### Autenticación y sesiones

- **Contraseñas:** se guardan con scrypt (N=16384, r=8, p=1) y sal aleatoria. Nunca en texto plano. Las contraseñas de usuarios del panel exigen 12 caracteres o más, con letras y números.
- **Sesiones:** se guardan en una cookie `httpOnly`, `SameSite=Lax` y `Secure` en producción con HTTPS, firmada con HMAC‑SHA256 (`SESSION_SECRET`). Duran 10 horas en el panel y 30 días para clientes. En cualquier servidor de producción (incluida una demo desplegada) es obligatorio definir `SESSION_SECRET`. Sin él, la verificación de inicio (`src/instrumentation.ts`) falla y el servidor no sirve ninguna ruta: todas, incluida `/api/health`, responden error. Así un despliegue mal configurado se detecta enseguida, en lugar de funcionar con un secreto predecible. El secreto derivado automático existe solo para `next dev`.
- **Límites de intentos (*rate limiting*):** el ingreso al panel admite 10 intentos cada 15 minutos por IP y 5 por correo. También hay límites para el ingreso de clientes, la recuperación de contraseña, el contacto, el newsletter, el aviso de reposición y el cambio de contraseña. **El limitador es en memoria:** sirve para una sola instancia. Con varias instancias hay que moverlo a Redis o a la base (ver pendientes).
- **Recuperación de contraseña:** usa un token aleatorio de un solo uso con vencimiento. Se guarda solo su hash.
- **Respuestas neutras:** el ingreso y la recuperación no revelan si un correo existe.

### Autorización

- Hay tres roles (Administración, Gerencia comercial y Equipo de tienda) con permisos por pantalla **y por acción**. `src/proxy.ts` exige sesión para todo `/admin`, y cada página, acción de servidor y exportación vuelve a verificar el permiso concreto (`can(user, permiso)`).
- Nadie puede editar su propio rol ni desactivarse, y siempre debe quedar al menos un usuario de Administración activo.
- El equipo de tienda no ve cancelaciones, reembolsos, precios, contenidos ni configuración. Esto se verificó con pruebas automatizadas.

### Datos y pagos

- **No se almacenan datos de tarjeta.** El sitio no tiene formulario de tarjeta: el pago ocurre en la página del proveedor (hoy, la pasarela sandbox). El alcance PCI DSS queda en el proveedor (modelo de redirección, SAQ A, a confirmar con el gateway).
- **Precios y totales siempre se calculan en el servidor.** El cliente solo envía identificadores y cantidades. Si el total esperado no coincide con el calculado, el pedido no se crea.
- **Webhooks firmados:** la pasarela sandbox firma con HMAC‑SHA256 y el adaptador de Mercado Pago valida `x-signature`. Los eventos se registran con clave única `(proveedor, id de evento)`, así que un reenvío no aplica dos veces el mismo cambio. Un pago aprobado no puede pasar a rechazado.
- **Validación en servidor** con Zod en todas las rutas de API y acciones del panel, independientemente de la validación en el navegador.
- **SQL parametrizado** en todas las consultas. No hay concatenación de entradas del usuario.
- **CSRF:** las rutas JSON exigen que el `Origin` (o `Sec-Fetch-Site`) coincida con el sitio, y las acciones de servidor de Next.js validan el origen por su cuenta. Las cookies usan `SameSite=Lax`.
- **Subida de fotos:** se valida el tipo **por contenido** (firma de JPEG, PNG o WebP), no por extensión. El límite es de 5 MB y el nombre del archivo lo genera el servidor.
- **Exportaciones CSV:** se neutralizan las celdas que empiezan con `=`, `+`, `-` o `@` para evitar la inyección de fórmulas en Excel.
- **Auditoría:** ingresos (exitosos y fallidos), cambios de estado, ajustes de stock, importaciones, exportaciones y cambios de configuración (con valores anterior y nuevo) quedan en `audit_log`.

### Base de datos (Supabase)

- `0002_rls.sql` activa **Row Level Security en todas las tablas, sin políticas públicas**. Las claves `anon` y `authenticated` de Supabase no pueden leer ni escribir nada; todo el acceso pasa por el servidor con la conexión privilegiada.
- La cadena de conexión vive solo en variables de entorno del servidor. **No hay claves secretas en el frontend.** Las únicas variables `NEXT_PUBLIC_*` son identificadores de analítica.

### Cabeceras HTTP

Se envían `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy` restrictiva y `Strict-Transport-Security`. Mientras el sitio sea privado, también `X-Robots-Tag: noindex, nofollow, noarchive`. El panel responde con `Cache-Control: no-store`. No se envía `X-Powered-By`.

### Acceso privado a la demo publicada

Con `DEMO_ACCESS_PASSWORD` definida, todo el sitio (tienda, checkout y panel) queda detrás de una pantalla de acceso (`/acceso`). El proxy verifica una cookie `httpOnly` con el HMAC‑SHA256 de la contraseña vigente, firmado con `SESSION_SECRET`: al cambiar la contraseña, se invalidan todos los accesos. Sin la cookie, las páginas redirigen al ingreso y las API responden 401. El ingreso admite 8 intentos cada 15 minutos por IP y solo redirige a rutas internas, así que no hay redirecciones abiertas. Quedan fuera del filtro solo las imágenes (`/media`, que necesita el optimizador de imágenes), `/api/health`, los webhooks y el cron.

Es una barrera para la etapa de demostración, no un sistema de cuentas: todas las personas usan la misma contraseña. Para compartir la demo con terceros, conviene cambiarla después de cada presentación.

## 2. Pendientes de seguridad antes de producción

| Tema | Por qué | Propuesta |
|---|---|---|
| Content-Security-Policy | Hoy no hay CSP. Se omitió porque los *scripts* de GTM y Meta varían según cómo se configuren. | Definirla con nonces cuando se confirmen las herramientas de analítica. |
| Segundo factor (2FA) en el panel | Las credenciales del panel dan acceso a datos personales. | TOTP para Administración y Gerencia. |
| Invalidar sesiones al cambiar o resetear la contraseña | Las sesiones son *stateless*: siguen válidas hasta que vencen. | Agregar una versión de sesión por usuario y verificarla. |
| *Rate limiting* distribuido | El limitador en memoria no se comparte entre instancias. | Usar Redis (Upstash) o una tabla en Postgres. |
| Escaneo de dependencias y pruebas de penetración | Nunca se hizo una auditoría externa. | `npm audit` en CI y un *pentest* antes del lanzamiento. |
| Verificación del certificado de la base | Sin `DATABASE_SSL_CA`, la conexión a Postgres va cifrada pero **sin verificar el certificado** del servidor. | Cargar en `DATABASE_SSL_CA` el certificado CA que provee Supabase. Con él, la verificación es estricta. |
| Copias de seguridad y retención | Dependen del proveedor de base de datos. | Activar *backups* diarios con PITR y definir la retención de logs. |

## 3. Datos personales (Ley 18.331)

Qué se recolecta y para qué. Es la base para la política de privacidad, que hoy es un **borrador** en `/privacidad`:

| Dato | Finalidad | Base |
|---|---|---|
| Nombre, correo, teléfono, documento | Gestionar el pedido, el retiro y la facturación | Ejecución del contrato |
| Dirección de entrega | Envío | Ejecución del contrato |
| RUT y razón social | Factura con RUT | Obligación tributaria |
| Correo para newsletter | Comunicaciones comerciales | **Consentimiento explícito** (casilla no premarcada) |
| Cookies de analítica y marketing | Medición y publicidad | **Consentimiento** granular, revocable desde el pie de página |

Pendientes para el responsable de la base:

- Inscribir la base de datos ante la **URCDP**.
- Designar un canal para los derechos de acceso, rectificación, actualización, inclusión y supresión.
- Definir plazos de conservación.
- Si se usan proveedores fuera de Uruguay (hosting, correo o analítica), evaluar la transferencia internacional.

## 4. Consumo, arrepentimiento y facturación (borradores sujetos a revisión)

- **Ley 17.250, art. 16 (ventas a distancia).** El texto original prevé 5 días hábiles para rescindir. La demo exige como mínimo 5 al configurar el plazo.
- **Botón de arrepentimiento y plazo de 10 días corridos.** Según fuentes del MEF y la prensa, la Rendición de Cuentas 2025 lo incorpora, con una vigencia que algunas fuentes ubican el 1 de enero de 2027. **Las fuentes no coinciden sobre su estado.** La demo ya lo implementa (enlace visible desde el inicio y el pie, y formulario en `/arrepentimiento`) con 10 días configurables. **Hay que confirmar el texto y la vigencia en IMPO** antes de publicar.
- **Información obligatoria del proveedor** (razón social, RUT, domicilio, contacto) en el pie y en los términos. En los borradores de términos y privacidad figura como `[razón social]`, `[RUT]` y `[domicilio]`, porque **no se identificó al operador local**.
- **Precios con IVA incluido** y moneda explícita (UYU).
- **Facturación electrónica (CFE):** e‑Ticket para consumidor final y e‑Factura con RUT, a través de un proveedor habilitado por DGI. El checkout ya captura los datos. La emisión está pendiente (ver `06-integraciones.md`).
- **Ley 19.210 (inclusión financiera):** puede haber una devolución de IVA por pago con medios electrónicos. El porcentaje vigente y su presentación en el checkout deben confirmarse con el asesor contable. **La demo no muestra ningún descuento por este concepto.**

Todos los textos legales del sitio (términos, privacidad, cambios y devoluciones, arrepentimiento) están marcados como **borrador** y se editan desde **Admin → Páginas**.
