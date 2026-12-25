# ADR-0024: Portada, apéndices y respuestas a problemas seleccionados

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

Lo que le faltaba a un libro de texto de ingeniería en su estructura: una
portada, apéndices con letra (tablas de vapor, de propiedades) y las
respuestas a problemas seleccionados al final del libro.

## Decisión

### Portada

1. **Un contenedor al principio del documento** (`titlePage.ts`,
   Disposición › Portada, uno por documento). Se escribe en la hoja, como
   cualquier texto.
2. **Cada renglón tiene su papel por su lugar**, como en una plantilla de
   portada de Word:
   - el primero es el título;
   - el segundo, el subtítulo;
   - el tercero, el autor;
   - los demás van al pie de la portada (edición, editorial, año).

   Un renglón vacío dice en pantalla qué va ahí. Es una decoración: no se
   guarda ni se imprime. La portada también admite una imagen (logotipo)
   y una línea horizontal.
3. **Sola en su hoja, sin encabezado ni pie.** Lo que sigue empieza en la
   hoja siguiente (`pagination.ts`). Esa hoja (`SheetBox.cover`) no dibuja
   encabezado ni pie, aunque el documento los tenga. Ocupa el área de
   texto de la hoja (`--cover-height`), así que el pie de la portada queda
   abajo.
4. El Inspector explica los renglones y la quita (un paso de deshacer).

### Apéndices

1. **Un apéndice es un capítulo con `appendix`** (`data-chapter-appendix`).
   Se pone con Disposición › Apéndice nuevo, o con la casilla «Es un
   apéndice» del Inspector en un capítulo.
2. **Se cuentan aparte, con letra:** A, B, C… (`documentChapters`, que da
   el `label` de cada capítulo). Los capítulos siguen 1, 2, 3 sin
   contarlos.
3. **Todo lo que usaba el número del capítulo usa ahora ese `label`:**
   - figuras, tablas, ecuaciones y ejemplos: Figura A.1;
   - problemas: A.1;
   - el rótulo del capítulo, «Capítulo 3» o «Apéndice A», que pone una
     decoración (antes decía solo «Capítulo»);
   - el índice de contenido, que dice «Apéndice A».

### Respuestas a problemas seleccionados

1. **La respuesta se escribe en su problema, como una nota al pie**
   (`problemAnswer.ts`).
   - Con el cursor en un problema de una caja de Problemas, Referencias ›
     Respuesta pone un átomo en línea. Su texto (formato y ecuaciones en
     línea) es su contenido y se edita en el Inspector, con el mismo editor
     que las notas.
   - Hay una respuesta por problema.
2. **Junto al problema no sale.**
   - En pantalla, una etiqueta en el margen derecho dice que ese problema
     tiene respuesta; se puede pulsar para seleccionarla.
   - Al imprimir no se ve.
   - Ocupa ancho cero en el renglón, así que la paginación es la misma en
     pantalla y en papel.
3. **Salen en el bloque «Respuestas a problemas seleccionados»**
   (Referencias › Respuestas, uno por documento).
   - Van agrupadas por capítulo, con el número de su problema («1.2»),
     que se recalcula como el que pinta la caja.
   - Como un índice, el bloque no guarda lo que muestra y sigue en la hoja
     siguiente, una respuesta por parte (`INNER_UNIT_NODES`).
   - Un clic en una respuesta la selecciona en su problema.

### Cinta

Insertar ya no cabía con nombres a 1500 px: se probó con Portada y
Respuesta ahí, y los grupos Libro y Encabezado y pie quedaban solo con
iconos. Por eso Insertar queda como estaba y lo nuevo va así:

- Disposición: Apéndice nuevo, en Saltos junto a Capítulo nuevo, y
  Portada, en su grupo Libro;
- Referencias: Respuesta y Respuestas, en el grupo Problemas.

## Consecuencias

- Esquema 23 → 24. Una app anterior perdería la portada, la marca de
  apéndice y las respuestas al guardar (avisa `newerSchema`).
- `replaceInlineAtomContent` (footnote.ts) sirve a notas y respuestas.
  `FootnoteEditor` recibe su etiqueta.
- La numeración de los problemas sigue siendo por caja: dos cajas de
  Problemas en un capítulo empiezan las dos en 1, como antes. Las
  respuestas usan el mismo número.

## Verificación

`book-structure.spec.ts`:

- portada al principio, sola en su hoja y sin pie, escrita en la hoja,
  quitada y devuelta con deshacer;
- apéndice desde el Inspector y desde la cinta, con letra, problemas A.1
  e índice «Apéndice A»;
- respuestas escritas en el Inspector, en el margen y ocultas al imprimir,
  listadas por capítulo, renumeradas al agregar un problema y quitadas;
- accesibilidad (axe).

`project.spec.ts`: el esquema 24 abre y guarda la portada, el apéndice,
las respuestas y su bloque.

Inspección visual en pantalla, en PDF y de la cinta a 1280, 1366 y
1500 px.
