# ADR-0080: Claves BibTeX hasta LaTeX

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Importar BibTeX (ADR-0076) escribía cada referencia como texto. Al
exportar a LaTeX salían como `\bibitem` con una etiqueta interna: una
editorial que pide `\cite{clave}` y un `.bib` no lo recibía.

## Decisión

1. **La referencia guarda su entrada** (esquema 44): `data-bibtex` en
   `p[data-ref-id]`, la entrada tal como venía (tipo, clave, campos con
   su LaTeX; `@string` ya aplicada). Enter al final de una no copia la
   entrada a la nueva, que es escrita a mano.
2. **Reimportar** el mismo `.bib` le pone su entrada a una referencia
   igual importada antes (esquema 43), sin duplicarla.
3. **LaTeX**:
   - toda cita a una referencia con entrada es `\cite{clave}`, y el
     paquete lleva `references.bib`, en el orden de la hoja (claves
     repetidas, con sufijo `-2`);
   - si **todas** las referencias tienen entrada, la bibliografía la
     arma BibTeX: numérica, `unsrt` con `\nocite{*}` al principio (el
     orden y los números de la hoja); autor-año, `natbib` (`round`),
     `\citep` y `plainnat`, por apellido;
   - si alguna es escrita a mano, el `.tex` escribe la lista
     (`thebibliography`), con la clave del `.bib` como etiqueta de las
     que la tienen.
4. Con BibTeX el texto lo da el `.bib`: si se corrigió una referencia en
   la hoja, en el PDF de LaTeX sale como en el `.bib`.

## Consecuencias

- Verificado: `bibtex.spec.ts` (`\cite{carnot}`, `\nocite{*}`, `unsrt`,
  `references.bib` con las tres en orden; autor-año con natbib y
  `\citep`; una escrita a mano vuelve a `thebibliography`; reimportar
  completa una antigua) y «esquema 44» en `project.spec.ts`. Compilado
  con pdfLaTeX + BibTeX en los dos estilos.
- Pendiente: los estilos `unsrt` y `plainnat` escriben en inglés
  («edition», «In»); falta un estilo en español.
