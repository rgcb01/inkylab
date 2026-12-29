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

## Documento de demostración (pedido del usuario)

**Nuevo documento** (Ctrl+N, paleta, cinta) abre por defecto un documento
de demostración que sirve de prueba de carga de todo lo que el documento
sabe hacer (`app/src/lib/shell/demoDocument.ts`): títulos de tres niveles,
negrita/cursiva/subrayado/tachado, listas anidadas y numeradas, cita, 6
ecuaciones en línea y 9 en bloque (fracciones, potencias, raíces,
integral, sumatoria, derivada, límite, matriz, casos, griegas), 10 cálculos con variables y unidades (`R := 4.7 kΩ`, `V := I * R`…), potencias y funciones
(uno con error a propósito, para ver el diagnóstico), 2 tablas, línea
horizontal, salto de página, cuatro secciones de texto largo y una página
horizontal con formato propio al final; encabezado con el título y pie
«Página X de N». Títulos y explicaciones en el idioma de la interfaz;
relleno lorem ipsum. Es contenido normal (editable) y el documento empieza
sin cambios: cerrarlo no pregunta ni deja borrador.

**Configuración › Documentos nuevos**: «Con el documento de demostración»
(por defecto) o «En blanco»; se recuerda (`newDocumentPref.ts`). **Documento
en blanco** (Archivo › Nuevo) siempre crea uno vacío. Las pruebas que
parten de una página vacía lo piden explícitamente (`newDocument` de
`ribbonTestUtils.ts`); la demostración tiene su prueba
(`demo-document.spec.ts`) y su comprobación nativa
(`app/scripts/native-demo-document-check.mjs`: 7 hojas, la última
horizontal, paginado en ~375 ms, cálculos reales del núcleo de Rust).

## Plantillas (D04)

Registro: `app/src/lib/shell/templates.ts`. Contrato:

| Campo | Significado |
|---|---|
| `id` | Estable; el comando de la plantilla es `doc.newFromTemplate.<id>` (también `blank`, que siempre crea un documento vacío). |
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
| Tesis universitaria | planeada | Encabezados/pies y numeración de páginas (M05), índices automáticos, portada y reglas institucionales |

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
  de relleno) / (ancho de la página a 96 ppp; el borde de la hoja va por
  dentro desde la paginación), redondeado hacia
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

## Reglas horizontal/vertical (M05, continuación — implementado)

Referencia visual del ancho/alto y el margen reales de la página, como en
Word o Affinity Publisher (`app/src/lib/shell/PageRulers.svelte`).

- Reflejan la hoja del **cursor** (`currentPage`, la misma fuente que ya
  usa la barra de estado para "Página X de N"), no la hoja que el scroll
  tiene a la vista — más simple y reutiliza un dato ya reactivo. **Límite
  conocido, deliberado**: no se actualizan si el usuario solo hace scroll
  sin mover el cursor (a diferencia de Word, que sigue el scroll).
- Fijas en la esquina superior izquierda del área de trabajo (`position:
  sticky` en los dos ejes), superpuestas al margen superior/izquierdo de
  la propia hoja — nunca agrandan el lienzo (ver más abajo). Solo marcas
  de centímetro numeradas (sin las de milímetro, más simples y legibles,
  como una regla de dibujo técnico), con la zona de margen sombreada.
- Puramente visuales: `aria-hidden="true"`, sin interacción (no se pueden
  arrastrar para mover márgenes — pendiente, fuera de esta porción); el
  tamaño y los márgenes reales se cambian y se leen en Disposición >
  Tamaño y Márgenes y en el inspector, nunca solo en la regla. No hay
  forma de ocultarlas desde la cinta todavía (no existe la pestaña Vista,
  ver RIBBON_SPEC.md §10) — siempre visibles mientras hay un documento
  abierto.
