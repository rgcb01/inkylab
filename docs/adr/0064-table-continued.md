# ADR-0064: «Tabla 3.1 (continuación)» al cruzar de hoja

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Una tabla larga ya se partía entre hojas, y el renglón de títulos se
repetía arriba de la parte que sigue (M05). Faltaba decir de qué tabla
es esa parte, como en cualquier libro: «Tabla 3.1 (continuación)».

## Decisión

1. **En la hoja**: si la tabla está numerada (tiene pie) y tiene
   renglón de títulos, el clon de los títulos que pone la paginación
   lleva arriba «Tabla 3.1 (continuación)», centrado y en cursiva.
   - La paginación cuenta su alto (`TABLE_CONTINUED_PX`), así que no se
     enciman renglones ni se sale de la hoja.
   - Es una decoración, no contenido: no se selecciona, no se guarda y no
     cambia el esquema.
2. **LaTeX**: esa tabla sale como `longtable`, con `\endfirsthead` y
   `\endhead`. En la parte que sigue van «Tabla 3.1 (continuación)» y los
   títulos otra vez.
3. **Word**: el renglón de títulos se repite (`w:tblHeader`), pero Word
   no tiene una manera nativa de poner un rótulo distinto en la parte
   que sigue, y meterlo como texto se movería de lugar al editar. No se
   agrega.

## Consecuencias

- Sin cambio de esquema.
- Verificado: `table-continued.spec.ts`:
  - rótulo, posición y que no se enciman renglones;
  - sin pie, no hay rótulo;
  - longtable.
- El PDF de pdfLaTeX muestra «Tabla 1 (continuación)» arriba de la
  segunda hoja.
