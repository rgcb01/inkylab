# ADR-0085: Comparar dos versiones

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Un coautor o revisor corrige una copia sin control de cambios. Ver qué
cambió pedía leer las dos lado a lado (Word: Revisar › Comparar).

## Decisión

1. **Revisar › Comparar** (cambios): se elige otro `.engnb`. El documento
   abierto es el original; las diferencias quedan como cambios marcados
   (ADR-0031), con la otra versión como autor. Un paso de deshacer.
2. Algoritmo (`compareDocs.ts`, función pura): diferencia de Myers entre
   los bloques; en cada hueco se emparejan los del mismo tipo y se
   comparan por dentro (listas, tablas, cajas: recursivo); en párrafos y
   títulos, palabra por palabra (palabras, espacios y signos por
   separado; el formato cuenta). Lo que sobra se marca entero.
3. Lo que no admite marca (ecuación en bloque, diagrama, imagen, código):
   si cambió se toma el de la otra versión y el aviso dice cuántos.
   Desde ADR-0091 llevan un cambio de bloque que se acepta o rechaza; el
   aviso queda para lo que no admite ninguno.
4. Si el documento tiene cambios marcados sin resolver, pide resolverlos
   antes. Los de la otra versión se toman como aceptados.
5. Aceptar o rechazar todo el texto de párrafos enteros quita los
   párrafos, no deja renglones vacíos (`resolveChanges`); también al
   rechazar un párrafo escrito con control de cambios.
6. Atributos de bloque (alineación, estilo) se toman de la otra versión
   sin marca.

## Consecuencias

- Aceptar todos da la otra versión; rechazar todos, la de antes (salvo
  lo del punto 3).
- Verificado: `compare.spec.ts` (palabra por palabra, signos, párrafo
  quitado y agregado, autor, aceptar, deshacer, rechazar sin huecos;
  igual; con cambios pendientes; ecuación cambiada con aviso) y
  `track-changes.spec.ts` sigue pasando. Revisión visual.