- **Dos defectos reales encontrados y corregidos antes de darlas por
  terminadas**:
  1. Un primer intento las dibujaba A UN LADO de la hoja (ancho total =
     grosor de la regla + ancho de la hoja), agrandando el scroll
     horizontal/vertical real del área de trabajo más allá de la hoja —
     rompía "Ajustar al ancho" (ya no cabía sin desplazamiento) y el
     escalado de impresión (medía un ancho de documento distinto al
     real). Corregido superponiéndolas al margen de la propia hoja: el
     conjunto mide exactamente el ancho/alto de la hoja, igual que
     `.page-sheet`.
  2. Son `position: sticky` (afecta maquetación); sin ocultarlas
     explícitamente, también se dibujaban al imprimir/exportar a PDF,
     descuadrando el escalado 1:1 de cada hoja (una prueba de PDF con una
     página horizontal medía una escala distinta de 0.75). Corregido con
     `display: none` en `print.css` (no `visibility: hidden`: a diferencia
     de otras marcas de solo pantalla, una regla sticky sí afecta la
     maquetación de impresión si se queda en el flujo).
- Pruebas: `app/tests/e2e/rulers.spec.ts` (geometría, reactividad a
  margen/tamaño de página, escalado con el zoom) y la verificación de
  impresión ampliada en `app/tests/e2e/table-pagination.spec.ts`.

## Encabezados y pies (M05, implementados)

- Un **encabezado** y un **pie** por documento, cada uno con tres celdas
  (izquierda, centro, derecha) de texto plano, dibujados en el margen
  superior e inferior de **cada hoja**, centrados en la altura del margen y
  con el ancho del área de texto. Tipografía del documento a 9 pt, tinta
  secundaria. Una celda demasiado larga se recorta con "…".
- **Campos**: `{página}`, `{páginas}`, `{título}` (el título del
  documento) y `{capítulo}` («Capítulo 3 · Primera ley», ADR-0039).
- **Número de página** (Insertar › Número de página): Arriba a la
  derecha, Abajo centrado, Abajo a la derecha, Abajo centrado «Página X de
  N», o Quitar. Elegir una posición quita la anterior: nunca dos números
  por hoja.
- **Primera página diferente**: la primera hoja no lleva encabezado ni pie
  (portada).
- Viven en el margen: **no mueven el texto ni cambian la paginación**
  (`header-footer.spec.ts`). Si el margen es Estrecho (12.7 mm) caben
  igual: una línea de 9 pt mide ~4 mm.
- Se editan en el inspector (sección "Encabezado y pie de página");
  Insertar › Encabezado / Pie de página lo abren y enfocan el campo.
- Por ADR-0008 son propiedades **heredables**: hoy del documento; con
  páginas conceptuales, cada página o sección podrá sobrescribirlas.
- **Libro a doble cara** (ADR-0039, Disposición › Imprenta):
  - márgenes espejo con medianil de 0, 5, 10 o 15 mm;
  - el número de página afuera;
  - capítulos en página impar, con hoja en blanco antes si hace falta;
  - encabezado y pie propios de las páginas pares.
- **Empezar en** (ADR-0043): la numeración en arábigos empieza en otro
  número (un segundo tomo en la 201). Con romanos, el primer capítulo
  empieza en ese número. `{páginas}` es el número de la última hoja.
- Pendiente: texto con formato en encabezados y pies.

## Figura con el texto alrededor (ADR-0040)

- Una imagen o un diagrama puede ir en línea (por omisión) o flotar a la
  izquierda o a la derecha, con 5 mm de aire hacia el texto.
- Una imagen flotante mide su % de la columna; un diagrama, su lienzo.
- Capítulo, página nueva, salto de página y portada nunca quedan al lado
  de una figura.
- Si no cabe en la hoja, la figura pasa a la siguiente junto con el
  texto de al lado.

## Recorte de imagen (ADR-0041)

- Recortar (Insertar › Imágenes) pone barras en los lados; se arrastran
  o se mueven con las flechas. Enter o Esc termina.
- El recorte no cambia la escala: quitar un lado achica la figura.
- La imagen original queda en el archivo; Quitar recorte la vuelve a
  mostrar entera.

## Impresión y PDF (M05, implementados — versión básica)

- **Imprimir** (Ctrl+P, vista Archivo, paleta): diálogo de impresión del
  sistema (el de WebView2, con vista previa; también permite "Microsoft
  Print to PDF"). **Exportar a PDF** (vista Archivo, paleta; solo en la
  app de escritorio): elige la ruta y escribe un PDF vectorial con texto
  seleccionable mediante `PrintToPdf` de WebView2 (comando Rust
  `export_pdf`), al tamaño exacto del papel, sin márgenes ni
  encabezados del navegador.
- **Qué se imprime**: solo las hojas del documento activo, cada una en
  una página de papel del tamaño del documento (regla `@page` con margen
  0, `printPage.ts`), con su encabezado y pie; nada de la interfaz
  (`app/src/lib/styles/print.css`). El documento no cambia.
