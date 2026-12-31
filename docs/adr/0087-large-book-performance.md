# ADR-0087: Rendimiento con un libro grande

## Estado

Aceptada (2026-12-30). Hecha la medición y los primeros arreglos; quedan
pendientes abajo.

## Contexto

El presupuesto (PERFORMANCE_BUDGET.md) pedía documentos de estrés, pero
nunca se había medido un libro completo. Un banco nuevo lo midió y
encontró que escribir al principio de un libro era inutilizable: con 23
páginas cada tecla tardaba ~10 s en verse; con 276, más de 8 s.

## Banco

`tests/perf/large-book.spec.ts` con `playwright.perf.config.ts` (fuera de
la suite): `BOOK_CHAPTERS=12 npx playwright test -c playwright.perf.config.ts`.
El libro (`largeBook.ts`, determinista) tiene por capítulo 6 secciones de
20 párrafos de ~90 palabras, ecuaciones numeradas, tablas, diagramas,
notas al pie, referencias cruzadas, citas y 12 problemas con respuesta.
Mide abrir (pegar hasta que la paginación se asienta), memoria del montón
de JS, latencia de cada tecla (del `beforeinput` al cuadro pintado) al
principio, en medio y al final, y repaginar tras Enter. Escribe
`test-results/perf-N.json`.

## Causas y arreglos (perfil de CPU de Chromium)

1. **Cada pasada de paginación medía todos los párrafos** con un clon que
   entraba y salía del DOM: cada alta y baja invalidaba el layout y la
   siguiente medición recalculaba el documento entero (crece con el
   cuadrado del tamaño). Ahora los renglones se guardan por nodo de
   ProseMirror (inmutable: un párrafo sin cambios es el mismo objeto) con
   la firma de ancho, escala y tipografía; solo se mide el párrafo
   editado. La posición de cada renglón se guarda relativa al párrafo
   (`posAtDOM` suma todo lo anterior).
2. **El libro se serializaba a HTML con cada tecla** (`getHTML` en
   `onTransaction`, ~180 ms en 276 páginas). Ahora se pide al guardar
   (`currentContent`, `registerContentReader`).
3. **Repaginar en segundo plano**: si medir tarda más de 40 ms, mientras
   se escribe se espera una pausa de 400 ms; los cortes anteriores se
   quedan. En documentos cortos es inmediato, como antes.
4. **Alto de notas al pie** guardado entre pasadas (antes se medía cada
   nota en cada pasada).
5. **Ortografía**: cada palabra nueva que llegaba del revisor rehacía las
   marcas de todo el libro; ahora solo los bloques que la contienen.
6. **Medir en lote al abrir**: los párrafos que no están en la caché se
   miden juntos (leer todo, meter todos los clones en un solo contenedor,
   medir, sacarlo), no alternando escribir y leer el DOM. El clon copia
   del párrafo los estilos que deciden dónde corta cada renglón (fuente,
   interlineado, espaciado, sangría, guiones, idioma).
7. **Un solo `Range`**: la búsqueda binaria de cada renglón creaba un
   `Range` por paso; cada `Range` vivo se actualiza con cada cambio del
   DOM hasta que lo recoge la basura, así que miles de ellos volvían lenta
   cualquier alta o baja de nodos (crear las 276 hojas costaba 1.7 s).
8. **Umbral de un cuadro**: se repagina en la pausa cuando medir tarda más
   de 16 ms (antes 40 ms; con la medición más rápida, un libro de 69
   páginas quedaba justo abajo y repaginaba con cada tecla).
9. **Reparto que se retoma**: corregir viudas y huérfanas repetía el
   reparto entero hasta 50 veces. Ahora el estado se guarda al empezar
   cada hoja y cada corrección retoma desde la hoja donde cae (lo anterior
   no cambia). Se verificó contra el reparto completo en cada llamada
   (502 repartos del libro de prueba y las suites de paginación: cero
   diferencias) antes de quitar la comparación.
10. **Una firma por párrafo y pasada**: la caché y la medición usaban cada
    una su `getComputedStyle`; los nodos de texto solo se recorren si
    hace falta convertir un renglón nuevo a posición.
11. **Costo recordado que baja de a poco**: la pasada de control (todo en
    caché) es barata aunque el ciclo entero no lo sea; tomar solo la
    última hacía que la tecla siguiente repaginara al momento (69 páginas:
    a veces 100 ms en vez de 26).
12. **La paginación se estabiliza tras un Enter** (antes 7 pasadas, tope
    de 6; ahora 3: la del cambio, una de ajuste y la que confirma). Se
    comparó, bloque por bloque, el alto natural medido en cada pasada con
    el de la anterior; tres causas:
    - el clon de un párrafo partido era de solo texto: no contaba el
      ancho de «(3.2)», «[1]» o una llamada de nota, y sus renglones no
      eran los del párrafo. Ahora el clon lleva el contenido con sus
      marcas, y cada elemento no editable es un hueco de su ancho real
      (que entra en la firma de la caché);
    - el resto del párrafo en otra hoja era un `span` en bloque: lo que
      venía después (la llamada de nota, el `<br>` de ProseMirror)
      formaba renglones de más. Ahora el hueco es su `::before` en
      bloque y el `span` sigue en línea;
    - el relleno de corte de una fila de tabla reemplazaba el relleno
      propio de la celda (2 px) en lugar de sumarse: la fila medía
      distinto al empezar hoja y el corte oscilaba entre dos filas.
    De paso, el margen de arriba de una ecuación de bloque va en su
    contenedor (dentro, el relleno de corte impedía que se juntara con
    el del párrafo anterior), y el libro de prueba escribe sus
    ecuaciones bien (llevaban `\\dot` con dos barras).

