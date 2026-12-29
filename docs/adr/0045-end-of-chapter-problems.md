# ADR-0045: Ejercicios de fin de capítulo

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

La caja de Problemas (ADR-0018) numeraba cada lista por su cuenta, con
un contador de CSS. En un libro, los problemas del final del capítulo
suelen ir en varios grupos con subtítulo («Sección 3.1», «Sección 3.2»),
y la numeración sigue de un grupo al otro (3.1 … 3.12, 3.13 …). Al
cortar la lista con un subtítulo, la numeración volvía a 1. Tampoco había
manera de marcar la dificultad de cada problema, cosa que traen casi
todos los libros de ingeniería.

## Decisión

1. **Una sola fuente del número** (`problems.ts`, `problemInfos`). Un
   problema es un renglón de una lista numerada que está directamente en
   una caja de Problemas. Su número es el del capítulo (o la letra del
   apéndice) más su lugar **en todo el capítulo**: sigue entre listas y
   entre cajas, y vuelve a 1 en el capítulo siguiente. La hoja (por
   decoración), las respuestas (ADR-0024), Word y LaTeX toman el número
   de ahí. Ya no hay contador de CSS.
2. **Dificultad** en el renglón: `data-difficulty` de 0 a 3. Si falta o
   es 0, no lleva marca. Se dibuja con estrellas debajo del número (★,
   ★★, ★★★), en el espacio del número, para que el enunciado no pierda
   ancho.
3. **Inspector**: con el cursor en un problema aparece la sección
   «Problema 3.4», con «Dificultad»: Sin marcar, Básico, Intermedio o
   Avanzado. Cambiarla es un paso de deshacer. La respuesta sigue en
   Referencias › Problemas › Respuesta.
4. **Exportar**:
   - **Word**: número en negrita, estrellas, una tabulación y sangría
     francesa, en lugar de la numeración de lista de Word, que no sabe
     seguir entre listas.
   - **LaTeX**: `\item[\textbf{3.4}\,$^{\star\star}$]`.
5. **Esquema 36** (junto con ADR-0046). Un archivo anterior no trae
   dificultad y se lee igual.

## Consecuencias

- Una lista numerada dentro de un problema (incisos a, b, c) no cuenta
  como problema.
- Verificado:
  - `problems.spec.ts`: numeración seguida entre listas y cajas, reinicio
    por capítulo, estrellas, Inspector y deshacer, número en la lista de
    respuestas, axe;
  - `textbook-boxes.spec.ts` actualizado;
  - Word (XML y LibreOffice) y LaTeX (pdfLaTeX);
  - esquema 36 en `project.spec.ts`;
  - captura.
- Pendiente: incisos con letra (a, b, c) como subproblemas; problemas
  marcados como «con computadora».
