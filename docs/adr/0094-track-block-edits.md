# ADR-0094: Control de cambios al editar ecuaciones, figuras y código

## Estado

Aceptada (2027-01-01). Hecha. Extiende ADR-0031 y ADR-0091.

## Contexto

Con el control de cambios activo (ADR-0031), el texto quedaba marcado como
insertado o tachado. Los bloques que no admiten esas marcas (ecuación en
bloque, imagen, diagrama, circuito, diagrama de cuerpo libre, gráfica,
cálculo y bloque de código) solo se marcaban al comparar dos versiones
(ADR-0091). Al editarlos con el control activo:
- los cambios no dejaban rastro;
- una ecuación borrada desaparecía sin más;
- en un bloque de código, el texto borrado volvía sin marca (el bloque no
  admite marcas) o fallaba el seguimiento.

## Decisión

Con el control activo, `trackChanges.ts` marca estos bloques con el mismo
atributo `blockChange` de ADR-0091, sin cambio de esquema:

1. **Editado** (datos de una ecuación o un diagrama, texto de un bloque de
   código): queda «Cambió», con el bloque de antes para rechazarlo. Las
   ediciones siguientes no crean otro cambio: se conserva el bloque de antes
   de todo. Si el bloque vuelve a ser igual a ese, deja de ser un cambio.
2. **Borrado entero**: se queda tachado («Quitado»), con el mismo id que el
   texto borrado junto con él. El cursor pasa al texto de al lado, como con el
   texto tachado. Borrar un bloque agregado por uno mismo lo quita de verdad.
3. **Insertado** (pegado, desde la cinta): queda «Agregado». Editar un bloque
   agregado o quitado no cambia su marca.
4. Las transacciones con `addToHistory: false` (ids, datos en caché) no son
   ediciones de nadie y no se marcan.
5. Lo pegado pierde la marca de bloque; un bloque tachado no se pega.
6. Un bloque de código cortado en un borrado de varios bloques pierde su
   parte borrada, sin marca: el texto de un bloque de código no admite
   marcas.

Aceptar y rechazar usan lo que ya existe (ADR-0091).

## Consecuencias

- Una vista de bloque que guarda con atributos viejos puede traer el bloque
  sin la marca que ya tenía. La marca se conserva de la versión de antes del
  paso.
- `canMarkBlock` ya no falla con nodos de texto (su `spec.attrs` no existe).
- Verificado en `track-changes.spec.ts`:
  - ecuación y código cambiados, volver al original, rechazar, deshacer y
    aceptar;
  - ecuación borrada con Retroceso y pegada;
  - forma de un diagrama movida desde el Inspector y arrastrándola.
- Pruebas de regresión: compare, comments, clipboard, math, diagram-arrange,
  project y word (133 pasan). Revisión visual.
