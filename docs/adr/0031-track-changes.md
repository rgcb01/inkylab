# ADR-0031: Control de cambios

## Estado

Aceptada (2026-12-25). Hecha.

## Contexto

Un libro se corrige entre autor, revisores y editorial. Con los
comentarios (ADR-0027) se podía opinar sobre el texto, pero no proponer
la corrección en el texto mismo y que el autor la aceptara o rechazara.
Es lo que más usan los coautores y las editoriales en Word.

## Decisión

1. **Revisar › Control de cambios** (Ctrl+Mayús+E) activa el seguimiento
   del documento. Con el control activo:
   - lo que se escribe se marca como **insertado** (subrayado, verde);
   - lo que se borra **no se quita**: queda **tachado** (rojo);
   - cada cambio lleva el nombre de quien firma (Configuración ›
     Comentarios) y la fecha, y se ven al pasar el ratón;
   - borrar lo que uno mismo insertó sí lo quita, como en Word;
   - el Retroceso deja el cursor antes de lo tachado, y Supr, después.
2. **Aceptar / Rechazar** actúan sobre el cambio del cursor y pasan al
   siguiente. **Aceptar todos / Rechazar todos** actúan sobre el
   documento. **Cambio anterior / siguiente** los recorren.
   - Aceptar una inserción, o rechazar una eliminación, quita la marca.
   - Aceptar una eliminación, o rechazar una inserción, quita el texto.
   - Si un borrado cruzaba párrafos, aceptarlo los vuelve a unir.
   - Cada acción se deshace con un solo Deshacer.
3. **Cómo funciona.**
   - Son dos marcas del texto, `insertion` y `deletion` (con id, autor y
     fecha), que se excluyen entre sí.
   - Un `appendTransaction` mira cada paso que reemplaza texto. Marca lo
     insertado y vuelve a poner lo borrado, con la marca de eliminado,
     donde estaba. Va en la misma entrada del historial.
   - Lo escrito seguido por el mismo autor es un solo cambio.
   - No se siguen:
     - Deshacer y Rehacer;
     - aceptar y rechazar;
     - el contenido al abrir un archivo.
4. **Pegar.** Con el control activo, lo pegado entra como una inserción
   (solo su texto final). Con el control apagado, se pega tal cual, con
   los cambios que trajera.
5. **El seguimiento no se guarda.** Al abrir un documento el control está
   apagado. Los cambios marcados sí se guardan (esquema 27).
6. **Word.**
   - Al exportar, salen como el control de cambios de Word (`w:ins` y
     `w:del`, con autor y fecha).
   - Al importar, vuelven marcados. Se usan las mismas fichas que con los
     comentarios (ADR-0029), porque Mammoth trae lo insertado como texto
     y deja fuera lo eliminado.
7. **LaTeX.** Sale el texto como si se aceptaran los cambios, con aviso.
8. **Esquema 26 → 27.**
   - El formato es `<span class="change-ins">` o `<span class="change-del">`
     con `data-change-id`, `data-change-author` y `data-change-date`.
   - Al importar también se leen `<ins>` y `<del>` con esos datos.
   - Una versión anterior mostraría lo eliminado como texto normal.

## Consecuencias

- `track-changes.spec.ts` (6 pruebas):
  - escribir, borrar y borrar lo propio;
  - reemplazar una selección; Supr;
  - aceptar y rechazar uno y todos; un solo Deshacer;
  - apagar el control;
  - Deshacer;
  - recorrer los cambios, y accesibilidad de Revisar;
  - un borrado entre párrafos con una ecuación en línea, y pegar.
- `word.spec.ts`: ida y vuelta con Word, e importar cambios hechos con
  otra librería.
- `latex.spec.ts`: los cambios salen como aceptados, con aviso.
- `project.spec.ts`: el «esquema 27» se conserva al guardar y reabrir.
- Inspección visual de Revisar a 1600 y 1366 px: todos los botones con
  su nombre, y el texto insertado y eliminado legibles.
- Límites:
  - No se siguen los cambios de estructura sin texto:
    - unir o partir párrafos con Intro o Retroceso;
    - cambiar un título a párrafo.
  - Tampoco los de bloques enteros (tablas, diagramas, ecuaciones en
    bloque) ni los cambios de formato (negrita, color).
  - Al rechazar una inserción que llenaba un párrafo nuevo, el párrafo
    queda vacío.
  - Se muestra siempre «con marcas»; no hay vista «final» ni «original».
