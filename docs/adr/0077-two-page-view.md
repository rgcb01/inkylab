# ADR-0077: Vista de dos páginas

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Un libro se lee a dos páginas: par a la izquierda, impar a la derecha.
Para revisar márgenes de encuadernación, capítulos en página impar
(ADR-0034) y figuras enfrentadas hace falta ver el pliego, como la
vista «Varias páginas» de Word o el modo libro de un lector de PDF.

## Decisión

1. **Vista › Vistas › «Dos páginas»**: cubre la hoja con el pliego
   actual a la medida de la ventana. La página 1 va sola a la derecha;
   luego 2–3, 4–5… (`spreadView.svelte.ts`).
2. **Es una vista, no una edición**: cada página es una copia inerte de
   la hoja (`SpreadView.svelte`), sin reglas, manijas ni avisos; las
   ecuaciones se copian con su dibujo. El documento no cambia.
3. **Teclado**: ←/→, RePág/AvPág y Espacio cambian de pliego; Inicio y
   Fin van al primero y al último; Esc vuelve a la hoja. Clic (o Enter)
   en una página vuelve a la hoja en esa página. Una región con nombre
   y un aviso vivo con «Páginas 2 y 3 de 9».
4. No se imprime: la impresión sigue siendo la de las hojas.

## Consecuencias

- Verificado: `two-pages.spec.ts` (pliegos 1, 2–3…, teclado, clic en una
  página regresa a ella, Esc; la copia lleva las ecuaciones y no la
  regla). Revisión visual.
- Pendiente: editar dentro de la vista de dos páginas.
