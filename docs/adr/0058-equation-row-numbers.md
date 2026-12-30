# ADR-0058: Un número por renglón en la ecuación alineada

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

La ecuación alineada (ADR-0056) llevaba un solo número. Un libro de
ingeniería numera a menudo cada paso de una deducción —(3.4), (3.5),
(3.6)— y cita el paso exacto («de (3.5)…»). Es el `align` de LaTeX.

## Decisión

1. Interruptor **«Un número por renglón»**: en Herramientas de ecuación ›
   Renglones y en el Inspector (Numeración). Guarda `numberRows` en el
   bloque (`data-number-rows`). Si la ecuación no estaba numerada, la
   numera.
2. **Numeración**: cada renglón es una entrada propia con id
   `<id>#<renglón>`. El id del bloque queda como alias del primer
   renglón, así una referencia hecha antes sigue funcionando. El diálogo
   de referencia cruzada ofrece cada renglón y oculta el alias.
3. **Hoja**: los números van a la derecha, cada uno a la altura de su
   renglón. Se miden los renglones en el dibujo de MathLive y se vuelven a
   medir al escribir y al cambiar el tamaño.
4. **Word**: un párrafo por renglón. Lleva un tabulador derecho al centro
   para el miembro izquierdo, el miembro derecho y un tabulador derecho al
   margen para el número. Así no hace falta `m:eqArr` con números, que
   Word no tiene.
5. **LaTeX**: `align` con `\label{eq:<id>-r<n>}` en cada renglón; la
   referencia usa `\eqref`.

## Consecuencias

- Pasa al esquema 39 (`data-number-rows`). Sin el atributo, como antes.
- En Word el renglón ya no es un arreglo de ecuaciones: alinear a mano
  después en Word es por tabuladores, no por `&`.
- Verificado: centros de los números a ±2 px de su renglón; Word y LaTeX
  en pruebas; captura revisada.
