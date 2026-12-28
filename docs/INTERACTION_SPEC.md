# Especificación de interacción

Comportamiento esperado de teclado, foco y estados. Cada regla tiene una
prueba que la verifica (archivo entre paréntesis).

## Teclado

### Zonas (F6)

F6 avanza y Mayús+F6 retrocede entre las zonas visibles
(`keyboard-walkthrough.spec.ts`):

- Con documento: cinta → pestañas de documentos → navegación → página →
  inspector → (vuelve a la cinta).
- Sin documento: cinta → secciones de Inicio → contenido de Inicio.

Las zonas ocultas (p. ej. paneles plegados) se saltan. Al volver a la
página, el cursor está donde se dejó.

### Atajos

| Atajo | Comando |
|---|---|
| Ctrl+N | Nuevo documento |
| Ctrl+O | Abrir |
| Ctrl+S / Ctrl+Mayús+S | Guardar / Guardar como |
| Ctrl+W | Cerrar documento |
| Ctrl+Z / Ctrl+Y o Ctrl+Mayús+Z | Deshacer / Rehacer, también con el foco fuera de la página (en la cinta) |
| Ctrl+B / Ctrl+I / Ctrl+U | Negrita / Cursiva / Subrayado |
| Ctrl+Más / Ctrl+Menos | Acercar / Alejar (pasos de zoom) |
| Ctrl+0 | Zoom al 100 % |
| Ctrl+Enter | Salto de página (no inserta salto de línea) |
| Ctrl+P | Imprimir (diálogo del sistema; reemplaza al Ctrl+P propio de WebView2) |
| Ctrl+rueda | Zoom de 10 en 10 puntos |
| Ctrl+K | Paleta de comandos |
| F6 / Mayús+F6 | Zona siguiente / anterior |
| Alt (pulsar y soltar) / Alt+letra | Teclas de acceso de la cinta (RIBBON_SPEC.md §7) |
| Ctrl+F1 | Contraer la cinta / volver a la presentación anterior |
| Escape | Cierra la paleta, un menú o la vista Archivo |

Ctrl+Mayús+S es solo Guardar como: el atajo propio del tachado de Tiptap
(el mismo) se anula; antes tachaba la selección con el mismo evento
(`ribbon-home.spec.ts`).

Los atajos se despachan desde el registro de comandos; con el editor
enfocado, los de formato y deshacer los maneja ProseMirror (sin
duplicarse). Con la vista Archivo abierta, el resto de la ventana está
`inert` y sus atajos no actúan sobre el documento oculto.

### Dentro de componentes

- Pestañas de la cinta y de documentos: flechas, Inicio, Fin (el foco se
  mueve con la selección). La pestaña contextual Tabla entra en el
  recorrido mientras existe.
- Cinta: pulsar un comando con el ratón **no le quita el foco al
  documento**: el cursor, la selección y la ecuación en edición siguen
  donde estaban (los que abren un menú sí lo toman). Pestañas contextuales
  (Tabla, Ecuación): aparecen con su objeto, nunca se activan solas y se
  van cuando el objeto deja de ser el actual (RIBBON_SPEC.md §4).
- Estructuras de Matemáticas: con una ecuación en edición se insertan en su
  cursor, tomando su selección; si no, crean una ecuación nueva con el
  cursor en el primer hueco (`ribbon-math.spec.ts`).
- Cinta contraída: Enter o clic en una pestaña la muestra superpuesta;
  Escape la cierra y devuelve el foco a la pestaña; ejecutar un comando o
  salir con el foco también la cierra (`ribbon-tabs.spec.ts`).
- Teclas de acceso: Alt muestra las letras de las pestañas; la letra de
  una pestaña muestra las de sus comandos; la de un comando lo ejecuta
  sin mover el foco. Escape retrocede un nivel; otra tecla, un clic o
  Alt otra vez las ocultan. Ctrl+Alt (AltGr) no las activa
  (`keytips.spec.ts`).
- Barra lateral de Inicio / Archivo: flechas ↑/↓ entre secciones, Enter
  abre la sección; Tab sigue funcionando.
- Menús y desplegables: flechas, Enter, Escape (devuelve el foco al botón
  que los abrió).
