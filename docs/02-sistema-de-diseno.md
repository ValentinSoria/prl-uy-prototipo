# Sistema de diseño

## Criterio general

La dirección de arte sigue la proporción del brief: **85 % lenguaje internacional de la marca, 15 % adaptación uruguaya**. Lo internacional es la sobriedad editorial, el azul marino, la serif clásica, el producto como protagonista y la fotografía de polo, náutica y campo. Lo uruguayo está en la **comodidad de compra**, no en la estética: pesos uruguayos, cuotas, Abitab y Redpagos, retiro en Punta Carretas, envíos por departamento, facturación con RUT, botón de arrepentimiento y temporadas del hemisferio sur.

Se evitó de forma explícita todo lo que da "aspecto de plantilla" o "aspecto IA": nada de glassmorphism, tarjetas redondeadas, degradados decorativos, sombras difusas, íconos coloridos, *pop‑ups* de descuento al entrar ni contadores de urgencia. Las esquinas son rectas, los bordes son líneas finas y el color se usa con economía.

> **Nivel de confirmación:** todo este sistema es **propuesta (nivel 4)**. No reproduce el manual de marca de Ralph Lauren, al que no se tuvo acceso. Antes de producción, hay que validarlo con el área de marca o con el manual oficial.

## Color

Definidos como tokens de Tailwind 4 en `src/app/globals.css` (`@theme`).

| Token | Valor | Uso |
|---|---|---|
| `navy-900` | `#0c1b36` | Color institucional: botón primario, barra de anuncios, pie de página |
| `navy-950 / 800 / 700 / 600 / 100` | `#071226` … `#e4e8ef` | Estados *hover*, foco (`navy-700`), fondos suaves |
| `ivory` | `#f8f5ef` | Fondo general de la tienda |
| `paper` | `#fcfbf8` | Superficies: paneles, cajones, formularios |
| `cream` / `sand` / `beige` | `#f0ebe1` / `#e4dac9` / `#cdbc9e` | Fondos de producto, separadores cálidos, detalles |
| `ink` / `ink-soft` / `muted` | `#171614` / `#383530` / `#5d5850` | Texto principal, secundario y de apoyo (todos ≥ 4,5:1 sobre `ivory`) |
| `stone` | `#8c8374` | Solo bordes y elementos no textuales (no alcanza 4,5:1 para texto) |
| `line` / `line-strong` | `#e3ddd2` / `#c9bfae` | Bordes y divisores |
| `hunter` | `#1e3a2d` | Verde inglés: acentos editoriales y la sección de tienda |
| `saddle` | `#6f4428` | Marrón cuero: acentos puntuales |
| `error` / `success` / `warning` (+ `-bg`) | `#982a22`, `#2c5a3b`, `#7d5200` | Estados. Siempre acompañados de texto o ícono, nunca solo color |

## Tipografía

| Rol | Familia | Licencia |
|---|---|---|
| Titulares y precios destacados | **Libre Caslon Display / Text** | SIL Open Font License 1.1 |
| Interfaz, cuerpo y formularios | **Hanken Grotesk** (variable) | SIL Open Font License 1.1 |

Las fuentes están autoalojadas en `src/fonts/` (sin llamadas a Google Fonts), con `font-display: swap` y alternativas métricas (Georgia y Helvetica). La marca no publica qué fuente usa en su sitio, así que **no se intentó imitarla**. Caslon es una serif de herencia estadounidense, coherente con el universo "American heritage". Si la marca provee sus fuentes licenciadas, basta con reemplazar las variables `--font-display`, `--font-serif` y `--font-sans`.

La escala tipográfica es corta y está fijada en clases utilitarias: `display-xl`, `display-lg`, `display-md` y `label-caps` (etiquetas en mayúsculas con tracking amplio). Los precios usan `tabular` (cifras tabulares) para alinear.

## Espaciado, grilla y puntos de quiebre

- Contenedor `container-x`, con márgenes de 20 px en móvil y 48 px en escritorio, y un ancho máximo amplio para la fotografía.
- Grilla de 12 columnas en escritorio para fichas y checkout. Catálogo de 2 columnas en móvil y de 3 a 4 en escritorio.
- Puntos de quiebre de Tailwind más `xs` (380 px) y `3xl` (1792 px). Se verificó la ausencia de desbordamiento horizontal desde **320 px**.
- Alto de encabezado `--header-h`: 64 px en móvil y 76 px en escritorio.

## Componentes base

Están en `globals.css` (capa `components`) y en `src/components/ui/`.

- **Botones:** `btn-primary` (azul marino sólido), `btn-secondary` (borde), `btn-light` (sobre fotografía), `btn-danger` y `btn-sm`. Tienen un estado de carga (`data-loading`) que no cambia el ancho.
- **Formularios:** `field-label`, `field-input`, `field-hint`, `field-error`, `check`, `radio` y `option-card`. Los errores se vinculan con `aria-describedby` y se anuncian con `role="alert"`.
- **Cajones y diálogos:** bolsa, menú móvil, filtros y guía de talles. Usan `<dialog>` nativo en modo modal (el resto de la página queda inerte), cierran con Esc y devuelven el foco al disparador.
- **Esqueletos de carga:** `skeleton`, con el alto del contenido final para no provocar saltos de diseño.
- **Íconos:** un set propio de trazo fino (1,5 px) en `src/components/ui/icons.tsx`, sin librería externa.

## Movimiento

| Token | Duración | Uso |
|---|---|---|
| `--dur-micro` | 180 ms | Estados *hover*, selección de talle y color, checks |
| `--dur-panel` | 300 ms | Cajones y menús |
| `--dur-editorial` | 520 ms | Aparición de bloques editoriales |

Curvas: `--ease-standard` y `--ease-editorial`. **Todo el movimiento se anula con `prefers-reduced-motion: reduce`**: las transiciones pasan a ser instantáneas y la barra de anuncios deja de rotar sola. No hay *parallax*, animaciones en bucle ni autoplay de video.

## Fotografía e imagen de producto

- **Editorial:** 19 fotografías de Pexels, con licencia para uso comercial y **sin logotipos ni productos de la marca** (se descartaron las que mostraban el logo del jugador de polo). El detalle está en `docs/07-recursos-visuales.md`.
- **Producto:** como no hay fotos oficiales autorizadas, cada producto se dibuja con una **ilustración vectorial genérica** (`src/lib/media/flats.ts`, servida en `/media/flat/...`), coloreada según la variante. Es honesto con la etapa del proyecto: no hay fotos de producto de terceros presentadas como propias. Cuando la marca entregue su material, se reemplaza por la carga de fotos que ya existe en el panel (**Admin → Productos → Fotos**).
- Las imágenes se sirven con `next/image` en AVIF/WebP, con `sizes` por contexto y prioridad solo para la imagen principal de cada página.

## Accesibilidad (objetivo WCAG 2.2 AA)

- Contraste verificado de forma automática en las páginas clave (ver `docs/08-resultados-pruebas.md`).
- Foco visible propio (contorno de 2 px `navy-700`) en todos los elementos interactivos.
- Enlace "Saltar al contenido" en la tienda y el checkout.
- Objetivos táctiles de al menos 44 px en controles de compra (talles, cantidades, CTA).
- Estado de agotado con tachado, texto oculto para lectores de pantalla ("agotado") y contraste suficiente: nunca solo con color.
