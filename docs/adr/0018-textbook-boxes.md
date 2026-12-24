# ADR-0018: Cajas de Ejemplo y Problemas

## Estado

Aceptada (2026-12-24). Primera porción hecha.

## Contexto

Un libro de ingeniería se organiza en ejemplos resueltos ("Ejemplo 3.1
Expansión isotérmica", con enunciado y solución) y en problemas al final
del capítulo ("3.1", "3.2"…). Después de la numeración (ADR-0017), era lo
siguiente que pidió el usuario.

## Decisión

1. **Un nodo contenedor**, `textbookBox` (`content: "block+"`), con
   `kind` (`example` | `problems`), `title` e `id` estable. Adentro va
   cualquier bloque: texto, ecuaciones, diagramas, tablas. Se guarda como
   `<div data-textbook-box="example" data-box-id="…" data-box-title="…">`.
2. **El encabezado no es contenido.** "Ejemplo 3.1  Título" y "Problemas"
   los pone una decoración (`numbering.ts`) como variables CSS que muestra
   `::before`, igual que los números de figura: no se borra a medias ni
   entra al deshacer.
3. **Ejemplo** se numera por capítulo con el resto (`computeNumbering`,
   tipo `example`), siempre (no necesita título), y se puede citar con
   Referencia cruzada ("Ejemplo 3.1"). Al insertarse trae un párrafo para
   el enunciado (con el cursor), "Solución" en negrita y otro párrafo.
4. **Problemas** trae una lista numerada; cada problema de esa lista (solo
   la de primer nivel de la caja) muestra el capítulo delante: "3.1",
   "3.2". Con un contador CSS propio en `li::before`, no con
   `::marker { content }` (WebKit, que usa Tauri en Linux y macOS, no lo
   admite).
5. **Sin caja dentro de caja**, y nunca se envuelven marcas de capítulo,
   de página ni saltos: el botón queda deshabilitado y lo dice.
6. **Insertar:** con varios párrafos seleccionados, la caja los envuelve;
   si no, va después del bloque del cursor (en su lugar si es un párrafo
   vacío), con un párrafo después para seguir escribiendo.
7. **Dónde están las herramientas:** Ejemplo y Problemas en la cinta
   (Insertar, grupo Libro). El título y **Quitar la caja** (deja lo
   escrito en el documento; se deshace en un paso) en la sección **Caja**
   del Inspector.
8. **Paginación:** cada bloque de adentro de la caja, y cada problema de
   una lista, es su propia unidad de corte, así que una caja larga sigue
   en la hoja siguiente en vez de saltar entera. La primera unidad es la
   caja misma, con el alto de su encabezado más el primer bloque: el
   encabezado nunca queda solo al pie de una hoja. Por eso la caja no
   tiene borde ni fondo propios (cruzarían el hueco entre hojas): la raya
   de arriba va en `::before` (baja con el relleno de corte) y la de abajo
   en `::after`.

## Formato de archivo

Esquema 17 → 18: nodo nuevo, aditivo. Una app anterior lo perdería al
guardar (aviso `newerSchema`).

## Pruebas

`tests/e2e/textbook-boxes.spec.ts` (7): Ejemplo con Solución, título y
número por capítulo; Problemas con prefijo de capítulo; sin caja en caja,
Quitar la caja y deshacer; envolver párrafos seleccionados; citar un
Ejemplo; una caja larga empieza en una hoja y sigue en la otra con su
encabezado junto al primer problema; axe del Inspector.
`project.spec.ts`: abrir, mostrar y guardar un archivo de esquema 18.

## Pendiente

- Otros tipos de caja de libro: Nota, Definición, Teorema, Resumen.
- Respuestas a problemas seleccionados al final del libro.
- Estilo de la caja por perfil de publicación (color, fondo).
- Convertir una caja de un tipo en otro.