- **Cómo coinciden hojas y papel**: en pantalla, la paginación baja la
  unidad que empieza hoja con un relleno calculado. Al imprimir, cada
  corte real (`page-start-break`) es un salto de papel (`break-before:
  page`) con solo el margen superior como relleno, y las hojas van sin
  separación (`--sheet-gap: 0`). La paginación nunca mide con estilos de
  impresión. Por eso funciona también con el Ctrl+P propio de WebView2.
- **Defecto encontrado en la vista previa real** y corregido así: con el
  relleno de pantalla, Chromium no lo partía entre páginas y movía el
  párrafo entero: en la segunda hoja el texto quedaba ~22 mm más abajo.
- Limitaciones: una unidad más alta que el área útil sigue sin partirse;
  sin rango de páginas propio (lo ofrece el diálogo del sistema); el fondo
  y los perfiles de publicación no existen todavía.

## Paginación (M05, implementada — primera versión)

Código: `app/src/lib/shell/pagination.ts` (regla de corte pura +
extensión), `PageBreakExtension.ts` (salto manual), hojas en
`DocumentEditor.svelte`. Pruebas: `app/tests/e2e/pagination.spec.ts`;
nativo: `app/scripts/native-pagination-check.mjs`.

- **De vista, como el zoom**: decide dónde empieza cada hoja; no cambia
  el contenido, el formato, los márgenes ni el archivo. El documento sigue
  siendo un solo texto continuo (selección, deshacer, copiar y buscar
  atraviesan las hojas sin cortes).
- **Hojas reales**: una por página, del tamaño del formato del documento
  (A4 210 × 297 mm, Carta 215.9 × 279.4 mm), con borde por dentro de esa
  medida y 16 px de separación (escala con el zoom).
- **Regla de corte**: las unidades son los bloques de primer nivel
  (párrafo, título, ecuación en bloque, cálculo, cita, salto) y, en las
  listas y las tablas, cada elemento/fila de primer nivel (ver más abajo).
  Si una unidad no cabe entera en el área útil (entre el margen superior
  y el inferior) de su hoja, empieza en el área útil de la siguiente. La
  primera unidad de una hoja nunca se empuja (evita hojas vacías).
- **Cómo se aplica**: relleno superior en la unidad que empieza hoja
  (clase `page-start`, decoración de ProseMirror), no un elemento extra en
  el documento. Se recalcula tras cada cambio, al cambiar formato o
  márgenes, y cuando cambia el alto del contenido (fuentes, ecuaciones).
- **Salto de página manual**: Ctrl+Enter, Inicio → Insertar → "Salto de
  página", o la paleta. Lo que sigue empieza en la hoja siguiente. En medio
  de un párrafo lo divide (como Word). Solo entre bloques de primer nivel:
  dentro de listas, tablas o citas está deshabilitado con su motivo. En
  pantalla: línea discontinua con la etiqueta "Salto de página".
- **Barra de estado**: "Página X de N" (X = hoja del cursor).

### Tablas partidas entre hojas (M05, continuación — implementado)

Antes, una tabla que no cabía entera pasaba COMPLETA a la hoja siguiente
(desperdiciando lo que quedaba de la anterior); ahora se parte por filas,
como ya pasaba con los elementos de una lista.

- Cada fila de una tabla de primer nivel es su propia unidad de corte.
- **Defecto real encontrado y verificado antes de implementarlo**: una
  fila (`<tr>`) ignora su propio `padding` (CSS2 §17.6.1.1 — comprobado
  con una página de prueba: 50 px de relleno en un `<tr>` no cambia su
  alto). El mecanismo de siempre (relleno superior) no podía ir en la
  fila; va en sus celdas (`tr.page-start > td/th`), que sí lo respetan y
  heredan la misma variable CSS — el efecto visual es idéntico. Lo mismo
  en impresión (`tr.page-start.page-start-break`, con el margen de página
  en vez del relleno de pantalla).
