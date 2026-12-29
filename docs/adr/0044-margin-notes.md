# ADR-0044: Notas al margen

## Estado

Aceptada (2026-12-29). Hecha.

## Contexto

Los libros de texto de ingeniería ponen notas cortas en el margen
exterior, a la altura del párrafo del que hablan:
- «Recuerda: h = u + Pv»;
- una definición corta;
- «ver la Sección 2.3».

No llevan número.

## Decisión

1. **Nodo `marginNote`**, igual que la nota al pie (ADR-0020/0021):
   - es un átomo en línea;
   - su contenido es el texto de la nota, con formato y ecuaciones en
     línea;
   - en el renglón solo deja una marca pequeña que no se imprime;
   - el texto se escribe en el Inspector, con el mismo editor de la nota
     al pie.
2. **Dónde se dibuja.**
   - Al paginar, `placeMarginNotes` mide la altura del renglón del ancla
     y la asigna a su hoja (`SheetBox.marginNotes`).
   - La hoja dibuja la nota en su margen exterior, con 3 mm a cada lado,
     una raya fina del color de acento y letra de 8 pt.
   - Va en el margen derecho; a doble cara (ADR-0039), en el izquierdo de
     las páginas pares.
   - Si dos notas se encimarían, la segunda baja hasta debajo de la
     primera (`stackMarginNotes`).
   - Como es parte de la hoja, sale igual al imprimir y en el PDF.
3. **Accesibilidad.** La hoja es decorativa para el lector de pantalla.
   El ancla lleva `role="note"` y «Nota al margen: …» en `aria-label`.
4. **Cinta.** Referencias › Notas al pie › «Nota al margen». Inserta el
   ancla en el cursor y enfoca el texto en el Inspector.
5. **Exportar.**
   - **Word:** un párrafo con estilo «Margin Note» dentro de un marco
     (`w:framePr`), anclado a la página y puesto en el margen derecho,
     justo antes del párrafo de su ancla.
   - **LaTeX:** `\marginpar{\footnotesize\raggedright …}` en su lugar,
     con `marginparwidth` igual al margen menos 6 mm. A doble cara, LaTeX
     la pone en el margen exterior.
6. **Archivo** (esquema 34):
   `<span data-margin-note-id><span class="margin-note-body">…</span></span>`.

## Consecuencias

- Con márgenes normales (25,4 mm) la nota mide unos 19 mm de ancho. La
  ayuda del Inspector sugiere márgenes anchos.
- Verificado:
  - `margin-notes.spec.ts`: margen derecho a la altura del renglón;
    notas vecinas sin encimarse; deshacer; nota en la hoja 2; a doble
    cara, en la par a la izquierda; axe;
  - Word: marco antes del párrafo, comprobado en el XML y convertido con
    LibreOffice;
  - LaTeX: `\marginpar`, compilado con pdfLaTeX;
  - esquema 34 en `project.spec.ts`.
- Pendiente:
  - Una nota más alta que el espacio que queda en la hoja se sale por
    abajo; no pasa a la hoja siguiente.
  - En Word, a doble cara, el marco va siempre a la derecha.
  - Importar de Word un marco como nota al margen.
