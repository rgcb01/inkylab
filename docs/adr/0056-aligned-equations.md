# ADR-0056: Ecuaciones alineadas

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Las derivaciones de un libro de ingeniería van en varios renglones,
alineados en el «=». Hasta ahora había que poner una ecuación por
renglón, cada una centrada por su lado.

## Decisión

1. Una ecuación en bloque de varios renglones es el entorno `aligned` de
   amsmath: `\begin{aligned} Q &= mc\Delta T \\ &= 501.6 \end{aligned}`.
   No es un nodo nuevo: es el mismo `mathBlock`, con una sola numeración
   para todo el bloque. MathLive lo dibuja y lo edita (Ctrl+; agrega un
   renglón).
2. Comandos:
   - Matemáticas › «Ecuación alineada» inserta una con dos renglones y el
     cursor en el primer hueco;
   - Herramientas de ecuación › Renglones › «Renglón nuevo» vuelve
     alineada la ecuación actual (el primer «=» es el punto de
     alineación) o le agrega un renglón;
   - «Un solo renglón» junta los renglones.
3. **LaTeX**: el entorno va tal cual dentro de `equation` (con su
   `\label`) o de `equation*`.
4. **Word**: arreglo de ecuaciones (`m:eqArr`), un `m:e` por renglón y
   «&» como punto de alineación. `docx` no trae esa clase, así que es un
   `XmlComponent` propio con `createMathBase`.
5. **Corregido de paso**: MathLive escribe `&nbsp;` en su MathML (de
   `\ `), y el analizador de XML no lo conoce. Una ecuación con
   «501.6\ kJ» llegaba a Word como el texto del error. Ahora las entidades
   con nombre se pasan a su carácter antes de analizar.

## Consecuencias

- Una numeración por bloque, no por renglón (`align` con un número por
  renglón queda pendiente).
- LibreOffice no entiende el «&» del arreglo de ecuaciones de Word y lo
  muestra como símbolo. Word sí lo entiende.
