# ADR-0039: Libro a doble cara

## Estado

Aceptada (2026-12-28). Hecha.

## Contexto

Un libro de texto se imprime por las dos caras y se encuaderna. Para eso
hace falta lo que Word llama márgenes simétricos y LaTeX `twoside`:
- el margen del lado del lomo (medianil) más ancho;
- el número de página siempre en el borde exterior;
- cada capítulo empezando en página derecha (impar), con una hoja en
  blanco antes si hace falta;
- en el encabezado, el capítulo de esa página («Capítulo 3 · Primera
  ley») y, a menudo, otro texto en las páginas pares.

Hasta ahora todas las hojas eran iguales.

## Decisión

1. **Cinco campos nuevos en `headerFooter`** (esquema 29). Si faltan,
   el documento es de una sola cara, como antes:
   - `twoSided`: páginas pares e impares;
   - `gutter`: medianil de `none`, `small`, `medium` o `large`
     (0, 5, 10 o 15 mm; por omisión 10);
   - `chaptersOnRight`: capítulos en página impar;
   - `differentOddEven`: las páginas pares tienen encabezado y pie
     propios;
   - `even`: las celdas de las pares.

2. **Página 1 = impar = derecha.** La hoja de índice `i` (desde 0) es
   par si `i` es impar. `cellsFor(hf, band, i)` da las celdas de una
   hoja:
   - en impares, las de siempre;
   - en pares, las suyas con `differentOddEven`;
   - si no, con doble cara, las de siempre con izquierda y derecha
     intercambiadas: el número que se puso «a la derecha» queda afuera
     en las dos páginas.

3. **Medianil en pantalla.** El texto es una sola columna, así que se
   corre la hoja y no el texto:
   - el editor gana `gutter` de relleno a cada lado;
   - la hoja impar queda en su lugar, con el texto a `margen + medianil`
     de su borde izquierdo;
   - la hoja par se dibuja corrida `gutter` a la derecha, así su margen
     grande queda a la derecha.

   La regla horizontal sigue a la hoja activa.

4. **Medianil en papel:**
   - `@page :right { margin-left: G }` y `@page :left { margin-right: G }`
     (también en cada página con nombre `ink-sec-N`);
   - el área impresa es `papel − G`;
   - en un PDF real de Chromium el texto de las impares queda a 100.5 pt
     (72 + 28.35) y el de las pares a 72 pt.

5. **Capítulo en impar.** La paginación (`layoutOnce`) sabe qué unidad
   abre un capítulo. Si su hoja nueva tiene índice impar:
   - esa hoja queda en blanco (`SheetBox.blank`, sin encabezado ni pie);
   - el capítulo pasa a la siguiente, y su relleno de corte ya incluye
     la hoja en blanco.

   Al imprimir, Chromium **no** hace la página en blanco con
   `break-before: right` (lo probamos: 4 páginas en vez de 5). Por eso el
   corte lleva `blank: true` y una decoración `.page-blank-sheet`:
   - en pantalla no ocupa lugar;
   - al imprimir es un salto de papel más.

   El PDF sale con 5 páginas.

6. **Campo `{capítulo}` (`{chapter}`):**
   - da «Capítulo 3 · Primera ley», o «Apéndice A · Tablas»;
   - sin título, solo «Capítulo 3»;
   - antes del primer capítulo queda vacío.

   Cada `SheetBox` lleva su `chapter`, que se toma de la sección donde
   empieza la hoja. «Encabezado con el capítulo» lo pone en la celda
   derecha (afuera en las impares; con doble cara, a la izquierda en las
   pares). Con pares propias también lo pone a la izquierda de las
   pares.

7. **Pares e impares diferentes.** Al encenderlo la primera vez, las
   pares empiezan como se veían hasta entonces (con doble cara, ya
   intercambiadas). Apagarlo no borra lo escrito.

8. **Dónde se controla:**
   - en Disposición › Configurar página › Imprenta: Páginas pares e
     impares, el medianil (Sin medianil, 5, 10 o 15 mm), Capítulos en
     página impar, Pares e impares diferentes y Encabezado con el
     capítulo;
   - en el Inspector, sección Encabezado y pie › Imprenta, con las celdas
     de las pares;
   - también en la paleta de comandos.

9. **Exportar:**
   - **Word:**
     - `multiplePages: MIRROR_MARGINS` y `gutter` en los márgenes;
     - `evenAndOddHeaderAndFooters` con el encabezado `even`;
     - `{capítulo}` es un campo `STYLEREF "Chapter"`. Los capítulos
       llevan un estilo propio «Chapter», basado en Título 1 y con nivel
       de esquema 1, para que el campo no tome cualquier título;
     - con capítulos en impar, cada capítulo abre una sección de tipo
       `oddPage`;
     - al importar un `.docx`, «Chapter» vuelve a ser título 1, como
       antes.
   - **LaTeX:**
     - `twoside` con `openright` u `openany`;
     - `bindingoffset` en `geometry`;
     - `\fancyhead[LO,…]` / `[LE,…]` para impares y pares;
     - `{capítulo}` es `\leftmark` con un `\chaptermark` sin mayúsculas;
     - `\cleardoublepage` redefinido para que la hoja en blanco vaya sin
       encabezado ni pie. No usa el paquete `emptypage`, que no todas
       las instalaciones tienen.

     Compilado con pdfLaTeX: 5 páginas, las mismas que la app. La
     primera página de cada capítulo sigue la costumbre de LaTeX: sin
     encabezado y con el número al centro.

## Corrección de paso

Al imprimir, Chromium corta el papel en px enteros hacia arriba: un A4
mide 1123 px, no 1122.52. Las hojas iban en el alto exacto, así que el
encabezado y el pie subían 0.75 pt cada dos páginas. En un libro de 300
páginas eran más de 100 pt. Ahora cada hoja impresa va en `--print-top`,
la suma de los altos redondeados hacia arriba. Con eso el pie queda en
el mismo lugar en las 8 páginas medidas (`pdftotext -bbox`). La medición
se hizo con A4; con Carta (1056 px exactos) no hay redondeo.

## Consecuencias

- Hojas en blanco y medianil solo cambian la vista y el papel, no el
  contenido: apagarlos devuelve la paginación de antes.
- En pantalla, las hojas pares quedan corridas respecto de las impares
  (en zigzag), como en una vista de pliegos.
- El campo `{capítulo}` en Word depende del estilo «Chapter». Si alguien
  le cambia el estilo a un capítulo en Word, deja de verse.
- Pruebas:
  - `print-two-sided.spec.ts` (4), con el conteo de páginas del PDF real;
  - `word.spec.ts` y `latex.spec.ts`, una cada una;
  - `project.spec.ts`: esquema 29 se conserva y un archivo 28 abre a una
    cara;
  - `print.spec.ts`: posiciones de hoja en px enteros.
