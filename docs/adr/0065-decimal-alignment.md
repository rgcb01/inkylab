# ADR-0065: Alinear al punto decimal en tablas

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Una tabla de resultados (12.5, 0.034, 1250) se lee mal alineada a la
izquierda. En un libro de ingeniería las cifras van alineadas en el
punto.

## Decisión

1. Herramientas de tabla › Estilo › «Alinear al punto decimal» (botón
   que se queda marcado). Alterna la columna de la selección, en un paso
   de deshacer.
   - El renglón de títulos no cambia.
   - Se guarda como `data-decimal-align` en cada celda del cuerpo
     (esquema 40).
2. **En la hoja**: la celda va a la derecha, con cifras del mismo ancho
   (`tabular-nums`). `decimalAlign.ts` mide la parte decimal de cada
   celda (separador `.` o `,`) y le pone a la derecha el relleno que le
   falta para igualar la más larga de su columna. Un entero se alinea
   como si su punto estuviera después de su última cifra. El relleno es
   una decoración y no entra al documento.
3. **Word**: un tabulador decimal (`w:tab w:val="decimal"`) en el
   párrafo de cada celda, donde cabe la parte decimal más larga, sin
   carácter de tabulación. En una celda, Word alinea el texto al
   tabulador decimal por sí solo. Con un tabulador delante, LibreOffice
   bajaba el número un renglón.
4. **LaTeX**: columna `r` (o `p{…}` con `\hfill`). A cada celda se le
   agrega `\phantom{…}` con las cifras (y el punto) que le faltan. Las
   cifras de la fuente miden lo mismo. No usa siunitx, que exige números
   puros en la celda.

## Consecuencias

- Esquema 40.
- Verificado: `decimal-align.spec.ts`. Los puntos quedan a menos de 1.5
  px de diferencia en la hoja. La alineación se ve en la hoja, en el PDF
  de pdfLaTeX y en el .docx abierto en LibreOffice.