- **Encabezado repetido (M05, continuación — implementado)**: si la
  primera fila es de encabezado (`withHeaderRow`, celdas `tableHeader`), la
  fila que empieza hoja nueva lleva delante un clon visual de esa fila
  (`Decoration.widget`, no contenido real — ProseMirror lo marca
  `contenteditable="false"`; se reconstruye en cada medición desde el DOM
  real, así que sigue el encabezado si cambia). El relleno de corte y
  `break-before: page` (impresión) van en el CLON, no en la fila real que
  sigue (una fila ignora su propio relleno — ver arriba): el clon es lo
  primero del flujo, así que es él quien debe saltar a la hoja nueva.
- **Límite**: una sola fila más alta que el área útil no se parte por
  líneas (igual que un párrafo así, límite general de la paginación).
- Pruebas: `app/tests/e2e/pagination.spec.ts` (geometría del clon, su
  relleno vive en sus celdas igual que en cualquier fila) y
  `app/tests/e2e/table-pagination.spec.ts` (filas reales, impresión);
  nativo:
  `app/scripts/native-table-pagination-check.mjs` (exportado a PDF real
  con `export_pdf`, no solo el de Playwright).
- **Líneas sueltas (huérfanas/viudas)**: siguen sin control dedicado para
  una fila (una fila entera que no cabe empieza hoja nueva, nunca se corta
  a la mitad de su contenido); para un párrafo, ver la sección siguiente.

### Párrafos partidos por líneas (M05, continuación — implementado)

Antes, un párrafo que no cabía entero pasaba COMPLETO a la hoja siguiente
(el mismo desperdicio que ya se corrigió para tablas); ahora se parte por
líneas visuales — no hay nodo por línea (es solo ajuste del navegador), así
que `pagination.ts` las mide con un `Range` y ubica cada una por
maquetación (búsqueda binaria sobre `getClientRects()`), nunca por
coordenadas de pantalla.

- Cada línea visual de un párrafo de primer nivel es su propia unidad de
  corte, igual que una fila de tabla o un elemento de lista. El resto que
  no cabe se decora **en línea** (`Decoration.inline`, clase
  `page-start-line`, vuelta `display: block` para que el `padding-top`
  tenga efecto): no hay nodo que cubra solo el resto de un párrafo.
- **Cuatro defectos reales encontrados y corregidos antes de darlo por
  terminado** (el cuarto, durante la verificación de M10 — una corrida
  completa de la batería con zoom distinto de 100 % lo reveló):
  1. Ubicar una línea por coordenadas de pantalla (`posAtCoords`) solo
     resuelve lo que cae dentro del viewport visible — para un párrafo de
     varias hojas, casi todo él está fuera en cualquier momento dado
     (medido: "Página 1 de 1" para un párrafo de miles de palabras).
     Corregido ubicando por **maquetación** (`Range.getClientRects()`
     creciendo desde el principio del párrafo), nunca por coordenadas.
  2. Medir las líneas sobre el párrafo real, una vez que ya tiene alguna
     decoración de una pasada anterior, no es estable: envolver el resto
     en un `<span>` cambia cuántas palabras caben en las líneas de ANTES
     del corte (confirmado con una reproducción aislada fuera de la app),
     así que el número de líneas cambiaba de una pasada a la siguiente y
     la paginación nunca convergía. Corregido midiendo SIEMPRE sobre un
     **clon oculto de solo texto plano** del párrafo (mismo ancho, hereda
     la tipografía por estar en el mismo contenedor): nunca se decora, así
     que su ajuste de línea es siempre el mismo.
  3. Un párrafo de **exactamente 2 líneas** partido deja 1 línea sola de
     cada lado — la huérfana/viuda exacta, y además esa única línea
     envuelta entre el borde del párrafo y nada más reflowaba distinto
     (mismo defecto de fondo que el punto 2, en un caso que el clon no
     cubre). Corregido sin partir nunca un párrafo de 2 líneas: pasa
     entero a la hoja siguiente, como antes de esta porción. Con 3+
     líneas siempre queda más de 1 línea de un lado.
  4. Con zoom distinto de 100 %, el clon de medición (defecto 2) es hijo
     del mismo contenedor que el párrafo real, así que el transform de
     zoom de un ancestro lo escala A ÉL TAMBIÉN. Darle como ancho
     `rect.width` (ya pintado, con el zoom aplicado) lo escala una
     segunda vez — a 50 % queda la mitad de angosto de lo real (ajusta
     líneas de más que no existen), a 150 % más ancho de lo real
     (podría ajustar de menos). Invisible a 100 % zoom (ninguna escala
     de más), por eso no se vio hasta correr la batería con zoom
     distinto. Corregido declarando el ancho del clon SIN zoom
     (`rect.width / scale`, el mismo `scale` que ya usa `measure()` para
     cada medida que sale de este módulo).
