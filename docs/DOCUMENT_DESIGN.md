# Diseño del documento

Cómo se presenta y se crea un documento de Scientific Ink. Los valores de
color y tipografía viven en `app/src/lib/styles/tokens.css` (tokens
`--document-*`); aquí van las reglas.

## Principio

La página es del documento, no de la aplicación: blanca en ambos temas de
la UI, con tipografía de documento (STIX Two Text) y medidas físicas
reales (mm). Nunca se inserta marca de Scientific Ink en el documento del
usuario.

## Matemáticas

El objetivo visual es STIX Two Math, pero las ecuaciones se tipografían
con MathLive, que usa su propio juego de fuentes KaTeX y no admite una
fuente OpenType MATH externa. Se prioriza la corrección de la notación;
se reevalúa si cambia el motor de ecuaciones (ver BRAND_GUIDELINES.md).

## Plantillas (D04)

Registro: `app/src/lib/shell/templates.ts`. Contrato:

| Campo | Significado |
|---|---|
| `id` | Estable; el comando de la plantilla es `doc.newFromTemplate.<id>` (salvo `blank` = `doc.new`). |
| `name`, `description` | Una línea; describe la estructura, nunca promete un formato de publicación. |
| `status` | `available` (se muestra y funciona) o `planned` (solo en el registro). |
| `content` | Contenido inicial en el mismo modelo que cualquier documento (HTML de Tiptap). |
| `requires` | Para `planned`: qué capacidad falta. |

Reglas:

- Solo `available` aparece en la interfaz (inicio, vista Archivo → Nuevo,
  paleta de comandos). No hay tarjetas "próximamente".
- Una plantilla es estructura (títulos de sección, tabla de materiales,
  lista de procedimiento, indicaciones en cursiva), no contenido inventado.
- Ninguna plantilla afirma cumplir IEEE, APA, una universidad ni otra
  norma. Eso será responsabilidad de los **perfiles de publicación**
  (diseño, citas, figuras, validación), con validación contra la guía
  oficial antes de anunciarlo.
- La miniatura es el esquema real de la plantilla (un trazo por título),
  generado de su contenido; no es una ilustración.

Estado actual:

| Plantilla | Estado | Falta |
|---|---|---|
| Documento en blanco | disponible | — |
| Cuaderno de ingeniería | disponible | — |
| Reporte de laboratorio | disponible | — |
| Reporte técnico | disponible | — |
| Artículo IEEE | planeada | Dos columnas, numeración de ecuaciones/figuras, bibliografía IEEE, validación contra la plantilla oficial |
| Tesis universitaria | planeada | Paginación real (M05), índices automáticos, portada y reglas institucionales |

## Zoom y ajuste al ancho (especificación futura, M05)

No implementado todavía; esta sección fija el contrato para no resolverlo
mal mientras tanto.

- **El zoom es de vista, nunca de formato**: cambia la escala con que se
  pinta la página, no `pageSize` ni `margins`. Una página A4 sigue midiendo
  210 × 297 mm en el modelo y al imprimir/exportar. Prohibido "hacer caber"
  la página reduciendo márgenes o cambiando el tamaño de papel.
- **Controles en la barra de estado** (lado derecho, como Word): botón
  "−", control deslizante, botón "+", porcentaje editable (tecla Enter
  aplica) y botón "Ajustar al ancho". Pasos: 50, 75, 90, 100, 110, 125,
  150, 200 %; rango 25–400 %.
- **Ajustar al ancho**: escala = (ancho visible del área de trabajo −
  relleno) / ancho de la página en px a 96 ppp. Se recalcula al cambiar
  el tamaño de la ventana o de los paneles mientras el modo esté activo;
  cualquier zoom manual lo desactiva.
- **Atajos**: Ctrl + rueda, Ctrl + "+" / "−", Ctrl + 0 = 100 %.
- **Por documento**: cada pestaña recuerda su zoom; no se guarda en el
  archivo `.engnb` (es preferencia de vista, no contenido).
- **Accesibilidad**: el zoom de la página no sustituye al escalado de la
  interfaz del sistema (DPI) ni al zoom de la UI; son independientes.
- Hasta que exista, a 1280 px con ambos paneles abiertos una página A4 no
  cabe y el área de trabajo muestra scroll horizontal (comportamiento
  correcto: la página conserva su tamaño real).
