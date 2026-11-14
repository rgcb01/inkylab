---
name: document-editor-engine
description: Usar al diseñar o implementar el motor de edición de documentos — modelo de documento, paginación, selección, cursores, undo/redo, inserción/borrado de contenido mixto (texto, fórmulas, diagramas). Aplica a cualquier cambio que toque el núcleo de edición, no solo a la UI.
---

# Document Editor Engine

Esta skill cubre el núcleo de edición de documentos: la estructura de datos del
documento y las operaciones que lo transforman de forma consistente. Es el motor
que hace posible escribir, seleccionar, paginar y deshacer cambios sin corromper
el contenido ni perder precisión científica.

## Modelo de documento

- El documento es un árbol/lista de bloques (texto, fórmula, diagrama, tabla,
  imagen) con identidad estable: cada bloque tiene un id que sobrevive a ediciones,
  reordenamientos y a guardar/cargar.
- Nunca mutar el modelo directamente desde la capa de renderizado. Toda mutación
  pasa por comandos explícitos (ver Undo/redo) para poder deshacerla y para que
  [[local-first-architecture]] pueda serializarla de forma determinista.
- El modelo de datos es independiente del motor de renderizado: debe poder probarse
  (ver [[engineering-qa]]) sin levantar UI.

## Paginación

- La paginación es una proyección del modelo de documento sobre un tamaño de
  página, no parte del modelo mismo. Cambiar el tamaño de página o el zoom nunca
  debe mutar el contenido.
- Debe ser reproducible: el mismo documento con el mismo tamaño de página produce
  siempre el mismo corte de páginas (determinismo necesario para exportar a PDF e
  imprimir de forma idéntica a lo mostrado en pantalla).
- Soportar elementos que no deben partirse entre páginas (tablas pequeñas,
  fórmulas, diagramas) mediante reglas de "keep together" explícitas.

## Selección y cursores

- La selección se modela como un rango lógico sobre el documento (ids de bloque +
  offsets), nunca como coordenadas de píxel. Las coordenadas de píxel son solo una
  proyección para hit-testing.
- Selección multi-bloque (texto + fórmula + diagrama en la misma operación) debe
  resolverse a una operación válida o rechazarse explícitamente; nunca a un estado
  ambiguo.
- El cursor y la selección se restauran correctamente después de cada undo/redo.

## Undo/redo

- Usar el patrón de comandos (command pattern): cada operación de usuario se
  representa como un comando con `do`/`undo` explícitos, no como snapshots
  completos del documento salvo cuando el costo de un comando granular sea mayor
  que snapshotear (evaluar caso por caso, ver [[performance-engineering]]).
- Los comandos deben poder agruparse (coalescing) para operaciones continuas como
  escribir texto letra por letra, de forma que un undo deshaga "la palabra", no
  "la letra".
- Todo comando que afecte precisión numérica o unidades debe ser reversible sin
  pérdida (ver [[scientific-computing]]): no redondear al deshacer.

## Checklist antes de dar por terminada una feature del motor

1. ¿La operación es un comando reversible, o se documentó explícitamente por qué
   no lo es?
2. ¿La paginación sigue siendo determinista tras el cambio?
3. ¿La selección y el cursor se recomponen correctamente tras undo/redo?
4. ¿Hay una prueba que ejercite el modelo de datos sin UI? (ver [[engineering-qa]])
5. ¿El cambio es incremental y no rompe documentos ya guardados? (ver
   [[milestone-workflow]])