- Pruebas: `app/tests/e2e/pagination.spec.ts`; nativo:
  `app/scripts/native-paragraph-lines-check.mjs` (párrafo de 1400 palabras
  repartido en varias hojas, núcleo de layout real de WebView2).
- **Huérfanas/viudas** (ADR-0025, implementado): un párrafo partido deja
  al menos dos líneas de cada lado o pasa entero (uno de 3 líneas nunca se
  parte), y un título nunca se queda solo al pie: va con lo que sigue.
  Pruebas: `app/tests/e2e/widows.spec.ts`.

## Páginas con formato propio y orientación (ADR-0008, implementadas — primera porción)

Código: `app/src/lib/shell/PageStartExtension.ts` (marca), `pagination.ts`
(hojas de distinto tamaño), `DocumentEditor.svelte` (dibujo),
`printPage.ts` + `print.css` (papel por página). Pruebas:
`app/tests/e2e/page-sections.spec.ts`; nativo:
`app/scripts/native-page-sections-check.mjs`.

- **Orientación del documento**: Disposición › Orientación (Vertical,
  Horizontal) e Inspector › Página. Horizontal intercambia ancho y alto.
- **Página nueva** (Insertar › Páginas y Disposición › Saltos): marca de
  bloque que empieza hoja nueva; lo que sigue hasta la siguiente marca es
  una página conceptual. Mismos sitios válidos que el salto de página. En
  pantalla: «Página nueva» + lo que fija («· Horizontal»), con una línea.
- **Inspector › Esta página** (con el cursor dentro de una página así):
  tamaño, márgenes y orientación propios, cada uno con «Como el documento
  (valor)». La cinta sigue cambiando el formato del documento.
- **Hojas mixtas**: cada hoja tiene el alto y ancho de su página; se apilan
  alineadas a la izquierda (el mismo desplazamiento sirve al imprimir). El
  texto de una página más ancha o con otros márgenes usa su ancho real.
  Lo que no cabe en una página horizontal sigue en hojas horizontales.
- **Imprimir y PDF**: cada página conceptual es una página con nombre de
  CSS (`@page ink-sec-N`) y sale en su propio papel. Medido en el PDF: sin
  encoger (antes de corregirlo, una hoja horizontal hacía que el navegador
  encogiera todas a 210/297) y con el pie al borde derecho de cada papel.
- **Encabezado y pie**: siguen siendo del documento, numerados de forma
  continua en todas las hojas; ocupan el margen de cada hoja.
- **Límites**: sin fondo, retícula ni columnas por página; sin encabezado o
  pie distinto por página; si el documento empieza con una marca de
  márgenes menores, el texto de esa primera hoja queda a la altura del
  margen del documento.

## Capítulos (ADR-0008, resto del punto 1 del roadmap — implementado)

Código: `app/src/lib/shell/ChapterStartExtension.ts` (marca y título),
`pagination.ts` (también empieza hoja nueva), `CalculationExtension.ts`
(alcance de sus cálculos), `NavigationPane.svelte` (lista y navega),
`PropertiesInspector.svelte` (capítulo actual, visibilidad). Pruebas:
`app/tests/e2e/chapters.spec.ts`; nativo:
`app/scripts/native-chapters-check.mjs`.

- **Capítulo nuevo** (Insertar › Capítulos, Disposición › Saltos, paleta):
  marca de bloque con título editable (campo propio, como la expresión de
  un cálculo) e identidad estable. Empieza siempre en hoja nueva (como una
  página sin formato propio: hereda el del documento salvo que una marca
  de página dentro del capítulo lo cambie). En pantalla: un filete de
  acento, «CAPÍTULO» y el título en grande.
- **Navegación**: sección «Capítulos» propia (antes del esquema de
  títulos), con la lista en orden; un clic lleva al capítulo y enfoca su
  título.
- **Alcance de cálculo** (ADR-0007 §3): una variable definida dentro de un
  capítulo es **privada** por defecto — solo la ven los cálculos de ese
  mismo capítulo, aunque el nombre se repita en otro (el ámbito más
  interno gana, sin marcar nada). Marcarla **Global** (casilla del
  inspector; insignia visible en el propio bloque) la hace visible desde
  cualquier capítulo que no tenga su propia definición local de ese
  nombre. El contenido antes del primer capítulo es un capítulo implícito
  (`scope` 0) — un documento sin capítulos se comporta exactamente como
  antes de esta porción.
