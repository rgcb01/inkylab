# ADR-0055: Tablas de libro

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Las tablas de un libro técnico no llevan cuadrícula: llevan una línea
gruesa arriba, una fina bajo los títulos y una gruesa abajo (el estilo
de `booktabs`). También necesitan anchos de columna y algún sombreado.
El ancho se podía arrastrar (Tiptap, `colwidth`), pero no llegaba a Word
ni a LaTeX. LaTeX además recibía siempre una cuadrícula, aunque la hoja
no la mostrara.

## Decisión

1. **Estilo de tabla** (`data-table-style` en la tabla), en
   Herramientas de tabla › Estilo:
   - «Con renglones» (el de siempre, sin atributo): líneas gruesas arriba
     y abajo y finas entre renglones;
   - «Cuadrícula» (`grid`): todas las líneas;
   - «De libro» (`book`): arriba, bajo los títulos y abajo; nada más.
2. **Sombreado de celda** (`data-cell-bg`): gris, azul, ámbar o verde
   claros, o ninguno. Son tonos fijos de papel: se leen igual impresos.
3. **Ancho de columna**: el que se arrastra en la hoja. Se exporta:
   - Word: `w:gridCol` en twips (1 px = 15 twips) y tabla fija; si no
     cabe en el ancho del texto, se reduce en proporción;
   - LaTeX: columnas `p{…\linewidth}` proporcionales.
4. **LaTeX**: «Con renglones» y «De libro» usan `booktabs` (`\toprule`,
   `\midrule`, `\bottomrule`); «Cuadrícula» sigue con `|` y `\hline`. El
   sombreado usa `colortbl` (`\cellcolor`).
5. Las líneas de la tabla eran un borde izquierdo transparente en cada
   celda, y eso dejaba huecos en las reglas en cada unión de columnas.
   Ahora la guía de columnas al pasar el ratón es una sombra interior.
6. El estilo es un paso de Deshacer propio (`closeHistory`).

## Consecuencias

- Una tabla «Con renglones» ya no sale a LaTeX como cuadrícula: sale con
  `booktabs`, igual que en la hoja (cambio visible en documentos viejos).
