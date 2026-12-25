# ADR-0027: Comentarios

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

Un libro se revisa entre varios: el coautor o el revisor técnico deja
notas sobre el texto sin cambiarlo, como en Word. El editor no tenía cómo.

## Decisión

1. **Una marca sobre el texto comentado** (`comments.ts`, marca
   `comment`). Lleva el comentario entero: id, texto, autor, fecha y si
   está resuelto.
   - Todos los tramos de un comentario comparten la misma marca, así que
     no hace falta una lista aparte en el documento: se arma recorriendo
     las marcas.
   - Dos comentarios pueden cubrir el mismo texto (`excludes: ""`).
   - Al pegar texto con un comentario que ya está en el documento, la
     copia no lo lleva. Cortar y pegar sí lo mueve.
2. **Nada en la hoja.** El texto comentado se resalta en amarillo suave,
   más fuerte donde está el cursor; si está resuelto, solo un punteado.
   - El comentario se escribe en el **Inspector** (sección Comentario,
     con autor y fecha, Resuelto y Eliminar).
   - La lista entera está en el **panel de navegación** (cita, texto y
     autor); un clic lleva al comentario.
3. **Pestaña Revisar › Comentarios** (todos con nombre): Nuevo comentario
   (Ctrl+Alt+M, como en Word), Anterior, Siguiente y Eliminar comentario.
   - Sin selección, se comenta la palabra del cursor.
   - El cursor pasa al Inspector para escribir. Tiptap devuelve el foco
     al documento un cuadro después, así que el comando no lo usa: el
     Inspector toma el foco en cuanto Svelte lo dibuja, antes de que otra
     tecla pueda reemplazar el texto comentado.
4. **Un paso de deshacer por tramo escrito.** El historial de
   ProseMirror no agrupa solos los cambios de una marca (no tienen rango
   «adyacente»): cada tecla era un paso. El Inspector pasa el texto al
   documento tras medio segundo sin escribir o al salir del campo.
5. **Firma:** el nombre de Configuración › Comentarios (localStorage, del
   equipo); sin nombre, «Autor». La fecha es la hora local al comentar,
   guardada en ISO 8601.
6. **No se imprimen.** print.css quita el resaltado; el PDF sale como el
   libro.
7. **Esquema 25 → 26.** Una versión anterior perdería los comentarios
   sin avisar.

## Consecuencias

- `comments.spec.ts` (8 pruebas):
  - comentar una palabra o una selección (también con Ctrl+Alt+M);
  - Inspector y lista;
  - deshacer;
  - anterior y siguiente, resolver y eliminar;
  - ir a un comentario desde la lista;
  - copiar sin duplicar;
  - la firma de Configuración;
  - que no se imprimen, y axe.

  Más «esquema 26» en `project.spec.ts`.
- Límites conocidos:
  - no hay respuestas en hilo; un comentario es un solo texto;
  - no hay control de cambios (marcas de inserción y borrado), que es
    otra cosa;
  - salen al exportar a Word (ADR-0028) y llegan al importar (ADR-0029).