- **Inspector**: sección «Capítulo actual» (título, identificador) cuando
  el cursor está dentro de uno; para un cálculo que define algo, la
  casilla «Global» y su nota.
- **Esquema de archivo 5**: `data-chapter-start` con `data-chapter-id` y
  `data-chapter-title`; `data-global="true"` en un cálculo. Ver
  FILE_FORMAT.md.
- **Límites** (pendientes de ADR-0007/0008): la visibilidad "pública"
  intermedia del documento maestro y la referencia calificada (`capA.V`)
  no existen — solo privado/global; sin jerarquía de proyecto (varios
  documentos) ni carpeta/paquete; un capítulo no tiene todavía su propio
  encabezado/pie.

Límites conocidos (no se simulan):

- Una tabla larga (una sola fila más alta que el área útil) **no se
  parte** por líneas: empieza en hoja nueva y sobresale por el margen
  inferior. Un párrafo así SÍ se parte por líneas (ver más arriba) desde
  esta porción.
- ~~Huérfanas/viudas completas y "conservar con el siguiente" para
  títulos~~ (hecho, ADR-0025).
- Hojas una debajo de otra; varias hojas lado a lado, pendiente.

## Tablas con fórmulas (M10, primera porción — implementado)

Hallazgo, no construcción: una celda de tabla ya admitía un bloque de
cálculo real sin ningún cambio de código, por cómo están hechas ambas
piezas — esta porción lo confirma con el núcleo real y lo deja con
pruebas de regresión, en vez de reconstruir algo que ya funcionaba.

- **Por qué ya funcionaba**: el esquema de celda de
  `@tiptap/extension-table` (`content: "block+"`) ya admite cualquier
  nodo de grupo `block`, el cálculo incluido; y `CalculationExtension.ts`
  recoge los bloques recorriendo **todo** el documento con
  `doc.descendants` (no una lista aparte por fuera de las tablas), así que
  una celda se trata exactamente igual que un párrafo suelto. El alcance
  (ADR-0007 §3: privado/público/global, referencia calificada) tampoco
  distingue "dentro de una tabla": una celda hereda el alcance de dónde
  vive (capítulo, página) como cualquier otro bloque.
- **Confirmado en ambos sentidos**: una celda que define una variable
  (`R := 4.7`) se usa desde otra celda de la misma tabla y desde fuera de
  la tabla; un cálculo fuera de la tabla usa una variable definida dentro.
  El orden en que se evalúan sigue el orden del documento (fila por fila,
  celda por celda, como se leería la tabla).
- **Borrar el definidor** (una celda, su columna o su fila) deja a quien
  lo usaba "no definida", igual que borrar cualquier otro bloque — nada
  truena, no hay un caso especial para "dentro de una tabla".
- **Pendiente de automatizar con Playwright, no de implementar**: la
  pestaña contextual de tabla a veces no reacciona al clic sintético de
  Playwright **sobre el propio bloque de cálculo** (sí reacciona a un clic
  en la celda) — un hallazgo de la prueba, no de la función; verificado
  con el núcleo real y clics reales en la app nativa, donde sí funciona
  siempre (`scripts/native-table-formulas-check.mjs`,
  captura en `docs/screenshots/table-formulas-native.png`).
- Pruebas: `app/tests/e2e/table-formulas.spec.ts` (cableado del lado
  cliente, con `evaluate_sheet` simulado); nativo, con el núcleo real:
  `app/scripts/native-table-formulas-check.mjs`.
- **M10.1 — navegación desde cálculos (en revisión)**: Tab y Mayús+Tab
  recorren las celdas vecinas según TableMap (las combinadas se visitan
  una vez), y enfocan el texto o la expresión real de la celda. Fuera de
  una tabla y en sus límites se conserva Tab nativo: no se crea una fila
  desde el input de cálculo. No se cambia el documento al navegar.
  Pruebas E2E de ida/vuelta entre cálculos, salida a una celda de texto y
  Tab fuera de una tabla. Pendientes CI, validación nativa, paginación de
  filas con cálculo y copiar/pegar rangos de celdas de cálculo. Una prueba
  adicional verifica 36 filas con expresiones, sin duplicación visual,
  pérdida ni corte de filas; pendiente de ejecutar.

