# ADR-0030: Exportar a LaTeX

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

Muchas editoriales técnicas y revistas, y casi todas las tesis de
ingeniería, piden LaTeX. Las ecuaciones del editor ya son LaTeX (MathLive),
así que el texto completo puede salir así sin perder nada importante.

## Decisión

1. **Archivo › Exportar a LaTeX** da un `.zip` con `main.tex` y las
   figuras en `figuras/`. Se compila con pdfLaTeX tal cual o se sube a
   Overleaf. Todo se arma en el equipo (`latex/latexExport.ts`, con
   `fflate`, que ya estaba).
2. Se recorre el documento y cada cosa sale como su comando de LaTeX, para
   que LaTeX numere y enlace solo:

   | En el editor | En LaTeX |
   |---|---|
   | Con capítulos / sin capítulos | `book` / `article` |
   | Capítulo, apéndices | `\chapter`, `\appendix` |
   | Títulos 1–3 | `\section`, `\subsection`, `\subsubsection` |
   | Negrita, cursiva, subrayado, tachado, sub/superíndice, código, color | `\textbf`, `\emph`, `\uline`, `\sout`, `\textsubscript`, `\texttt`, `\textcolor` |
   | Ecuación numerada / sin número | `equation` con `\label` / `equation*` |
   | Referencia cruzada | `\eqref`, `Figura~\ref`… |
   | Nota al pie | `\footnote` |
   | Cita y bibliografía | `\cite` y `thebibliography` |
   | Tabla con título | `table` con `\caption`, `\label` y `tabular` |
   | Imagen y dibujos | `figure` con `\includegraphics` (los dibujos, PNG al triple) |
   | Cajas de Ejemplo, Definición y Teorema | Entornos de `amsthm` numerados por capítulo |
   | Índice, lista de figuras y de tablas | `\tableofcontents`, `\listoffigures`, `\listoftables` |
   | Palabras del índice alfabético | `\index` y `\printindex` (`makeidx`) |
   | Página y márgenes | `geometry` al tamaño de la hoja |
   | Encabezado y pie | `fancyhdr`, con `\thepage` y `\pageref{LastPage}` |
   | Romanos al principio | `\frontmatter` y `\mainmatter` |
   | Comentarios | `% Comentario: …` tras su párrafo (no se imprimen) |

3. **Texto.** Se escapan los caracteres especiales de LaTeX. Los símbolos
   que pdfLaTeX no escribe en el texto (°, ×, ≤, letras griegas…) salen
   como su comando. Las letras con acento quedan como UTF-8 (`inputenc`).
4. **Ecuaciones.** Los comandos propios de MathLive pasan a amsmath; por
   ejemplo, `\differentialD` → `\mathrm{d}`.
5. **Avisos.** Lo que LaTeX no tiene igual se dice al exportar:
   - el tamaño y el resaltado del texto no van;
   - una celda que ocupa varias filas queda en una;
   - las notas del capítulo salen como notas al pie;
   - las citas autor-año salen numeradas.

## Consecuencias

- `latex.spec.ts`:
  - un libro con capítulo, sección, ecuación numerada con su referencia,
    cita, nota, lista, tabla, Teorema, Definición, bibliografía y
    diagrama;
  - el pie con número de página.
- Inspección: el `main.tex` exportado se compiló con pdfLaTeX (TeX Live
  2023) sin errores ni avisos. Salió como página de libro: Capítulo 1,
  1.1, la ecuación (1.1) y su referencia, Tabla 1.1, Teorema 1.1 (de
  Carnot), Definición 1.1, la nota al pie y la Bibliografía.
- Al revisar las figuras apareció un error de «Exportar imagen»: con el
  diagrama seleccionado y ninguna forma, las manijas del lienzo salían en
  la imagen y agrandaban el recorte. Ya se quitan como el resto de la
  interfaz. Afectaba también a Word.
- Límites:
  - Las cajas de Problemas salen como subsección con sus párrafos; las
    respuestas, como texto.
  - Los dibujos no salen como TikZ.
  - El glosario y la nomenclatura salen como lista.
  - No hay importar de LaTeX.
