# ADR-0060: Subfiguras (a), (b), (c)

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Un libro de ingeniería pone a menudo vistas de una pieza o casos de una
gráfica lado a lado bajo un solo número: «Figura 3.2: (a) vista
superior, (b) vista lateral». Se citan por separado («Figura 3.2b»).
Hasta ahora cada figura llevaba su propio número.

## Decisión

1. **Nodo `figureGroup`**: un contenedor con dos a cuatro figuras
   (imagen, diagrama, gráfica, circuito o cuerpo libre) y el pie del
   conjunto. Las figuras de adentro se guardan tal cual, con su id y su
   pie. Dentro del grupo nada flota (ADR-0040).
2. **Comandos** en Insertar › Imágenes › Subfiguras:
   - «Agrupar en subfiguras» toma las figuras seguidas de la selección,
     o la seleccionada y las que la siguen sin nada en medio;
   - «Separar subfiguras» las devuelve sueltas.
   Cada uno es un paso de deshacer.
3. **Numeración**: el grupo es una figura, siempre numerada. Cada figura
   de adentro es ese número con su letra («3.2b»); en la hoja su pie
   empieza con «(b)». Las subfiguras no van al índice de figuras.
4. **Inspector**: con una subfigura seleccionada se editan su pie y el
   del conjunto.
5. **Hoja**: lado a lado (flex), alineadas abajo, y el pie del conjunto
   en su propio renglón.
6. **Word**: una tabla sin bordes, de ancho fijo, con una celda por
   figura del ancho que tiene en la hoja. Cada figura lleva su imagen y su
   «(a) pie». Debajo va el pie del conjunto.
7. **LaTeX**: `figure` con una `subfigure` por figura (paquete
   `subcaption`), con `\caption` y `\label` propios; `\ref` a una
   subfigura da «3.2b».

## Consecuencias

- Pasa al esquema 39 (`data-figure-group`). Una versión anterior no lo
  reconoce.
- Una figura flotante que se agrupa deja de flotar.
- Verificado: pruebas de hoja, referencia, Word y LaTeX. La captura de la
  hoja, el PDF de pdfLaTeX y el Word en LibreOffice se ven iguales.
