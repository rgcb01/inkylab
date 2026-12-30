# ADR-0073: Mover figuras flotantes y cuadros de texto

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Una figura con el texto alrededor (ADR-0040) o un cuadro de texto
(ADR-0069) va anclada al párrafo que la sigue. Moverla a otra altura
pedía cortarla y pegarla.

## Decisión

1. **Manija**: al pasar el ratón por una figura flotante o un cuadro de
   texto de primer nivel, o con él seleccionado, aparece en su esquina
   de arriba a la izquierda una manija de cuatro flechas, como el ancla
   de Word. Se arrastra; una línea muestra antes de qué bloque cae. Al
   soltar, el nodo se mueve ahí, en un paso de deshacer
   (`floatMove.ts`). La manija no es del documento: no se imprime ni se
   exporta.
2. **Teclado y cinta**: Alt+Mayús+↑/↓ lo lleva un bloque arriba o abajo.
   Lo mismo está en el menú Texto alrededor (Insertar › Imágenes) y en
   el menú del Cuadro de texto: «Subir un bloque», «Bajar un bloque».
3. Solo figuras de primer nivel (no dentro de una caja o columnas). Una
   figura en línea no lleva manija.
4. No cambia el archivo: el orden de los bloques es el ancla.

## Consecuencias

- Verificado: `float-move.spec.ts` (arrastrar el cuadro de texto al
  párrafo 4, queda a su altura, deshacer; imagen flotante con
  Alt+Mayús+↓/↑ y la cinta; una figura en línea no se mueve).
- Pendiente: mover a una posición fija en la hoja (Word «fijar en la
  página»), no ligada a un párrafo.