## Gráfica de función (M11 — implementado; ver ADR-0010)

Primer bloque de contenido científico que se DIBUJA, no solo se calcula:
`y = f(x)` en un rango, muestreado con el mismo núcleo del cálculo vivo
(`engineering-core::plot`, que reusa `expression.rs`) y dibujado en un
SVG propio (sin librería de gráficos — decisión completa en
[ADR-0010](adr/0010-function-plots.md)).

- **Insertar › Contenido científico › Gráfica**: un bloque con una
  cabecera (`f(x) = <expresión> Desde <rango> Hasta <rango>`, todos
  editables) y el lienzo debajo. Por defecto `sin(x)` entre -10 y 10.
- **Cómo se traza**: 201 puntos repartidos uniformemente en el rango; un
  tramo con un punto fuera de dominio (`1/x` en `x=0`) se corta en dos
  curvas en vez de dibujar una línea que atraviese el hueco o romper el
  resto. Eje X en `x=0` y eje Y en `y=0` cuando caen dentro del rango;
  una etiqueta con el valor en cada esquina (sin ticks intermedios
  todavía).
- **Referenciar una variable de otro cálculo** (segunda porción,
  2026-11-21): `y = R * x` ve el `R` definido en un cálculo del
  documento, con la MISMA regla de alcance (capítulo/página, ADR-0007 §3)
  que vería un cálculo puesto en su lugar — privada de su página, luego
  pública de su capítulo, luego global. Un nombre que no resuelve (no
  definido, ambiguo, o depende de un bloque con error) es el diagnóstico
  de TODA la gráfica (sin curva), igual que un cálculo con esa misma
  duda. La gráfica se vuelve a trazar sola cuando cambia el cálculo que
  referencia, no solo cuando se edita ella misma. Todavía sin la
  referencia calificada por capítulo (`capítulo.nombre`) ni las
  referencias por id que sobreviven a un renombrado (ver ADR-0010
  §Pendiente).
- **Dataset de puntos propios** (tercera porción, 2026-11-22): el mismo
  bloque alterna, con un selector "Tipo" en la cabecera, entre "Función"
  (lo de arriba) y "Datos" — puntos escritos a mano, una línea por punto
  (`x, y`, separados por coma y/o espacio), sin ninguna función de por
  medio. Se dibujan como marcadores sueltos (nunca una curva continua: el
  orden de las filas no implica una); la casilla "Unir puntos" agrega el
  polígono que los conecta SIN quitar los marcadores. Los límites de ambos
  ejes se calculan de los propios puntos (no hay un rango "Desde/Hasta"
  como en una función). Una línea que no es exactamente "dos números"
  detiene TODO el dataset con su diagnóstico (número de línea incluido),
  igual criterio que un error de parseo de una función. Todavía sin poder
  referenciar un cálculo del documento desde un dataset (ver ADR-0010
  §Pendiente).
- **Esquema 7** (migración 6 → 7, sin cambios desde la segunda porción):
  nuevo bloque `div[data-plot]`; un archivo sin ninguno simplemente no
  tiene gráficas (comportamiento idéntico a antes). Los atributos de la
  tercera porción (`kind`, `points`, `connect`) son aditivos, sin subir de
  esquema — un archivo sin ellos es una gráfica de función de siempre. Ver
  FILE_FORMAT.md.
- Verificado con el núcleo real en la app nativa:
  `app/scripts/native-plot-check.mjs` (captura en
  `docs/screenshots/plot-native.png`: una parábola de una sola curva,
  `1/x` cortada en dos ramas, un error de parseo real),
  `app/scripts/native-plot-refs-check.mjs` (captura en
  `docs/screenshots/plot-refs-native.png`: una gráfica que referencia un
  cálculo, su reactividad al cambiar ese cálculo, y "no está definida"
  real al referenciar un nombre inexistente) y
  `app/scripts/native-plot-dataset-check.mjs` (captura en
  `docs/screenshots/plot-dataset-native.png`: tres marcadores reales,
  "Unir puntos" agregando el polígono sin quitarlos, y el diagnóstico real
  de una línea mal formada).
