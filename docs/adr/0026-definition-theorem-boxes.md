# ADR-0026: Cajas de Definición y Teorema

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

Un libro de ingeniería (cálculo, mecánica, termodinámica) enmarca sus
definiciones y teoremas: «Definición 3.1 (entalpía)», «Teorema 2.4 (de
Bernoulli)». El editor ya tenía cajas de Ejemplo y Problemas (ADR-0018).

## Decisión

1. **Dos tipos más de la misma caja** (`textbookBox`, `kind="definition"`
   y `kind="theorem"`). Son un contenedor de bloques comunes, como el
   Ejemplo: adentro van texto, ecuaciones, figuras y tablas.
2. **Numeradas por capítulo, cada una con su propio contador.** Así salen
   Definición 3.1, Teorema 3.1 y Ejemplo 3.1, como en la mayoría de los
   libros de ingeniería. Llevan número con o sin título y se citan con
   Referencia cruzada («Teorema 3.1»).
3. **Título opcional en el Inspector**, entre paréntesis en el
   encabezado: «Teorema 3.1 (primera ley)». El del Ejemplo sigue sin
   paréntesis («Ejemplo 3.1  Gas ideal»), como antes.
4. **Estilo.**
   - El enunciado de un Teorema va en cursiva, y lo marcado en cursiva
     adentro se ve recto (convención de los libros de matemáticas).
   - La Definición va en texto normal; el término se pone en negrita a
     mano.
   - Mismas rayas y encabezado que el Ejemplo. Sin fondo ni borde
     lateral, por la misma razón que en ADR-0018: una caja partida entre
     hojas no debe cruzar el hueco.
5. **Un solo botón «Caja» con menú** en Insertar › Libro, con Ejemplo,
   Problemas, Definición y Teorema. Cuatro botones grandes no cabían.
   - Con el menú, Insertar cabe con nombres a 1500 px.
   - A 1366 px, Libro ahora dice «Caja»; antes eran dos iconos sin
     nombre.
   - El botón se desactiva dentro de otra caja.
6. **Esquema 24 → 25.** Una versión anterior abriría estas cajas como
   Ejemplo, sin avisar.

## Consecuencias

- `textbook-boxes.spec.ts`: prueba nueva de numeración, contadores
  propios, título entre paréntesis, cursiva y referencia cruzada. Las
  pruebas existentes usan el menú.
- `project.spec.ts`: prueba nueva «esquema 25: Definición y Teorema se
  conservan».
- No hay caja de Demostración ni de Corolario. Si hacen falta, son dos
  tipos más del mismo nodo.
