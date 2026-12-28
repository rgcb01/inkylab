# ADR-0040: Figura con el texto alrededor

## Estado

Aceptada (2026-12-28). Hecha.

## Contexto

En un libro de ingeniería, una figura chica (un volumen de control, una
viga, un nudo) rara vez ocupa todo el ancho. Va a un lado y el texto
corre junto a ella. Word lo llama «ajuste del texto: cuadrado» y LaTeX
lo hace con `wrapfigure`.

Hasta ahora una imagen o un diagrama era siempre un bloque centrado, con
el texto arriba y abajo.

## Decisión

1. **Atributo `wrap`** en la imagen (`portableImage`) y el diagrama
   (`diagram`). Vale `none`, `left` o `right` y se guarda como
   `data-ink-wrap` en `<figure data-ink-figure>` o en `<div data-diagram>`.
   Sin el atributo, la figura va en línea, como antes (esquema 30).
   Circuitos, cuerpos libres y gráficas siguen en línea por ahora.
2. **En la hoja, CSS `float`.**
   - La figura flota con 5 mm de aire hacia el texto.
   - Una imagen flotante mide el % de la columna que ya tenía.
   - Un diagrama flotante mide lo que su lienzo (o la columna, si no
     cabe).
   - La página es `flow-root`. Capítulo, página nueva, salto de página y
     portada hacen `clear: both`: nada empieza al lado de una figura de
     antes.
   - Las manijas de una imagen flotante mueven un solo lado. Centrada,
     una esquina mueve los dos lados.
3. **Paginación.** Una figura flotante es una unidad como cualquier
   bloque y no se parte. Si no cabe en la hoja, el relleno que la baja no
   puede ir dentro de la figura: bajaría la figura, pero no el texto que
   corre a su lado. Va en un **espaciador** en el flujo, justo antes
   (`page-float-spacer`, un widget como la cabecera repetida de una
   tabla). Así la figura y su texto pasan juntos a la hoja siguiente. Al
   imprimir, el espaciador es el salto de papel (`break-before: page`) y
   mide el margen superior.
4. **Cinta e Inspector.**
   - Comandos `figure.wrap.none|left|right`: En línea con el texto,
     Figura a la izquierda, Figura a la derecha.
   - Están en Insertar › Imágenes › Texto alrededor (para la imagen
     seleccionada o el diagrama activo) y en el Inspector («Texto
     alrededor», en la imagen y en el lienzo del diagrama).
   - No van en la pestaña Diagrama: un botón más reacomoda sus grupos
     y Edición pierde los nombres de sus botones.
   - Sin una imagen o un diagrama seleccionados están deshabilitados.
5. **Exportar.**
   - **Word:** imagen y pie van en una tabla flotante de una celda, sin
     bordes (`w:tblpPr`), anclada al margen izquierdo o derecho, a 5 mm
     del texto. Una tabla y no un `ImageRun` flotante porque así el pie
     viaja con la imagen.
   - **LaTeX:** `\begin{wrapfigure}{l|r}{W\linewidth}` con el paquete
     `wrapfig`, solo si alguna figura flota.

## Consecuencias

- Un archivo del esquema 29 abre igual: todas sus figuras van en línea.
- Una versión anterior perdería `data-ink-wrap` al guardar y dejaría la
  figura en línea.
- Verificado:
  - `figure-wrap.spec.ts`: cinta, Inspector, diagrama, paginación con
    PDF, Word y LaTeX;
  - el `.docx` abierto en LibreOffice, con el texto alrededor de la
    tabla;
  - el `.tex` compilado con pdfLaTeX y `wrapfig`.
- Pendiente:
  - figuras flotantes en circuitos, cuerpos libres y gráficas;
  - una figura más alta que el espacio que le queda junto a un párrafo
    corto sigue al lado de los párrafos siguientes. Así lo hacen también
    Word y LaTeX.
