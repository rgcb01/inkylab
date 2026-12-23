# ADR-0017: Numeración de figuras, tablas y ecuaciones y referencias cruzadas

## Estado

Aceptada (2026-12-23). Primera porción hecha: pies y títulos numerados
por capítulo, ecuaciones numeradas y referencias cruzadas que se
actualizan solas.

## Contexto

Con diagramas de libro listos (ADR-0016), lo que más le faltaba al editor
para escribir un libro de ingeniería era lo que tiene todo libro de texto:
"Figura 3.2. Ciclo de Carnot en el plano P-v", "Tabla 3.1", ecuaciones
"(3.5)" a la derecha, y en el texto "ver Figura 3.2" que no se desactualiza
cuando se agrega una figura antes.

## Decisión

1. **Los números no se guardan; se calculan.** Como la paginación, son una
   proyección del documento (`numbering.ts::computeNumbering`, función pura
   del documento de ProseMirror): se recorren los bloques en orden y se
   cuenta por tipo. Con capítulos (`chapterStart`), el número es
   `capítulo.n` y la cuenta se reinicia en cada capítulo; lo que va antes
   del primer capítulo y un documento sin capítulos usan `n`.
2. **Lo que se guarda es lo que decide el autor:**
   - pie de figura en diagrama, gráfica, circuito y cuerpo libre, y título
     de tabla: atributo `caption` (`data-caption`, hasta 500 caracteres).
     La imagen sigue usando su pie de siempre (`<figcaption>`, M10).
     **Con pie, se numera** (como `\caption` en LaTeX); sin pie, no;
   - ecuación en bloque numerada: `numbered` (`data-numbered="true"`);
   - tablas e imágenes ganan id estable (`data-table-id`, `data-image-id`,
     mismo `uniqueIdPlugin` que el resto de los bloques), necesario para
     poder citarlas;
   - referencia cruzada: nodo en línea átomo `crossRef`
     (`<span data-xref="<id del destino>">`).
3. **Se dibuja con decoraciones**, no con nodos: una decoración de nodo
   pone una clase (`numbered-figure|table|equation`) y el texto como
   variable CSS (`--number-label`, `--number-caption`), que muestra un
   `::after` (figura, abajo; ecuación, a la derecha) o `::before` (tabla,
   arriba). La referencia cruzada muestra `--xref-label`. El texto
   generado no es contenido editable: no entra en el deshacer, no se puede
   borrar a medias y no desincroniza la selección.
4. **Una referencia rota se ve.** Si lo citado se borra o deja de estar
   numerado, la referencia muestra "¿referencia?" en rojo subrayado
   ondulado (con su explicación como `title`), en vez de un número viejo.
   El id se conserva: deshacer el borrado la arregla sola.
5. **Dónde se edita** (regla de la cinta): el pie, el título y "Numerar
   ecuación" están en la sección **Numeración** del Inspector, con el
   bloque seleccionado. **Referencia cruzada** es un botón de la pestaña
   Insertar, grupo Texto, que abre un diálogo con la lista de lo numerado
   ("Figura 1.1: Ciclo de Carnot"). Sin nada numerado, o sin el cursor en
   texto, el botón está deshabilitado y dice por qué.

## Formato de archivo

Esquema 16 → 17. Todo es aditivo y optativo: un archivo anterior abre sin
cambios (sin pie no hay número) y tablas e imágenes reciben id al leerse.
Una app anterior perdería las referencias cruzadas al guardar, por eso se
sube la versión (aviso `newerSchema`).

## Defecto encontrado de paso

`Dialog.svelte` usaba un id fijo (`dialog-title`) para su título. Con dos
diálogos montados (el de "¿Guardar los cambios?" está siempre), el
segundo tomaba el nombre accesible del primero: el diálogo de referencia
se anunciaba como "¿Guardar los cambios?". Ahora cada diálogo tiene su id.

## Pruebas

`tests/e2e/numbering.spec.ts` (5): figura con y sin pie; cuenta por tipo y
por capítulo (figuras, tablas y ecuaciones a la vez, antes y después del
primer capítulo); la referencia sigue la renumeración, deshacer la
devuelve y borrar lo citado la marca rota; apagar la numeración de una
ecuación; axe sobre el Inspector y el diálogo. `project.spec.ts`: un
archivo de esquema 17 con capítulo, tabla con título, ecuación numerada y
dos referencias (una rota) se abre, se muestra y se guarda igual.

## Pendiente

- Lista de figuras y de tablas, y el índice general (TOC).
- Elegir el formato ("Fig." en vez de "Figura", numeración corrida sin
  capítulo) por perfil de publicación.
- Citar una sección o un capítulo, no solo figuras, tablas y ecuaciones.
- La referencia no lleva al destino con un clic.
