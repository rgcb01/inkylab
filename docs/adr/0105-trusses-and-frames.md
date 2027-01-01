# ADR-0105: Armaduras y marcos

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

El capítulo de estructuras de estática (armaduras, marcos, cables) es
de los que más figuras tienen. Hasta ahora una armadura se armaba a mano:
una línea por barra, un nudo por nudo y cada letra aparte.

## Decisión

1. **Biblioteca** `diagramLibraries/trusses.ts`, 6 figuras, solo dibujo:
   - armaduras **Pratt** y **Howe** de cuatro paneles, con montantes. En
     la Pratt las diagonales bajan hacia el centro; en la Howe, suben;
   - armadura **Warren**: triángulos sin montantes;
   - **armadura de techo** (tipo Howe): pares inclinados hasta la
     cumbrera;
   - **marco en A**: dos piezas articuladas en C, con un travesaño DE;
   - **cable con cargas**: tramos rectos entre las tres cargas colgadas,
     anclado en dos muros.

   Las armaduras traen su apoyo articulado a la izquierda y de rodillos a
   la derecha. Se definen por nudos y barras (`TrussGeometry`).
2. **Determinadas**: cada armadura es simple, m = 2j − 3, como las que se
   resuelven en los libros por nudos o por secciones.
3. **Letra en cada nudo** (A, B, C…), editable como cualquier rótulo.
   Cada nudo es un punto de conexión, para colgarle una fuerza.
4. **Rótulo con lado fijo**: `labelSlots` acepta `side` (arriba, abajo,
   izquierda, derecha). Sin él, el rótulo se alejaba del centro del
   símbolo, y en una armadura ancha la letra de un nudo de arriba quedaba
   de lado, encima de una barra. El lado está en el marco de la figura y
   gira y se voltea con ella (`sideDirection`).
5. **Al final de la galería Estática** (ADR-0099). El buscador también
   encuentra por disciplina: «Armaduras y marcos».

## Consecuencias

- La galería Estática pasa a 32 figuras; se compacta en «Más».
- Pruebas en `diagram-trusses.spec.ts`:
  - la galería;
  - un punto de conexión por nudo;
  - m = 2j − 3 sin barras repetidas;
  - el sentido de las diagonales de la Pratt y de la Howe;
  - cada letra arriba o abajo de su nudo, también girada 180°;
  - los tramos del cable cada vez más empinados;
  - axe.

  Revisión visual.
- Pendiente:
  - elegir el número de paneles (hoy cuatro);
  - calcular las fuerzas en las barras. Eso es cálculo: va después
    (ADR-0016).
