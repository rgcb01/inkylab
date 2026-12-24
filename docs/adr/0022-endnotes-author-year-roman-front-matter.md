# ADR-0022: Notas al final del capítulo, citas autor-año y principio del libro en romanos

## Estado

Aceptada (2026-12-24). Hecha.

## Contexto

Después de ADR-0020 y ADR-0021 faltaban tres cosas comunes en un libro de
texto: juntar las notas al final de cada capítulo en vez de ponerlas al pie
de la hoja, citar con autor y año en vez de [1], y numerar las primeras
páginas (portada, prólogo, contenido) en romanos, con el capítulo 1
empezando en la página 1.

## Decisión

### Notas al final del capítulo

1. **Un bloque que el autor pone** (Referencias › Notas al final,
   `chapterNotes.ts`). No es un ajuste escondido: queda en la hoja, en el
   lugar elegido, bajo el título «Notas». Hay uno por capítulo como
   máximo; sin capítulos, el documento entero cuenta como uno. Va solo en
   el primer nivel.
2. **Mientras está, cambia las notas de su capítulo:** se numeran desde 1
   dentro del capítulo y su texto sale en el bloque, no al pie de la hoja.
   Las notas de los capítulos sin bloque siguen al pie, numeradas en orden
   en todo el documento (`footnoteInfos` en `footnote.ts`, la única
   fuente de números; la paginación toma de ahí solo las del pie).
3. **Como un índice,** el bloque no guarda lo que muestra
   (`<div data-chapter-notes data-notes-id>`): se rehace con cada cambio.
   Cada nota es una parte que se mide sola (`data-page-unit`,
   `INNER_UNIT_NODES`, ADR-0021), así que una lista larga sigue en la hoja
   siguiente. Un clic en una nota la selecciona en el texto y la abre en
   el Inspector para editarla.

### Citas autor-año

1. **El estilo es de la bibliografía** (`citationStyle`, se elige en el
   Inspector con el cursor en ella): «Numérico [1]» (el de siempre) o
   «Autor-año». En el archivo queda como `data-citation-style="author-year"`
   (sin el atributo, numérico).
2. **Autores y año se leen de lo escrito** (`authorYear` en
   `references.ts`). No hay campos aparte: la referencia se sigue
   escribiendo como texto. Cada «Apellido, I.» antes del año es un autor;
   si no hay ninguno, cuenta lo que va hasta la primera coma. El año es el
   primero entre 1500 y 2099. Uno o dos autores van con su apellido
   («Çengel y Boles»); tres o más, «et al.»; sin año, «s. f.». Dos
   referencias con los mismos autores y año se distinguen con a, b…, en el
   orden de la lista. El Inspector lo explica junto al estilo.
3. **Cada cita puede llevar el autor en el texto** (`narrative`,
   `data-cite-narrative`): «Çengel y Boles (2015)» en vez de «(Çengel y
   Boles, 2015)». Se elige al insertar (casilla del diálogo) o después,
   seleccionando la cita (Inspector). En el estilo numérico no cambia nada
   y la casilla está deshabilitada, con la explicación.
4. En autor-año la lista pierde los números y lleva sangría francesa.
   La lista no se reordena sola: queda en el orden en que se escribió.

### Principio del libro en romanos

1. **Un ajuste del documento** (`headerFooter.frontMatterRoman`), junto a
   los números de página: Insertar › Número de página › Principio en
   romanos, y una casilla en Encabezado y pie de página del Inspector.
   Solo se habilita si el documento tiene capítulos, porque sin ellos no
   hay principio que numerar aparte.
2. **Las hojas antes del primer capítulo** (`SheetBox.front`, lo marca la
   paginación) se numeran i, ii, iii…, y la primera hoja del capítulo 1
   vuelve a 1 (`pageLabels` en `headerFooter.ts`). `{páginas}` cuenta
   solo las de números arábigos.
3. **El índice usa los mismos números:** cada hoja lleva el suyo en
   `data-page-label`, y el índice lo lee de ahí. La impresión los muestra
   igual, porque el encabezado y el pie se dibujan en la hoja.

## Consecuencias

- Esquema 21 → 22: un archivo con notas al final, autor-año o romanos
  abierto por una app anterior los perdería al guardar (avisa
  `newerSchema`).
- Leer autores del texto puede equivocarse con apellidos en minúscula
  («de la Fuente») o con nombres de institución. La cita muestra siempre
  lo que leyó, a la vista, y el Inspector explica la regla.
- La barra de estado sigue contando hojas físicas («Página 2 de 2»).

## Verificación

`references.spec.ts`:

- notas al final con su lista, numeradas desde 1, editadas con un clic;
  otro capítulo sin bloque sigue con notas al pie;
- una lista de 30 notas que sigue en la hoja siguiente;
- citas autor-año con et al., a/b, s. f., autor en el texto desde el
  diálogo y el Inspector, y la vuelta al estilo numérico;
- romanos en el pie y en el índice, deshabilitado sin capítulos.

`project.spec.ts`: el esquema 22 abre y guarda los tres.

Inspección visual en pantalla y en PDF.
