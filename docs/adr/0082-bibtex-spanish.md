# ADR-0082: Bibliografía de BibTeX en español

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Con ADR-0080 la bibliografía de LaTeX la arma BibTeX con `unsrt`, que
escribe en inglés («edition», «In», «pages») aunque el documento esté en
español.

## Decisión

1. Numérica: `babelbib` (en TeX Live) con `\selectbiblanguage{spanish}`
   (o `english`, según el idioma del documento) y el estilo `babunsrt`,
   que es `unsrt` con las palabras traducidas: «8a edición», «En»,
   «páginas», «y cols.».
2. Autor-año: sigue con natbib y `plainnat`, en inglés; `babelbib` no
   tiene un estilo de autor-año para natbib.

## Consecuencias

- Verificado: `bibtex.spec.ts` (`babunsrt` y `babelbib`) y el paquete
  exportado compilado con pdfLaTeX + BibTeX: «Çengel, Yunus A. y Michael
  A. Boles: Termodinámica. McGraw-Hill, México, 8a edición, 2015».
- Autor-año en español: hecho en ADR-0086 (`plainnat-es.bst`).
