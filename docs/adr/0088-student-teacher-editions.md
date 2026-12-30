# ADR-0088: Edición del alumno y del profesor; solucionario

## Estado

Aceptada (2026-12-30). Hecha. Esquema 45.

## Contexto

Un libro de ingeniería sale en dos versiones: la del alumno, sin
soluciones, y la del profesor o el solucionario aparte. En Word se llevan
dos archivos que se desincronizan: cambia un dato en un problema y el
solucionario queda mal. Las respuestas cortas ya existían (ADR-0024).

## Decisión

1. **Solución** (`problemSolution.ts`): un contenedor de bloques al final
   de un problema (el `li` de una caja de Problemas), uno por problema.
   Se escribe en la hoja con todo lo que admite el documento: ecuaciones,
   diagramas, tablas. Referencias › Problemas › Solución; desactivado
   fuera de un problema o si ya tiene.
2. **Edición** (`edition.svelte.ts`): Revisar › Publicar › Edición del
   profesor (alterna). Apagada (por omisión), es la del alumno: la
   solución no se dibuja (`display: none`) y la paginación la salta. Lo
   que se ve es lo que se imprime, y Word, LaTeX, HTML y ePub siguen la
   misma edición. Es un ajuste de la vista de este equipo, no del archivo.
   Al agregar una solución se pasa a la del profesor, con aviso.
3. **Crear solucionario** (`solutionsManual.ts`): abre un documento nuevo
   con el estilo del libro: por capítulo, «Problema 3.2», el enunciado,
   la respuesta y la solución (o «Sin solución escrita»), con el número
   del libro (ADR-0045). Se rehace cada vez; no queda unido al libro.

## Alternativas descartadas

- Una caja «Solución» (`textbookBox`): las cajas no van dentro de otras
  cajas y la de Problemas ya es una.
- Solución en el Inspector como la respuesta: no admite ecuaciones en
  bloque ni figuras.
- Guardar la edición en el archivo: el mismo libro se imprime en las dos.

## Consecuencias

- Pruebas: `teacher-edition.spec.ts` (4), `project.spec.ts` («esquema 45»).
- Pendiente: elegir la edición en el diálogo de exportar, en vez de
  seguir la de la vista.
