# ADR-0054: Títulos numerados

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Un libro de ingeniería numera sus secciones (3.1, 3.1.2) y las cita
(«ver la Sección 3.2»). Los títulos no llevaban número. Escribirlo a mano
se descompone al mover o agregar una sección.

## Decisión

1. Interruptor de documento **Referencias › Referencias cruzadas ›
   «Títulos numerados»** (campo `sectionNumbers` en la raíz, esquema 38).
2. El número lo calcula la misma proyección que numera figuras, tablas y
   ecuaciones (`numbering.ts`, ADR-0017). No se guarda en el texto:
   - cuenta los Título 1, 2 y 3 que están en el cuerpo o en columnas, no
     dentro de cajas ni tablas;
   - empieza de nuevo en cada capítulo y lleva su número delante (3.1,
     3.1.2); sin capítulos, 1, 1.1, 1.1.1;
   - en la hoja es un `::before` con `--heading-number`, así que el texto
     del título no cambia.
3. Cada título lleva un `id` estable (`data-heading-id`). Por eso la
   **referencia cruzada** puede apuntar a una sección («Sección 3.2») y
   sigue el número si este cambia.
4. El **índice general** muestra el número de cada título.
5. **Word**: el número va como texto delante del título, con tabulador.
   **LaTeX**: `\setcounter{secnumdepth}{3}` y `\label{sec:…}` en cada
   título; la referencia es `Sección~\ref{sec:…}`. Sin la opción,
   `secnumdepth` es 0 (los capítulos del `book` siguen numerados).

## Consecuencias

- El número de Word es texto fijo. Si se edita allá, no se renumera
  (la numeración de títulos de Word necesita listas multinivel ligadas a
  los estilos; queda pendiente).
