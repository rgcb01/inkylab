# ADR-0076: Importar bibliografía BibTeX

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

Quien escribe un libro de ingeniería ya tiene sus referencias en un
`.bib` (Zotero, JabRef, Google Académico). Capturarlas a mano en la
Bibliografía (ADR-0029) era lento y propenso a errores.

## Decisión

1. **Referencias › Citas › «Importar BibTeX…»** abre un `.bib` (diálogo
   de Tauri o `<input type=file>` en la web) y agrega sus entradas a la
   bibliografía del documento; si no hay, la crea al final.
2. **Lector** (`bibtex.ts`, sin dependencias): `@article`, `@book`,
   `@inproceedings`, tesis, `@techreport` y el resto como genérico;
   llaves o comillas, `#`, `@string` (con los meses), y se ignoran
   `@comment` y `@preamble`. Acentos de LaTeX (`{\'e}`, `\~n`, `{\'\i}`,
   `\c c`, ß, ø…), `--` y `---`, `\&`, `\$`.
3. **Formato**: «Apellido, I. I., Apellido, I. y Apellido, I. (año).
   Título. *Revista*, vol(núm), pp.», con el título del libro o la
   revista en cursiva y el DOI como enlace. «and others» → «et al.»;
   las partículas («van der») van con el apellido; un autor entre
   llaves (una institución) queda como está. Palabras en el idioma de la
   interfaz.
4. Una entrada cuyo texto ya está en la bibliografía no se repite. Un
   aviso dice cuántas se agregaron y cuántas ya estaban. Un paso de
   deshacer.
5. Las citas siguen como siempre: numéricas o autor-año; el autor-año
   de una entrada con «et al.» se escribe «(Carnot et al., 1824)».
6. No cambia el archivo: las entradas son las de siempre.

## Consecuencias

- Verificado: `bibtex.spec.ts` (tres entradas con su texto exacto,
  cursivas, reimportar sin duplicar, cita [2] y autor-año).
- Pendiente: guardar la clave BibTeX en la entrada para exportarla a
  LaTeX como `\cite{clave}` con un `.bib`.
