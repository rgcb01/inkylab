# ADR-0084: Exportar a HTML

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Un libro de ingeniería también se publica en línea, o se manda a alumnos
que lo leen en el teléfono. PDF no se adapta a la pantalla y Word pide
otro programa.

## Decisión

1. **Archivo › Exportar a HTML**: un solo `.html`, sin nada externo:
   se abre sin internet en cualquier navegador.
2. El texto sale del documento (`renderHTML` de cada nodo, con
   `DOMSerializer`), no de la pantalla: sin paginación ni controles.
   Lo que en la hoja pone CSS (números de capítulo, tablas, teoremas,
   ecuaciones, citas, referencias) se toma de lo que se ve y queda como
   texto.
3. Ecuaciones en **MathML** (`convertLatexToMathMl` de MathLive, como en
   Word); diagramas en **SVG** dentro del archivo (`diagramSvg`, como en
   LaTeX); imágenes como ya están (`data:`).
4. Referencias cruzadas y citas son vínculos al destino; notas al pie al
   final, con vínculo de ida y vuelta; índice lateral con capítulos y
   títulos (arriba en pantallas angostas).
5. Los cambios marcados salen como aceptados; las referencias vacías y
   los textos de ayuda del editor no salen.

## Consecuencias

- Las ecuaciones de diagrama, circuitos y gráficas salen como SVG si su
  lienzo es SVG.
- Verificado: `html-export.spec.ts` (sin restos del editor; MathML; SVG;
  abierto en el navegador: capítulo, (1.1) y su vínculo, [1] a la
  referencia, Tabla 1.1, Teorema 1.1, nota con vuelta, índice).
  Revisión visual.
- ePub, un archivo por capítulo: hecho en ADR-0086.
