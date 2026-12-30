# ADR-0062: Índice y referencias de Word con campos

## Estado

Aceptada (2026-12-30). Hecha.

## Contexto

El índice general, el de figuras y el de tablas llegaban a Word como
texto fijo. Las referencias cruzadas («Figura 3.2») también. Quien edita
el .docx no puede actualizar nada: al mover un capítulo, el índice queda
mal y un clic en una referencia no lleva a ningún lado.

## Decisión

1. **Marcadores**: cada destino numerado lleva un marcador de Word
   (`w:bookmarkStart`). Destinos: capítulo, título, ecuación (y cada
   renglón con número propio, ADR-0058), caja y pie de figura o tabla.
   Nombre: `_ink` y el id sin guiones, sin signos y con 40 caracteres
   como máximo («h-a» → `_inkha`, «e1#2» → `_inke1_2`). El guion bajo
   inicial los oculta en la lista de marcadores de Word.
2. **Referencias cruzadas**: un vínculo interno (`w:hyperlink
   w:anchor`) al marcador de su destino. El texto es el número que se ve
   en la hoja.
3. **Índice general**: una tabla de contenido de Word (campo
   `TOC \h \t "Chapter,1,heading 1,2,…"`, en un `w:sdt` de la galería
   «Table of Contents»). Su contenido ya viene escrito, con estilos
   TOC1–4, relleno de puntos, vínculo y `PAGEREF` de cada renglón. «Actualizar
   tabla» de Word lo rehace con los mismos estilos.
4. **Índice de figuras y de tablas**: renglones con el estilo «table of
   figures», vínculo y `PAGEREF`. No son campo `TOC \c`, porque el pie
   «Figura 1.1.» es texto, no un campo `SEQ`.
5. **Números de página escritos**: la opción `pageNumbers` de docx
   escribe en cada `PAGEREF` la hoja que se ve en la app
   (`documentIndex.sheetLabels`). Al abrir el archivo ya se ven las
   hojas, sin actualizar campos.

## Consecuencias

- Sin cambio de esquema: solo cambia la exportación.
- Una referencia a un título sin número sigue saliendo «??», como en
  LaTeX.
- Verificado:
  - `word.spec.ts` («ADR-0062»): campo TOC, vínculos, marcadores y
    PAGEREF.
  - LibreOffice abre el .docx con el índice y las hojas ya escritas
    («Energía …… 2», «Figura 1.1. Viga …… 2»).
