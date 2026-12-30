# ADR-0053: Hojas con formato propio en Word y LaTeX

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Una «Página nueva» puede tener su propio tamaño, orientación y márgenes
(ADR-0008). Es la hoja horizontal de una tabla ancha o de un plano. El
formato vale desde la marca hasta la siguiente; un capítulo vuelve al
formato del documento. Al exportar, esa hoja era solo un salto de página,
con el aviso «las hojas con formato propio van como salto de página».
Quien lo abría en Word perdía la hoja horizontal.

## Decisión

1. **Word**: cada hoja con formato propio abre una **sección de Word**
   (salto de sección «Página siguiente»):
   - la sección lleva su tamaño, orientación y márgenes;
   - dura hasta la siguiente marca;
   - un capítulo que sigue a una hoja con otro formato abre otra sección
     con el formato del documento;
   - con «Capítulos en página impar» la sección es de página impar, como
     ya era (ADR-0039);
   - el capítulo que abre una sección no pone además su «salto de página
     anterior», para no dejar una hoja en blanco;
   - dos marcas seguidas o una marca al principio no dejan una sección
     vacía: manda la última.
2. **LaTeX**: la macro `\inkpageformat{ancho}{alto}{opciones}` en el
   preámbulo, solo si se usa:
   - hace `\clearpage`;
   - cambia el papel con `\paperwidth` y `\pdfpagewidth` (pdfTeX y XeTeX)
     o `\pagewidth` (LuaTeX);
   - pone los márgenes con `\newgeometry`, con el medianil y las notas al
     margen, iguales que en el preámbulo;
   - fancyhdr vuelve a medir el ancho del encabezado.
   La vuelta al formato del documento usa la misma macro.
3. Se quita el aviso `pageFormat` de las dos exportaciones.
4. **Corregido de paso**: `docx` pide el tamaño en vertical y lo voltea
   él mismo cuando la orientación es horizontal. Se le pasaba ya volteado,
   así que un documento entero en horizontal llegaba a Word con medidas de
   hoja vertical marcada como horizontal. Ahora se le pasa en vertical.

## Consecuencias

- Las secciones siguientes heredan el encabezado y el pie de la primera.
  En una hoja horizontal, el tabulador de la derecha del encabezado queda
  a la medida de la hoja vertical. Es una limitación conocida.
- Verificado:
  - Word: tres secciones con su tamaño, su orientación y sus márgenes, en
    XML y en LibreOffice;
  - LaTeX: el papel cambia de página a página en el PDF compilado
    (`pdfinfo`).
- Pendiente: un encabezado y un pie propios para la sección horizontal.
  Hecho en ADR-0061, que corrige también el área de texto en LaTeX.
