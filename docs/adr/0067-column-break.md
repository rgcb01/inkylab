# ADR-0067: Salto de columna

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

En un tramo a dos columnas (ADR-0020) las columnas se equilibran solas.
A veces el autor quiere que un problema empiece arriba en la columna
derecha.

## Decisión

1. **Dónde**: Disposición › Columnas › «Salto de columna», o
   Ctrl+Mayús+Enter. Solo con el cursor en un párrafo dentro de dos
   columnas; si no, deshabilitado con la razón. Un paso de deshacer.
2. **En el archivo**: bloque `<div data-column-break>` dentro de
   `data-columns`. Esquema 41.
3. **En la hoja**: se ve como el salto de página («Salto de columna»).
   La paginación (`layoutColumns.balance`) corta en el salto: lo de
   antes va a la izquierda y lo de después a la derecha; el alto del
   tramo es el de la más larga. Con dos saltos, lo que sigue al segundo
   pasa a la hoja siguiente.
4. **Word**: el tramo es una sección continua a dos columnas, y el salto
   es `w:br w:type="column"` al principio del párrafo que sigue. En un
   párrafo propio, LibreOffice bajaba un renglón la columna derecha.
5. **LaTeX**: `\columnbreak` dentro de `multicols`.

## Consecuencias

- Verificado: `column-break.spec.ts` (la columna derecha empieza en el
  salto y a la misma altura; deshacer; fuera de columnas no se puede;
  Word y LaTeX), 15 de 15 repetidas. El `.docx` abierto en LibreOffice.
- Corregido de paso: los tramos a dos columnas llegaban a Word en una
  sola columna. Ahora son secciones continuas.
