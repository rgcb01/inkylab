# ADR-0029: Traer los comentarios de Word al importar

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

Con ADR-0028 los comentarios salían a Word, pero al importar se perdían.
La ida y vuelta con un revisor que comenta en Word no servía.

## Decisión

1. Mammoth no trae el texto que cubre un comentario. Por eso, antes de
   convertir (`wordComments.ts`):
   - cada `w:commentRangeStart` y `w:commentRangeEnd` del `document.xml`
     se cambia por una ficha de texto (`⟦CS:3⟧`, `⟦CE:3⟧`);
   - un inicio que está fuera de un párrafo pasa al principio del párrafo
     siguiente, y un fin, al final del anterior.
2. De `comments.xml` se toman el texto, el autor y la fecha. De
   `commentsExtended.xml` se toman «resuelto» (`w15:done`) y «responde a»
   (`w15:paraIdParent`).
3. Al adaptar el HTML, lo que queda entre las dos fichas se envuelve en
   `span[data-comment-id]`, el formato de los comentarios del editor
   (ADR-0027). Es un tramo por nodo de texto, así que un comentario puede
   cruzar párrafos y formato. Dos comentarios sobre el mismo texto quedan
   anidados.
4. **Respuestas.** El editor tiene un solo texto por comentario, así que
   cada respuesta se suma al comentario que responde: «— Luis: Sí».
5. El aviso de importación dice cuántos comentarios llegaron.

## Consecuencias

- `word.spec.ts`:
  - un `.docx` de otra librería con un comentario sobre negrita, otro
    resuelto que cruza dos párrafos, y una respuesta;
  - la ida y vuelta conserva el comentario, su texto y su autor.
- Límites: el control de cambios de Word llegó después, con las mismas fichas (ADR-0031).
