# ADR-0020: Notas al pie, bibliografía con citas y dos columnas

## Estado

Aceptada (2026-12-24). Primera porción hecha. ADR-0021 reemplaza dos
puntos de esta: el texto de la nota es contenido con formato (no un
atributo de texto plano) y las dos columnas se arman a mano para seguir
en la hoja siguiente.

## Contexto

Lo que le faltaba a un libro de ingeniería después de la numeración, las
cajas y los índices (ADR-0017 a 0019): notas al pie ("se toma positivo el
calor que entra"), citas a una bibliografía ("según [2]") y tramos a dos
columnas (listas de problemas cortos). Las tres comparten el mismo
criterio: lo que se escribe se guarda; los números se calculan.

## Decisión

### Pestaña Referencias

Como en Word: una pestaña nueva **Referencias** (tecla R) junta Índices,
Nota al pie, Cita, Bibliografía y Referencia cruzada. Índices y Referencia
cruzada salen de Insertar. Dos columnas va en Disposición, como en Word.

### Notas al pie

1. **Un átomo en línea `footnote`** con id estable y el texto en un
   atributo: `<sup data-footnote-id data-footnote-text>`. El texto es
   plano (hasta 1000 caracteres) y se escribe en el Inspector (sección
   "Nota al pie N"). Al insertar, la nota queda seleccionada y el foco va a
   ese campo. Un texto con formato o ecuaciones queda pendiente.
2. **Se numeran en orden en todo el documento** (1, 2, 3…), con una
   decoración que pone `data-footnote-number`. No se guarda.
3. **El texto se dibuja al pie de la hoja donde cae su número**, sobre el
   margen inferior, con una raya corta (`.page-footnotes` de
   `DocumentEditor.svelte`). Como las hojas se imprimen con su encabezado
   y pie, las notas también salen en el PDF.
4. **La paginación les reserva el alto.** `pagination.ts` busca las marcas
   en el DOM (`[data-footnote-text]`) y asigna cada una a la última unidad
   (bloque, renglón, ítem, fila) que empieza antes que ella. Mide el alto
   de cada texto en un clon con las mismas reglas de CSS y el ancho de
   texto de la hoja. `computePageLayout` resta ese alto (más la raya) del
   área de texto de la hoja. Si un renglón y sus notas no caben, pasan
   juntos a la hoja siguiente. Cada hoja (`SheetBox.footnotes`) lleva sus
   notas, y un cambio en ellas cuenta como un cambio de hojas.
5. **Accesibilidad:** las hojas son decorativas (`aria-hidden`). El lector
   de pantalla oye la nota en su número: `role="note"` con
   `aria-label="Nota 1: texto"` (`doc-noteref` solo vale en un enlace).

Defecto encontrado y evitado: insertar la nota desde la cinta con
`focus()` dejaba la selección vieja del navegador en el texto. La
siguiente medición de la paginación, que agrega un clon dentro del editor,
hacía que ProseMirror releyera esa selección y la nota dejaba de estar
seleccionada. Ahora se inserta sin devolver el foco al texto y borrando
antes la selección del navegador.

### Bibliografía y citas

1. **Un bloque `bibliography`** (uno por documento, en el primer nivel)
   con párrafos `bibEntry` de id estable. Cada referencia se escribe en la
   hoja como texto. Estilo numérico, como IEEE: se numeran [1], [2]… por
   su orden en la lista. Enter en una referencia vacía al final sale de la
   lista. Enter al principio de una referencia escrita pone una vacía
   antes y la escrita conserva su id. Si se partiera, el id quedaría en la
   vacía y las citas apuntarían a ella (lo encontró la prueba). Lleva el título "Referencias" (por CSS, no se guarda).
2. **Una cita es un átomo en línea** `<span data-cite="id">` que muestra
   el número vigente de su referencia: si la lista se reordena, la cita
   cambia sola; si la referencia se borra, dice "[?]" en rojo.
3. **Insertar cita** abre un diálogo con las referencias escritas.

### Dos columnas

1. **Un bloque `columns`** (`<div data-columns="2">`) con bloques comunes
   adentro, repartidos por CSS (`column-count: 2`, parejas, medianil de
   8 mm). El comando pone a dos columnas lo seleccionado, o inserta un
   tramo nuevo. Nunca dos columnas dentro de dos columnas. "Volver a una
   columna" (Inspector) deja el contenido donde estaba, en un paso.
2. Para la paginación, **el tramo es una sola unidad**: va entero en una
   hoja. Un tramo más alto que una hoja se sale por abajo (pendiente:
   partirlo, que pide medir las columnas por separado).
3. `insertContainer` (en `textbookBox.ts`) es el código común con las
   cajas: envolver lo seleccionado o insertar al lado del bloque del
   cursor, dentro de su contenedor (caja o columnas).

## Consecuencias

- Esquema 19 → 20, aditivo (ver `docs/FILE_FORMAT.md`).
- La paginación conoce las notas al pie solo por el DOM: no importa el
  nodo.
- Pendiente: texto de nota con formato, notas al final del capítulo,
  otros estilos de cita (autor-año), partir un tramo a dos columnas entre
  hojas, columnas de sección entera (como "sección continua" de Word).

## Verificación

`references.spec.ts` (5 pruebas): numeración y renumeración de notas,
deshacer, notas en la hoja de su número sin que el texto las pise, cita
que sigue a su referencia, salida de la bibliografía con Enter, dos
columnas que se reparten y se quitan, y axe. `project.spec.ts`: esquema
20 se abre, se muestra ("[1]", "[?]", nota al pie de la hoja) y se guarda
sin los números. Inspección visual de una hoja con las tres cosas.
