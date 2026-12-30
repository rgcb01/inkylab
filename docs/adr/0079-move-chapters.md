# ADR-0079: Mover capítulos enteros

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Reordenar secciones (ADR-0075) no cruza capítulos. Reorganizar un libro
(pasar el capítulo de gases antes que el de la segunda ley) pedía cortar
y pegar el capítulo completo.

## Decisión

1. **Capítulo**: su marca (`chapterStart`) y todo lo que sigue hasta la
   marca siguiente o hasta lo de fin del libro (bibliografía, respuestas,
   índices, glosario), que se queda al final (`sectionMove.ts`,
   `chapterSpan`).
2. **Navegación › Capítulos**: cada capítulo se arrastra; una línea
   arriba o abajo de otro muestra dónde cae. Alt+Mayús+↑/↓ sobre él lo
   cambia con el de al lado y el foco sigue en él.
3. **Paleta de comandos**: «Subir capítulo» / «Bajar capítulo» mueven el
   capítulo del cursor.
4. Un paso de deshacer. Los números de capítulo, figuras, ecuaciones y
   referencias se recalculan solos; los apéndices se mueven igual.
5. No cambia el archivo.

## Consecuencias

- Verificado: `chapter-move.spec.ts` (arrastrar antes y después, la
  bibliografía queda al final, deshacer; Alt+Mayús+↑/↓ con el foco en la
  lista, tope en el último; «Subir capítulo» en la paleta).
