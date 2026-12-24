# ADR-0019: Índices automáticos (contenido, figuras, tablas)

## Estado

Aceptada (2026-12-24). Primera porción hecha.

## Contexto

Un libro empieza con su contenido ("1 Primera ley ........ 2") y suele
traer índice de figuras y de tablas. Con capítulos (ADR-0008), títulos y
la numeración (ADR-0017), todo lo necesario ya está en el documento: falta
mostrarlo, con la hoja de cada entrada, y que no se desactualice.

## Decisión

1. **Un bloque átomo `documentIndex`** con `kind` (`contents` | `figures`
   | `tables`) e id estable. Se guarda solo eso:
   `<div data-document-index="contents" data-index-id="…">`. Las entradas
   **no se guardan**: se calculan (`indexEntries`) del documento.
2. **Contenido:** cada capítulo (número y título; sin título,
   "(capítulo sin título)") y sus títulos de nivel 1 a 3, sangrados. Lo de
   adentro de una caja de Ejemplo o Problemas no entra. **Índice de
   figuras / de tablas:** lo numerado por ADR-0017 ("Figura 3.2  Pie").
3. **Número de hoja** de cada entrada: de dónde empieza el contenido del
   bloque citado respecto de las hojas dibujadas (`.page-sheet`). Se suma
   el relleno de corte, porque el borde de un bloque que empieza hoja
   queda en la anterior. Es la hoja física (la de la barra de estado), no
   un número de página con otro formato.
4. **Se rehace solo:** un plugin llama a cada índice montado tras cada
   transacción, también las de la paginación, que mueven las hojas. El
   índice compara lo que mostraría con lo que muestra y solo toca el DOM
   si cambió. Si cambia la cantidad de entradas (cambia su alto), pide
   repaginar.
   Además, cuando cambian las hojas (eso llega sin transacción y las hojas
   se dibujan en el cuadro siguiente), `pagination.ts::onLayoutChange`
   avisa y el índice se rehace en el cuadro siguiente. Sin esto, un
   archivo recién abierto mostraba la hoja 1 para todo (lo encontró la
   prueba de `project.spec.ts`).
5. **Cada entrada es un botón** con aspecto de texto: lleva el cursor a
   ese lugar y lo muestra. Para el lector de pantalla, la hoja se nombra
   ("…, página 2") con texto oculto, no con `aria-label` (axe:
   `label-content-name-mismatch`).
6. **Cinta:** Insertar > Libro > Índices (menú: Contenido, Índice de
   figuras, Índice de tablas).

## Defecto encontrado de paso

La raya superior de un capítulo era un `border-top` del marcador. Cuando
el capítulo empezaba hoja nueva después de otro contenido, el relleno de
corte quedaba entre el borde y el contenido, y la raya se quedaba sola al
pie de la hoja anterior. Ahora va en `::before`, que baja con el
contenido (mismo criterio que las cajas, ADR-0018).

## Formato de archivo

Esquema 18 → 19: nodo nuevo, aditivo (aviso `newerSchema` en una app
anterior, que lo perdería al guardar).

## Pruebas

`tests/e2e/document-index.spec.ts` (4): contenido con capítulos, títulos
y hojas, que se rehace al renombrar y lleva al título con un clic;
índices de figuras y tablas (vacíos, y con lo numerado y su hoja real);
la raya del capítulo en su hoja nueva; axe. `project.spec.ts`: un índice
de esquema 19 se rehace al abrir y se guarda sin sus entradas.

## Pendiente

- Un índice más largo que una hoja no se parte: pasa entero a la hoja
  siguiente y desborda (es un átomo, una sola unidad de corte).
- Números de página con el formato del pie de página (romanos en el
  prefacio, etc.).
- Índice alfabético (de términos) y de ejemplos.
