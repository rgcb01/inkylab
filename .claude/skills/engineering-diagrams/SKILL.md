---
name: engineering-diagrams
description: Usar al crear o editar diagramas técnicos dentro del documento (esquemas, planos, diagramas de flujo técnico, objetos geométricos/semánticos). Cubre el modelo de objetos de diagrama, su edición precisa y su relación con el resto del documento.
---

# Engineering Diagrams

Esta skill cubre los diagramas técnicos embebidos en el documento: no son
imágenes estáticas, son objetos semánticos editables con propiedades, relaciones
y, cuando aplica, vínculos a valores calculados del documento (ver
[[scientific-computing]]).

## Objetos semánticos, no dibujos

- Cada elemento de un diagrama (línea, cota, símbolo, bloque, conector) es un
  objeto con tipo y propiedades explícitas, no solo trazos vectoriales sueltos.
  Esto permite editar por propiedades (p. ej. cambiar la longitud de una cota) en
  vez de redibujar a mano.
- Las relaciones entre objetos (conectado-a, paralelo-a, restringido-por) se
  modelan explícitamente para que mover un objeto actualice correctamente a los
  que dependen de él (comportamiento tipo Fusion 360, no tipo editor de imágenes).
- Cuando un diagrama representa una cantidad física (cota, ángulo, fuerza), su
  valor mostrado proviene del modelo de datos (con unidad, ver
  [[scientific-computing]]), nunca de un texto suelto escrito a mano.

## Edición precisa

- Herramientas de dibujo con snapping a: grilla, otros objetos, ángulos notables
  (0/45/90°) y puntos de anclaje definidos por el propio objeto.
- Toda transformación (mover, rotar, escalar) debe tener entrada numérica exacta
  además de arrastre con el mouse (campo de valor, no solo gesto).
- Las operaciones de edición de diagramas son comandos reversibles, consistentes
  con el sistema de undo/redo del documento (ver [[document-editor-engine]]).

## Integración con el documento

- Un diagrama vive dentro del flujo del documento como un bloque más: se pagina,
  se selecciona y se deshace igual que el resto del contenido.
- Si un diagrama referencia una variable o resultado calculado en otra parte del
  documento, ese vínculo debe ser explícito y debe invalidarse/recalcularse
  cuando la fuente cambia (nunca quedar desincronizado silenciosamente).

## Checklist antes de dar por terminada una feature de diagramas

1. ¿Cada elemento nuevo es un objeto con propiedades, no un trazo suelto?
2. ¿Las relaciones entre objetos (conexión, restricción) se actualizan al mover
   uno de ellos?
3. ¿Hay snapping a grilla/objetos/ángulos y entrada numérica exacta?
4. ¿La edición pasa por el sistema de comandos/undo del documento?
5. ¿Los valores físicos mostrados en el diagrama vienen del modelo de datos con
   su unidad, no de texto hardcodeado?