- Diagrama (ADR-0016 §Selección múltiple): un clic en el lienzo deja el
  bloque seleccionado y el foco en el documento. Con formas seleccionadas,
  Supr o Retroceso las borran (no el bloque); las flechas las mueven una
  celda de la grilla, y con Mayús una unidad; Ctrl+C, Ctrl+X, Ctrl+V y
  Ctrl+D copian, cortan, pegan y duplican; Ctrl+G agrupa y Ctrl+Mayús+G
  desagrupa; Ctrl+A selecciona todas;
  Escape deselecciona. Un clic en una forma de un grupo selecciona el
  grupo entero. Un símbolo o una línea que se suelta enganchado al punto
  de otra forma queda pegado y la sigue; arrastrarlo lejos lo despega
  (ADR-0016 §Pegado). Al arrastrar, cerca del borde o del centro de otra
  forma se alinea exacto y lo muestra una guía punteada (ADR-0016 §Guías
  de alineación). Con el bloque seleccionado y ninguna forma, las
  manijas del borde derecho, del de abajo y de la esquina cambian el
  tamaño del lienzo (ADR-0016 §Tamaño del lienzo). En una curva
  seleccionada, el punto de su medio se arrastra para doblarla (ADR-0016
  §Curvas y gráficas). En un símbolo seleccionado, la manija redonda de
  arriba lo gira (de a 15°; con Alt, de a 1°; ADR-0016 §Giro libre). Mayús o Ctrl+clic agrega o quita una forma; un
  recuadro sobre el lienzo vacío selecciona lo que queda adentro. Los
  comandos del diagrama en la cinta, incluidos los de un menú (Alinear,
  Orden, Grupos), devuelven el foco al documento. Sin formas seleccionadas,
  las teclas son las del documento (`diagram-arrange.spec.ts`).

## Foco

- **Documento nuevo o abierto por el usuario** (Ctrl+N, cinta, plantilla,
  Recientes, Abrir): el cursor queda en la página de forma síncrona — se
  puede escribir de inmediato sin perder teclas
  (`keyboard-walkthrough.spec.ts`, `layout-scaling.spec.ts`). Los
  documentos recuperados al arrancar no toman el foco.
- **Vista Archivo**: al abrirse, el foco va a la sección actual; al
  cerrarse vuelve a la pestaña Archivo, salvo que una acción (p. ej. crear
  un documento) ya lo haya llevado a la página (`home-file.spec.ts`).
- Indicador de foco: anillo de 2 px `--focus-ring-color`, solo con
  `:focus-visible`.

## Estados de los controles

| Estado | Señal visual | Señal accesible |
|---|---|---|
| Deshabilitado | atenuado | `disabled` + `title` con el motivo |
| Alternado | fondo de selección | `aria-pressed` / `aria-checked` |
| Actual (sección, título del esquema) | fondo + indicador de 3 px | `aria-current` |
| Sin guardar | punto `•` en pestaña y título | texto "Cambios sin guardar" |
| No encontrado (reciente) | icono + texto de advertencia | texto, no solo color |

## Contenido del documento

- Ecuaciones y cálculos sin cromo en reposo; borde al pasar el puntero y
  borde de acento al enfocar.
- **Insertar una ecuación** deja el cursor dentro de ella; las teclas
  escritas antes de que MathLive esté listo se retienen y se reproducen,
  no se pierden (`math-equation.spec.ts`).
- Ecuación **vacía**: hueco punteado (#555f5a, 6.6:1 sobre blanco) para
  que nunca sea invisible (`math-equation.spec.ts`).
- **Páginas** (M05): el texto pasa de una hoja a la siguiente al escribir;
  el cursor, la selección y las flechas atraviesan los cortes como texto
  continuo. La barra de estado dice "Página X de N" según el cursor
  (`pagination.spec.ts`).
- **Salto de página**: Ctrl+Enter justo después de mover el cursor con
  flechas actúa en la posición nueva (el comando lee la selección del
  DOM antes de insertar; antes podía usar la anterior).
- Selección de texto y de celdas con tokens `--document-*`, iguales en
  ambos temas de la interfaz (la página siempre es blanca).

## Ventanas y escalado

Ver UX_ARCHITECTURE.md §Adaptación. Verificado en navegador a 10 tamaños
efectivos (800×480 a 2560×1440, escala 1–2) y en la app nativa con
WebView2 al 100/125/150/200 % (`app/scripts/native-dpi-check.mjs`).
