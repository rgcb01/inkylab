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

## Zoom y ajuste al ancho (M05, implementado)

Código: `app/src/lib/shell/zoom.ts` (reglas puras), `zoomState.svelte.ts`
(estado), `ZoomControl.svelte` (barra de estado). Pruebas:
`app/tests/e2e/zoom.spec.ts`; nativo: `app/scripts/native-zoom-check.mjs`.

- **El zoom es de vista, nunca de formato**: cambia la escala con que se
  pinta la página (propiedad CSS `zoom` sobre la página), no `pageSize`
  ni `margins`. Una página A4 sigue midiendo 210 × 297 mm en el modelo, en
  el inspector y al guardar. Prohibido "hacer caber" la página reduciendo
  márgenes o cambiando el tamaño de papel.
- Se usa `zoom` y no `transform: scale` porque `zoom` participa del
  layout: el área de trabajo desplaza exactamente la página escalada, y
  el clic, el cursor y la selección de ProseMirror y MathLive caen donde
  se ve (probado al 50, 150 y 200 %).
- **Controles en la barra de estado** (derecha, como Word): Alejar,
  control deslizante, Acercar, porcentaje editable (Enter aplica, Escape
  descarta, texto inválido no cambia nada) y "Ajustar al ancho"
  (alternable). También en la cinta (Vista → Zoom) y en la paleta.
- **Pasos** de Acercar/Alejar: 25, 33, 50, 67, 75, 90, 100, 110, 125, 150,
  175, 200, 250, 300, 400 %. **Rango** 25–400 %; fuera de rango se limita.
- **Ajustar al ancho**: zoom = (ancho interior del área de trabajo − 40 px
  de relleno) / (ancho de la página a 96 ppp + borde), redondeado hacia
  abajo para que nunca haya desplazamiento horizontal. Se recalcula al
  cambiar el tamaño de la ventana o de los paneles (ResizeObserver);
  cualquier zoom manual lo desactiva y se queda en el valor que mostraba.
- **Atajos**: Ctrl+rueda (10 puntos por muesca; los touchpads acumulan),
  Ctrl+Más (acepta "+" y "=", también del teclado numérico), Ctrl+Menos,
  Ctrl+0 = 100 %. Ctrl+rueda cancela el zoom propio de WebView2.
- **Por documento**: cada pestaña recuerda su zoom; **no** se guarda en el
  archivo `.engnb` (`documentPayload.ts` serializa solo campos explícitos)
  y no marca el documento como modificado.
- **Accesibilidad**: el zoom de la página es independiente del escalado
  del sistema (DPI) y del tamaño de la interfaz.
- Sin documento abierto, los controles no aparecen y los comandos están
  deshabilitados con su motivo.
