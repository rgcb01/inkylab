# ADR-0066: Referencia a página

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Un libro dice «ver la página 12». Si el número se escribe a mano, queda
mal en cuanto se mueve una hoja.

## Decisión

1. **Dónde**: Referencias › Referencia cruzada. El diálogo tiene una
   opción nueva, «Insertar»: «El número (Figura 3.2)» o «El número de
   página». Con «El número de página» la lista agrega los títulos que
   tienen identificador («Título 1: Energía»).
2. **En el archivo**: la misma referencia cruzada (`data-xref`) con el
   atributo `data-xref-page` (vacío; cuenta que esté). Esquema 41.
3. **En la hoja**: el plugin `pageRef.ts` mide en qué hoja quedó el
   destino (`documentIndex.pageOf`, la misma hoja que muestra el índice)
   y pone el número en una decoración (`--xref-page`). Vuelve a medir
   cuando la paginación cambia. Si el destino ya no existe, la
   referencia sale rota, como las otras.
4. **Word**: campo `PAGEREF` al marcador `_ink…` del destino
   (ADR-0062), con vínculo, y ya con la hoja escrita.
5. **LaTeX**: `\pageref{…}` a la etiqueta del destino. Un título citado
   por página lleva su `\label{sec:…}` aunque no esté numerado.

## Consecuencias

- Verificado: `page-ref.spec.ts` (la hoja del título; sigue al título
  cuando se borra texto antes; deshacer; Word y LaTeX).
- `pageRefIds.ts` está aparte para no hacer un ciclo de importaciones
  con `numbering.ts`.