- Pruebas: `app/tests/e2e/plot.spec.ts` (cableado del lado cliente con
  `evaluate_plots` simulado, por lotes, más pruebas de axe para función y
  para dataset); Rust: `crates/engineering-core/src/plot.rs` (16 pruebas:
  muestreo de función y `parse_points`) y `crates/engineering-core/src/sheet.rs`
  (6 pruebas de `resolve_plot_context`).
- Pendiente (fuera de esta porción, ver ADR-0010): referencia calificada
  por capítulo y referencias por id desde una gráfica; referenciar un
  cálculo del documento desde un dataset; gráficos estadísticos;
  personalización (color, título, ejes, resolución); integración con el
  inspector de propiedades.

## Diagrama vectorial (M12 — ver ADR-0011)

Primer bloque de M12 (motor de diagramas vectoriales): formas geométricas
simples (rectángulo, línea) seleccionables y editables, dibujadas en un
SVG propio (sin librería de diagramas — decisión completa en
[ADR-0011](adr/0011-vector-diagrams.md)). Deliberadamente sin conectores,
restricciones ni cotas con unidad todavía — ver ADR-0011 §Pendiente.

- **Insertar › Contenido científico › Diagrama**: un bloque con una
  barra de herramientas ("Agregar rectángulo", "Agregar línea", "Eliminar
  forma") y el lienzo debajo, con una grilla de puntos tenue de fondo.
  Trae un rectángulo de ejemplo ya colocado (alineado a la grilla).
- **Seleccionar**: clic en una forma la resalta (borde punteado) y
  muestra sus valores exactos arriba (X/Y/Ancho/Alto de un rectángulo,
  X1/Y1/X2/Y2 de una línea); clic en el lienzo vacío deselecciona.
- **Mover**: arrastrar con el mouse (vista previa en vivo, sin tocar el
  documento hasta soltar — un solo paso de deshacer por arrastre). El
  punto de ancla de la forma engancha a una esquina/extremo cercano de
  OTRA forma del diagrama si hay una (tercera porción, gana sobre la
  grilla); si no, al punto de grilla más cercano (segunda porción). Un
  valor exacto escrito en cualquiera de los campos nunca tiene snapping —
  es la vía para un valor que no cae en la grilla ni coincide con otra
  forma.
- **Esquema**: nuevo bloque `div[data-diagram]`, aditivo, sin cambio de
  esquema — un archivo sin ninguno simplemente no tiene diagramas (mismo
  criterio que el salto de página manual de M05). Las formas se guardan
  como JSON en un único atributo (`data-shapes`).
- Verificado con el núcleo real en la app nativa:
  `app/scripts/native-diagram-check.mjs` (captura en
  `docs/screenshots/diagram-native.png`): insertar, seleccionar, arrastrar
  con el mouse real de WebView2, deshacer, snapping a grilla y a la
  esquina real de otra forma, editar un campo numérico exacto (el SVG
  real lo refleja), agregar y eliminar una línea.
- Pruebas: `app/tests/e2e/diagram.spec.ts` (13 pruebas: selección,
  deselección, arrastre con un solo paso de deshacer, grilla visible y
  snapping real al arrastrar —a la grilla y a la esquina de otra forma—,
  entrada numérica exacta sin snapping, agregar/eliminar formas, axe). Sin
  pruebas de Rust: ni la geometría de la primera porción ni el snapping
  (grilla u otras formas) son álgebra de negocio real — ver ADR-0011
  §Decisión y §Enmienda (snapping es aritmética de interacción entre
  coordenadas sueltas, nunca se movió a `engineering-core` pese a lo que
  el ADR original anticipaba).
- Defecto real encontrado y corregido durante la primera porción (ribbon,
  no del diagrama en sí): agregar un quinto comando a "Contenido
  científico" recortaba ese grupo a 1024×600 — `CollapsibleRibbon.svelte`
  no descontaba su propio `padding` horizontal al decidir si un grupo
  entraba completo. Ver ADR-0011 §Primera porción implementada.
- Pendiente (fuera de estas porciones, ver ADR-0011 §Pendiente): snapping
  a ángulos notables (necesita poder arrastrar un extremo de línea por
  separado), guía visual al enganchar con otra forma, desactivar el
  snapping con una tecla, tamaño de grilla configurable, conectores,
  restricciones, cotas con unidad real, integración con el inspector de
  propiedades, otras formas (círculo, polígono, texto).
