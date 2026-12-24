# ADR-0021: Índices y dos columnas que siguen en la hoja siguiente; notas al pie con formato

## Estado

Aceptada (2026-12-24). Hecha.

## Contexto

ADR-0019 y ADR-0020 dejaron tres pendientes: un índice más largo que una
hoja se salía por abajo, un tramo a dos columnas iba entero en una hoja,
y el texto de una nota al pie era plano.

## Decisión

### Partes internas de un átomo (índices)

1. Un nodo átomo puede partirse por dentro: su vista marca cada parte con
   `data-page-unit` (las entradas del índice). La paginación
   (`INNER_UNIT_NODES` en `pagination.ts`) mide cada parte como una unidad.
   La primera unidad es el nodo hasta el final de su primera parte, para
   que el título no quede solo.
2. Un corte entre partes es un `PageBreak` con `sub` (la parte, desde 1).
   Llega a la vista en el `spec.subBreaks` de una decoración de nodo (una
   decoración no puede tocar DOM adentro de un átomo). La vista lo aplica
   con `applySubBreaks`: las mismas clases (`page-start`,
   `page-start-break`) y relleno que cualquier unidad. La impresión
   funciona igual, porque `print.css` actúa sobre esas clases.

### Dos columnas a mano

Las columnas de CSS (`column-count`) no parten un bloque entre hojas en
pantalla, y la paginación no puede meter un corte adentro de ellas. Por
eso las columnas se arman a mano:

1. Cada bloque de un tramo mide media columna de ancho
   (`calc(50% - 4 mm)`) y van uno debajo del otro. El tramo es
   `display: flow-root`, para que los márgenes no se escapen.
2. `layoutColumns` reparte los bloques con su alto natural, que no cambia
   al moverlos. En cada hoja entra la mayor cantidad que quepa en dos
   columnas parejas (la izquierda igual o más alta). Los de la derecha
   llevan `col-right` (`margin-left: calc(50% + 4 mm)`). El primero de la
   derecha sube con un margen negativo igual al alto de la izquierda
   (`--col-mt`). El último de cada hoja lleva el margen que falta
   (`--col-extra`), para que lo siguiente quede debajo de la columna más
   alta. El primero de la hoja siguiente lleva el relleno de corte común.
   Un bloque no se parte.
3. Todo eso viaja como entradas de `PageBreak` con `col` (sin relleno no
   son cortes), así que se compara, se reubica y se decora con el resto.
   El espacio entre bloques es `row-gap` del tramo (sin efecto en un
   bloque que no es grilla): la paginación lo lee de ahí.
4. El orden de lectura y del cursor sigue el documento: la columna
   izquierda y después la derecha, hoja por hoja.

### Notas al pie con formato

1. **El texto es el contenido del nodo** (`(text | mathInline)*`, con
   marcas): `<sup data-footnote-id><span class="footnote-body">…</span></sup>`.
   La vista del nodo no tiene `contentDOM`: en el renglón solo se ve el
   número. El esquema 20 (`data-footnote-text`) se lee como texto plano.
2. **Se edita en el Inspector** con un editor pequeño de Tiptap
   (`FootnoteEditor.svelte`), en un solo renglón (Enter no parte la nota).
   Tiene Negrita, Cursiva, Subíndice, Superíndice y Ecuación como botones
   que no le quitan el foco, y los atajos Ctrl+B, Ctrl+I, Ctrl+, y Ctrl+..
   Cada cambio se escribe en el documento (`setFootnoteContent`), así que
   Ctrl+Z en el documento lo deshace, y el editor se pone al día. Los
   atajos de formato no llegan al atajo global de la app. Antes, Ctrl+B en
   la nota ponía negrita en el documento y la nota dejaba de estar
   seleccionada (lo encontró la revisión visual).
3. **Al pie de la hoja**, el texto es el serializado del propio esquema
   (`footnoteHtml`), con cada ecuación como `<math-span>` de MathLive
   (solo lectura). La paginación toma las notas del documento
   (`footnoteList`), ya no del DOM, y mide ese mismo HTML.

## Consecuencias

- Esquema 20 → 21 (el texto de la nota cambia de forma; el 20 se lee).
- Una ecuación de la nota pasa al pie de la hoja cuando se termina de
  escribir (al salir de su campo), como en el resto del documento.
- Pendiente: si la ecuación de una nota termina de dibujarse después de
  medir (fuentes), su alto se corrige recién en la siguiente medición.
  Las notas de un tramo a dos columnas se reservan en la hoja donde
  empieza el tramo.

## Verificación

`document-index.spec.ts`: un índice de 50 títulos se parte en dos hojas,
sin entradas en el margen de abajo. `references.spec.ts`: 40 problemas
a dos columnas en dos hojas, con columnas parejas que empiezan a la misma
altura y en orden de lectura; una nota con negrita, subíndice y ecuación
escrita desde el Inspector, con Ctrl+B propio y deshacer en el documento.
`project.spec.ts`: el esquema 21 con formato y ecuación, y el 20 que se
abre y se guarda como 21. Inspección visual de las columnas en pantalla y
en PDF, y de la nota con ecuación.