13. **Cada tecla ya no recorre el libro entero.** El perfil mostraba
    varios trabajos que repetían todo el documento con cada transacción:
    - la paginación rehacía todas sus decoraciones; ahora las traslada
      (`DecorationSet.map`) hasta la medición siguiente, y ProseMirror
      ya no compara un conjunto nuevo bloque por bloque;
    - numeración, citas y respuestas rehacían las suyas en cada redibujo;
      ahora se arman al hacer falta y, tras una edición de solo texto
      dentro de un párrafo (`isPlainTextEdit`), se trasladan
      (`cachedDecorations`, `editScope.ts`). Escribir en la bibliografía
      sí las rehace (las citas muestran autor y año);
    - la revisión de ids repetidos no corre si solo se escribió texto;
    - el conteo de palabras y el esquema de Navegación se guardan por
      bloque de primer nivel (los nodos que no cambian son los mismos);
    - la cinta entera se rehacía porque la lista de capas leía el
      diagrama activo, que sigue cada transacción; ahora recibe solo el
      número de capas;
    - la ortografía despachaba una transacción con cada respuesta del
      diccionario aunque no cambiara ninguna marca; ahora no.
14. **Cada pasada de paginación, lineal.** El perfil de un Enter mostraba
    dos costos cuadráticos:
    - `doc.nodeAt(pos)` y `view.nodeDOM(pos)`, una vez por bloque,
      buscan el bloque recorriendo los hijos desde el principio
      (`Fragment.findIndex`, `ViewDesc.descAt`). Ahora `blockLookup`
      empareja en una sola pasada los hijos del documento con los de
      `view.dom` por `pmViewDesc` (el enlace del DOM a su vista que pone
      ProseMirror; no es API pública, así que todo lo que no empareja
      toma el camino normal). Se comprobó que da los mismos nodos y DOM
      que `nodeAt`/`nodeDOM` en cada bloque.
    - Viudas y huérfanas (punto 12): cada corrección repartía desde su
      hoja hasta el final del libro y luego buscaba la siguiente en todas
      las unidades, hasta 50 veces por pasada. Ahora el reparto la
      detecta en el momento en que la unidad siguiente empieza hoja y
      retoma solo desde la hoja de la cadena. Con el mismo tope de 50
      da exactamente los mismos cortes (comparados uno por uno en el
      libro de 277 páginas, antes y después de un Enter); como cada
      corrección ya es barata, el tope sube y ya se corrigen también las
      de las últimas hojas de un libro largo (antes, las 8 últimas hojas
      del libro de prueba quedaban sin corregir).

## Resultados (Chromium de Playwright, Linux, contenedor de desarrollo)

| Libro        | Páginas | Tecla al principio (mediana) | Antes              | Abrir  | Antes  |
| ------------ | ------- | ---------------------------- | ------------------ | ------ | ------ |
| 1 capítulo   | 23      | 7 ms                         | 9 985 ms           | 0.7 s  | 1.08 s |
| 3 capítulos  | 70      | 12 ms                        | 19 836 ms          | 1.0 s  | 1.75 s |
| 12 capítulos | 277     | 33 ms (p95 48)               | 8 423 ms (en cola) | 2.2 s  | 8.2 s  |

277 páginas: tecla en medio 36 ms, al final 28 ms (antes de la
sección 13: 89, 85 y 73 ms; antes de la 14: 53, 62 y 46 ms); repaginar
tras Enter 0.6 s (antes de la 14: 0.9 s; antes de todo: 1.8 s), de los
que 0.4 s son la pausa de escritura a propósito; 70 páginas: 0.5 s;
montón de JS 34 MB (vacío 15.5 MB). Las cifras varían ±10 % entre corridas. (Con las
ecuaciones del libro de prueba bien escritas hay una página más.)

## Pendiente

- Repaginar tras un Enter en 277 páginas: la pausa de escritura
  (0.4 s, a propósito: medir cuesta más de 16 ms) y 3 pasadas de
  ~70 ms de JavaScript más el estilo y la distribución del navegador.
  Cada pasada todavía lee la posición de cada bloque del libro.
- ~35 ms por tecla en 277 páginas. Lo que queda: ProseMirror busca las
  decoraciones de cada bloque de primer nivel recorriendo la lista
  entera (`DecorationSet.forChild`, ~1 670 bloques × las decoraciones
  de nodo), y el estilo y la distribución del navegador sobre un DOM de
  277 hojas.
- Medir en la máquina base de 4 GB (estos números son de una máquina de
  desarrollo).
