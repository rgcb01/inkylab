# ADR-0092: Responder comentarios

## Estado

Aceptada (2027-01-01). Hecha.

## Contexto

Los comentarios (ADR-0027) se podían escribir y resolver, pero nadie
podía contestarlos: al revisar un libro entre autor y revisor la
conversación se perdía o se escribía dentro del mismo comentario. Word
tiene hilos de respuestas, y al importar un `.docx` con respuestas se
pegaban al texto del comentario («— Luis: …»).

## Decisión

1. La marca del comentario lleva la lista de respuestas
   (`data-comment-replies`, JSON: `id`, `text`, `author`, `date`; hasta
   100; esquema 47). Va igual en todos los tramos del comentario.
2. Revisar › Comentarios › **Responder** lleva al cuadro «Responder» del
   Inspector; «Responder» o Ctrl+Enter la agrega, firmada con el nombre
   de Configuración y la fecha. Cada respuesta se ve con su autor y
   fecha, se corrige en su campo (se guarda al salir) y se borra con
   «Borrar respuesta». Todo se deshace como cualquier edición.
3. La lista del panel de navegación dice cuántas respuestas tiene cada
   comentario. Resolver el comentario resuelve el hilo.
4. Word: cada respuesta sale como comentario con `parentId` (hilo en
   `commentsExtended.xml`) sobre el mismo texto. Al importar, una
   respuesta (o respuesta a una respuesta) entra al hilo del comentario
   raíz.
5. El Ctrl+Enter del cuadro no llega al atajo de la ventana (salto de
   página): partía el texto comentado.

## Consecuencias

- Una versión anterior a la 47 perdería las respuestas al guardar
  (avisa `newerSchema`).
- No hay menciones ni avisos a otras personas: no hay cuentas ni red.
- Verificado: `comments.spec.ts` (responder con el botón y con
  Ctrl+Enter, sin salto de página, conteo en la lista, corregir, borrar,
  deshacer, resolver, axe del Inspector), `word.spec.ts` (hilo de Word
  de ida y vuelta; importar con respuesta). Revisión visual.
