# Formato de archivo

Detalle operativo en skill [[local-first-architecture]]. Decisión formal en
[ADR-0002](adr/0002-file-format-baseline.md).

## Estado

Baseline inicial definido en M00/M01; el esquema completo se formaliza en M04
(modelo de documento) y M06 (persistencia). Este documento se actualiza en
cada cambio de esquema.

Desde M06, guardar/abrir un archivo `.engnb` real en disco funciona de verdad
dentro de la app empaquetada de Tauri (ver `app/src/lib/shell/persistence.ts`
y `app/src-tauri/capabilities/default.json`), verificado contra el binario
nativo (`npm run tauri build -- --no-bundle`), no solo en el navegador de
pruebas. El contenido serializado sigue siendo el HTML de Tiptap
(`editor.getHTML()`), no todavía el modelo de bloques de
[DOCUMENT_MODEL.md](DOCUMENT_MODEL.md) — eso llega con M07+.

### Biblioteca de plantillas personales (B05.4)

IndexedDB local (`scientific-ink-templates` / `templates`) almacena
copias del payload de documento con identidad propia de plantilla.
Por defecto guarda formato de página, estilos, encabezados/pies y un
párrafo vacío; incluir contenido copia el HTML completo. No conserva
la ruta ni la identidad del documento origen. No se sincroniza ni se
exporta la biblioteca todavía. No cambia el esquema del documento.

### Esquema actual (versión 52, ADR-0114)

- Carga y par de un átomo: un texto suelto (`"figure": "text"`) con
  `"mark": "charge"` (texto + o −) o `"mark": "pair"` (texto «··» o «∶»,
  que se dibuja como dos puntos). Es del átomo que tiene al lado (a 15
  unidades o menos) y no cuenta como su símbolo.
- Flecha de mecanismo: una línea con `"arrowEnd": true`, `"bend"` y
  `"mech": { "from": E, "to": E }`, donde E es `{ "bond": id }` (la mitad
  del enlace), `{ "bond": id, "end": 1 | 2 }` (un átomo) o
  `{ "mark": id }` (un par). Sus `x1`…`y2` se rehacen de E al abrir y al
  guardar; si E ya no está, se quedan.
- Una versión anterior conserva los campos y los muestra como texto y
  como una curva fija. Probado en `project.spec.ts` («esquema 52»).

### Esquema 51 (ADR-0113)

- Cuña de estereoquímica de un enlace: `"stereo"`: `"wedge"` (cuña llena,
  hacia el lector) o `"hash"` (cuña punteada, hacia atrás) en una línea
  con `"bond": 1`. Es angosta en el extremo 1.
- El símbolo de un átomo es un texto suelto cuya caja contiene el átomo,
  con la primera letra sobre él (antes, centrado en él; los dos se leen).
- Una versión anterior conserva el campo al guardar, pero dibuja un
  enlace sencillo. Probado en `project.spec.ts` («esquema 51»).

### Esquema 50 (ADR-0112)

- Enlace de una molécula: una línea de `data-shapes` con `"bond"`: 1
  (sencillo), 2 (doble) o 3 (triple). Sus extremos son los átomos; el
  símbolo de un átomo es un texto suelto (`"figure": "text"`) centrado en
  él.
- Una versión anterior conserva el campo al guardar, porque las formas
  son JSON opaco, pero dibuja una sola raya. Probado en `project.spec.ts`
  («esquema 50»).

### Esquema 49 (ADR-0101)

- Índice de ejemplos: `div[data-document-index="examples"]`, vacío como
  los demás índices (lo que muestra se rehace al abrir). Lista las cajas
  de Ejemplo (`data-textbook-box="example"`) con su número y su título.
- Una versión anterior lo leería como Contenido (avisa `newerSchema`).

### Esquema 48 (ADR-0096)

- Fórmula de tabla: `span[data-table-formula]`, un nodo en línea dentro
  de una celda. Lleva:
  - `data-table-formula`: la fórmula tal como se escribió (hasta 500
    caracteres), en español o en inglés (`=SUMA(ARRIBA)`, `=A2*B2`).
  - `data-formula-decimals` (opcional): decimales fijos, de 0 a 10. Si
    falta, automático (hasta 15 cifras significativas).
  - Datos en caché, como el resultado de un campo de Word; los escribe la
    app de escritorio con el núcleo de Rust:
    - `data-formula-result`: el último resultado.
    - `data-formula-error`: su diagnóstico.
    - `data-formula-word`: el código de campo de Word en inglés.
  - El texto de dentro es el resultado.
- Una versión anterior perdería la fórmula al guardar (avisa
  `newerSchema`).

### Esquema 47 (ADR-0092)

- Respuestas de un comentario: `data-comment-replies` en
  `span[data-comment-id]`, JSON: lista de
  `{"id","text","author","date"}` en orden (hasta 100). Va igual en
  todos los tramos del comentario. Entradas mal formadas se descartan.
  Una versión anterior perdería las respuestas al guardar (avisa
  `newerSchema`).

### Esquema 46 (ADR-0091)

- Cambio de bloque: `data-block-change` en la ecuación en bloque, la
  imagen (`figure`), el diagrama, el circuito, el cuerpo libre, la
  gráfica, el cálculo y el bloque de código (`pre`). Es JSON:
  `{"kind":"insertion|deletion|replace","id","author","date","before"}`;
  `before` (solo en `replace`) es el bloque de antes en el JSON de
  ProseMirror, para rechazar el cambio. Lo pone Comparar (ADR-0085);
  Revisar lo acepta o rechaza. Un JSON ilegible se lee como sin cambio.
  Una versión anterior perdería la marca al guardar (avisa
  `newerSchema`).

### Esquema 45 (ADR-0088)

- Solución de un problema: `div[data-problem-solution]` con
  `data-solution-id`, al final del `li` de una caja de Problemas. Su
  contenido son bloques comunes.

La edición (alumno o profesor) no va en el archivo: es un ajuste de la
vista de este equipo. Una versión anterior perdería la solución al
guardar (avisa `newerSchema`).

### Esquema 44 (ADR-0080 y ADR-0081)

- Referencia importada de BibTeX: `data-bibtex` en `p[data-ref-id]`, la
  entrada tal como venía (`@book{clave, …}`). Ausente: escrita a mano.
- Figura en página aparte: `data-ink-wrap="page"`.

Una versión anterior ignora la entrada (la referencia queda igual) y
deja la figura en línea. El espaciado igual en diagramas (ADR-0078) y
mover capítulos (ADR-0079) no cambian el archivo. Probado en
`project.spec.ts` («esquema 44»).

### Esquema 43 (ADR-0074)

- Figura arriba o abajo de la página: `data-ink-wrap="top"` o
  `"bottom"` en `figure[data-ink-figure]` y en el diagrama
  (`div[data-diagram]`), además de `left` y `right` (ADR-0040).

Una versión anterior deja la figura en línea. Reordenar secciones
(ADR-0075), importar BibTeX (ADR-0076) y la vista de dos páginas
(ADR-0077) no cambian el archivo. Probado en `project.spec.ts`
(«esquema 43»).

### Esquema 42 (ADR-0071 y ADR-0072)

- Vínculo a un lugar del documento: `<a href="#id">`, con el id de un
  título, una figura, una tabla o una ecuación.
- Relleno rayado de una figura de diagrama: `"fill": "hatch"` en la
  forma (dentro de `data-shapes`).

Una versión anterior quitaría el vínculo `#id` (el texto queda) y
dibujaría la figura rayada con el blanco de la hoja. Símbolos,
autocorrección (ADR-0070) y mover figuras (ADR-0073) no cambian el
archivo. Probado en `project.spec.ts` («esquema 42»).

### Esquema 41 (ADR-0066, ADR-0067 y ADR-0069)

- Referencia a página: la referencia cruzada (`<span data-xref>`) lleva
  `data-xref-page` (vacío; cuenta que esté). Ausente: el número del
  destino, como antes.
- Salto de columna: `<div data-column-break>` dentro de
  `<div data-columns>`.
- Cuadro de texto: `<aside data-text-box data-ink-wrap="left|right"
  data-width="30|40|50">` con bloques adentro (párrafos, listas,
  ecuaciones, títulos).

Una versión anterior mostraría el número del destino en vez de la
página, no conocería el salto de columna y dejaría el texto del cuadro
como párrafos normales. «Ordenar tabla» (ADR-0068) no cambia el
archivo.

### Esquema 40 (ADR-0063 y ADR-0065)

- Estilo de numeración de una lista: `data-list-style` en `<ol>`, uno de
  `decimalParen` (1)), `lowerAlpha` (a)), `lowerRoman` (i)), `upperAlpha`
  (A.) o `upperRoman` (I.). Ausente: «1.», y las anidadas 1. › a. › i.
- Alinear al punto decimal: atributo `data-decimal-align` (vacío; cuenta
  que esté) en cada celda `<td>` del cuerpo de la columna. Ausente: a la
  izquierda.

Una versión anterior pondría «1.» en esas listas y alinearía esas celdas
a la izquierda; el texto no se pierde. El índice con campos de Word
(ADR-0062) y «Tabla 3.1 (continuación)» (ADR-0064) solo cambian la hoja
y la exportación.

### Esquema 39 (ADR-0058 y ADR-0060)

- Ecuación alineada con un número por renglón: atributo
  `data-number-rows` (vacío; cuenta que esté) en el `mathBlock` numerado. Ausente: un número para toda la ecuación.
  Cada renglón se cita como `<id>#<renglón>` (`data-xref="e1#2"`); el id
  solo apunta al primer renglón.
- Subfiguras: `<div data-figure-group data-figure-group-id="<uuid>"
  data-caption="pie del conjunto">` con dos a cuatro figuras adentro
  (imagen, diagrama, gráfica, circuito o cuerpo libre), tal como irían
  sueltas. El conjunto siempre se numera; cada figura de adentro es su
  número con letra («Figura 3.2b») y conserva su propio id y su pie.

Una versión anterior perdería el número por renglón (quedaría un número)
y no reconocería el grupo: sus figuras quedarían sueltas o se perderían.
Los títulos numerados con la lista de Word (ADR-0059) y el encabezado de
la hoja horizontal (ADR-0061) solo cambian la exportación. Probado en
`project.spec.ts` («esquema 39»).

### Esquema 38 (ADR-0054 a ADR-0057)

- `sectionNumbers` (booleano, en la raíz): títulos numerados (3.1,
  3.1.2). Ausente: sin números. Cada título lleva `data-heading-id`
  estable, para las referencias cruzadas.
- Tabla: `<table data-table-style="grid|book">` (ausente: con renglones)
  y celdas con `data-cell-bg="gray|blue|amber|green"`. El ancho de
  columna es el `colwidth` de siempre (px).
- Ecuación alineada: un `mathBlock` cuyo `data-latex` es
  `\begin{aligned}…\end{aligned}`. No es un nodo nuevo.
- Párrafo y título: `data-ink-space-before` y `data-ink-space-after`
  (0, 6, 12, 18 o 24 pt) y `data-ink-keep-next`.

Una versión anterior perdería los títulos numerados, el estilo y el
sombreado de las tablas, el espacio y «conservar con el siguiente». La
ecuación alineada se conserva (es LaTeX). Probado en `project.spec.ts`
(«esquema 38») y en las pruebas de cada función.

### Esquema 37 (ADR-0050, ADR-0051 y ADR-0052)

- `watermark` (texto de hasta 40 caracteres, en la raíz del archivo):
  marca de agua de cada hoja. Ausente o vacío: sin marca.
- `lineNumbers` (`"page"` o `"continuous"`, en la raíz): números de
  renglón. Ausente: sin números.
- Letra capitular: `<p data-drop-cap="2|3">`. Ausente: sin letra
  capitular.

Una versión anterior perdería las tres. Probado en `project.spec.ts`
(«esquema 37»; la letra capitular, en `drop-cap.spec.ts` y las
exportaciones).

### Esquema 36 (ADR-0045 y ADR-0046: problemas y cantidades)

- Problema con dificultad: `<li data-difficulty="1|2|3">` en la lista de
  una caja de Problemas. Si falta, no lleva marca.
- Cantidad con unidad:
  `<span data-quantity-value="9.81" data-quantity-unit="m/s^2">9.81 m/s²</span>`.
  Valor y unidad se guardan tal como se escribieron (60 caracteres como
  máximo cada uno). El texto de dentro solo sirve para leer el archivo
  sin la app.

Una versión anterior perdería la dificultad y las cantidades. Probado en
`project.spec.ts` («esquema 36»). El código con colores (ADR-0047) no
cambia el esquema: el lenguaje ya se guardaba en
`<pre><code class="language-…">`.

### Esquema 35 (ADR-0048: separación con guion)

- `hyphenation` (booleano, en la raíz del archivo): separación con guion
  al final del renglón. Ausente, no.

Una versión anterior perdería la opción. Probado en `project.spec.ts`
(«esquema 35»).

### Esquema 34 (ADR-0044: notas al margen)

- Nota al margen: `<span data-margin-note-id="…"><span class="margin-note-body">texto</span></span>`
  en el renglón. El cuerpo admite texto con formato y ecuaciones en
  línea, como la nota al pie.

Una versión anterior perdería la nota. Probado en `project.spec.ts`
(«esquema 34»).

### Esquema 33 (ADR-0043: empezar la numeración en otro número)

- `headerFooter.pageStart`: entero de 1 a 9999, el primer número en
  arábigos (con romanos, el del primer capítulo). Ausente o inválido, 1.

Un archivo del esquema 32 no tiene el campo y numera desde 1. Una
versión anterior perdería el campo al guardar. Probado en
`project.spec.ts` («esquema 33»).

### Esquema 32 (ADR-0042: Nota, Advertencia, Objetivos, Resumen)

- `data-textbook-box` acepta además `note`, `warning`, `objectives` y
  `summary`: cajas sin número, con `data-box-title` opcional.

Un archivo del esquema 31 no tiene estas cajas y abre igual. Una versión
anterior las leería como Ejemplo y las numeraría.

### Esquema 31 (ADR-0041: recorte de imagen)

- `data-ink-crop="t r b l"` en `<img data-ink-image>`: lo que se quita de
  arriba, derecha, abajo e izquierda, en % entero (0–90) de la imagen
  original. `izquierda + derecha` y `arriba + abajo` no pasan de 90. El
  `src` sigue siendo la imagen entera. Sin el atributo, la imagen entera.

Un archivo del esquema 30 no tiene el atributo y abre con todas sus
imágenes enteras. Una versión anterior perdería el recorte al guardar y
mostraría la imagen entera. Probado en `project.spec.ts` («esquema 31»).

### Esquema 30 (ADR-0040: figura con el texto alrededor)

- `data-ink-wrap="left"` o `"right"` en `<figure data-ink-figure>` (imagen)
  o en `<div data-diagram>` (diagrama): la figura flota a ese lado y el
  texto corre junto a ella. Sin el atributo, en línea.

Un archivo del esquema 29 no tiene el atributo y abre con todas sus
figuras en línea. Una versión anterior perdería el atributo al guardar.
Probado en `project.spec.ts` («esquema 30»).

### Esquema 29 (ADR-0039: libro a doble cara)

Campos nuevos de `headerFooter`, todos opcionales:

- `twoSided: true`: páginas pares e impares (márgenes espejo).
- `gutter`: `"none"`, `"small"`, `"medium"` o `"large"` (0, 5, 10 o
  15 mm; por omisión `"medium"`). Solo cuenta con `twoSided`.
- `chaptersOnRight: true`: cada capítulo empieza en página impar.
- `differentOddEven: true`: las páginas pares usan `even`.
- `even: { header: {left, center, right}, footer: {…} }`: celdas de las
  páginas pares.
- Campo `{capítulo}` (o `{chapter}`) en cualquier celda.

Un archivo del esquema 28 no tiene nada de esto y abre a una sola cara.
Una versión anterior perdería estos campos al guardar. Probado en
`project.spec.ts` («esquema 29»).

### Esquema 28 (ADR-0032: cambios de formato)

- **Cambio de formato:** `<span class="change-fmt" data-change-id="…"
  data-change-author="…" data-change-date="…"
  data-change-before='[{"type":"italic"}]'>` sobre el texto.
  `data-change-before` lleva las marcas de formato de antes, en JSON de
  ProseMirror (hasta 2000 caracteres).

Un archivo del esquema 27 no tiene esto y se abre igual. Una versión
anterior perdería la marca y dejaría el formato nuevo. Probado en
`project.spec.ts` ("esquema 28").

### Esquema 27 (ADR-0031: control de cambios)

- **Insertado:** `<span class="change-ins" data-change-id="…"
  data-change-author="…" data-change-date="2026-12-25T10:00:00.000Z">`
  sobre el texto insertado.
- **Eliminado:** `<span class="change-del" …>` con los mismos datos,
  sobre el texto eliminado, que sigue en el documento hasta que se
  acepta.
- Un cambio con varios formatos va en varios `span` con el mismo id.
- Se leen también `<ins>` y `<del>` con esos datos.
- El `title` del `span` (quién y cuándo) es de vista: no se lee.

Un archivo del esquema 26 no tiene nada de esto y se abre igual. Una
versión anterior mostraría lo eliminado como texto normal. Probado en
`project.spec.ts` ("esquema 27").

### Esquema 26 (ADR-0027: comentarios)

- **Comentario:** `<span data-comment-id="…" data-comment-text="…"
  data-comment-author="…" data-comment-date="2026-12-25T10:00:00.000Z"
  data-comment-resolved="true">` sobre el texto comentado.
  - Si el texto comentado tiene varios formatos, el comentario va en
    varios `span` con el mismo id y los mismos datos.
  - `resolved` solo aparece cuando es verdadero.
  - El texto del comentario llega hasta 4000 caracteres.
- Dos comentarios pueden cubrir el mismo texto: se anidan los `span`.

Un archivo del esquema 25 no tiene nada de esto y se abre igual. Una
versión anterior perdería los comentarios sin avisar. Probado en
`project.spec.ts` ("esquema 26").

### Esquema 25 (ADR-0026: cajas de Definición y Teorema)

- **Caja de Definición o Teorema:** `<div data-textbook-box="definition">` o
  `<div data-textbook-box="theorem">`, con `data-box-id` y `data-box-title`
  opcional, igual que un Ejemplo. Se numeran por capítulo, cada una con su
  propio contador.

Un archivo del esquema 24 no tiene nada de esto y se abre igual. Una
versión anterior abriría estas cajas como Ejemplo (por eso el cambio de
esquema). Probado en `project.spec.ts` ("esquema 25").

### Esquema 24 (ADR-0024: portada, apéndices, respuestas)

- **Portada:** `<div data-title-page>` con sus párrafos, siempre el primer
  bloque del documento.
- **Apéndice:** `data-chapter-appendix="true"` en la marca de capítulo.
- **Respuesta de un problema:** `<span data-answer-id="…"><span class="answer-body">…</span></span>`
  dentro del problema (texto con formato y ecuaciones en línea).
- **Bloque de respuestas:** `<div data-answer-list data-answer-list-id="…">`,
  vacío (lo que muestra se rehace al abrir).

Un archivo del esquema 23 no tiene nada de esto y se abre igual. Probado
en `project.spec.ts` ("esquema 24").

### Esquema 23 (ADR-0023: índice alfabético, nomenclatura, glosario)

- **Entrada del índice alfabético:** `<span data-index-term="Entalpía: de formación">…</span>`
  sobre el texto marcado (subentrada después de dos puntos).
- **Índice alfabético:** `div[data-document-index="terms"]`, vacío como los
  otros índices (lo que muestra se rehace al abrir).
- **Nomenclatura y glosario:** `<div data-term-list="symbols|glossary">`
  con una `<p data-term-entry>` por renglón; en la nomenclatura, el
  símbolo es la primera ecuación en línea del renglón.

Un archivo del esquema 22 no tiene nada de esto y se abre igual. Probado
en `project.spec.ts` ("esquema 23").

### Esquema 22 (ADR-0022: notas al final, autor-año, romanos)

- **Notas al final del capítulo:** `<div data-chapter-notes="" data-notes-id="<uuid>"></div>`,
  vacío (lo que muestra se rehace al abrir). Las notas al pie de su
  capítulo se listan ahí y no al pie de la hoja.
- **Estilo de citas:** `data-citation-style="author-year"` en
  `div[data-bibliography]` (sin el atributo, numérico). Una cita con el
  autor en el texto lleva `data-cite-narrative=""` en `span[data-cite]`.
- **Principio en romanos:** `headerFooter.frontMatterRoman: true` (ausente
  o falso: todas las hojas en números arábigos).

Un archivo del esquema 21 no tiene nada de esto y se abre igual. Probado
en `project.spec.ts` ("esquema 22").

### Esquema 21 (ADR-0021: notas al pie con formato)

El texto de una nota al pie es contenido con formato (negrita, cursiva,
subíndice, superíndice, ecuaciones en línea):
`<sup data-footnote-id="<uuid>"><span class="footnote-body">Ver
<strong>Çengel</strong> y <span data-math-inline data-latex="…"></span></span></sup>`.
Un archivo del esquema 20, con el texto en `data-footnote-text`, se lee
como texto plano y se guarda en la forma nueva. Probado en
`project.spec.ts` ("esquema 20" y "esquema 21").

### Esquema 20 (ADR-0020: notas al pie, citas, dos columnas)

Cuatro elementos nuevos, todos aditivos (migración 19 → 20 sin cambios;
una app anterior los perdería al guardar, por eso avisa `newerSchema`):

- Nota al pie: `<sup data-footnote-id="<uuid>" data-footnote-text="…">`,
  átomo en línea sin contenido; el texto (hasta 1000 caracteres) va en el
  atributo. El número no se guarda: sale del orden en el documento.
- Bibliografía: `<div data-bibliography>` con uno o más
  `<p data-ref-id="<uuid>">texto de la referencia</p>`. Una por documento.
- Cita: `<span data-cite="<uuid de la referencia>">`, sin contenido; el
  número ("[2]") se calcula. Si la referencia no existe se muestra "[?]".
- Dos columnas: `<div data-columns="2">` con bloques comunes adentro.

Probado en `project.spec.ts` ("esquema 20").

### Esquema 19 (ADR-0019: índices automáticos)

Bloque nuevo `<div data-document-index="contents|figures|tables"
data-index-id="<uuid>">`, sin contenido: las entradas y sus hojas se
calculan al abrir y con cada cambio. Un tipo desconocido se lee como
`contents`. Migración 18 → 19 aditiva; una app anterior perdería el
índice al guardar (aviso `newerSchema`). Probado en `project.spec.ts`.

### Esquema 18 (ADR-0018: cajas de Ejemplo y Problemas)

Nodo de bloque nuevo `<div data-textbook-box="example|problems"
data-box-id="<uuid>" data-box-title="…">` que contiene bloques comunes
(párrafos, listas, ecuaciones, diagramas, tablas). El encabezado y los
números ("Ejemplo 3.1", "3.2") no se guardan: se calculan al abrir. Un
tipo desconocido se lee como `example`; una caja sin id recibe uno.
Migración 17 → 18 aditiva. Una app anterior perdería las cajas al
guardar; por eso avisa `newerSchema`. Probado en `project.spec.ts`.

### Esquema 17 (ADR-0017: numeración y referencias cruzadas)

Atributos optativos nuevos: `data-caption` (pie de figura en
`diagram`, `plot`, `circuit` y `freeBody`; título de tabla en `<table>`;
hasta 500 caracteres), `data-numbered="true"` en `div[data-math-block]`,
id estable `data-table-id` en `<table>` y `data-image-id` en la figura de
imagen. Nodo en línea nuevo: `<span data-xref="<id>">`, una referencia
cruzada al bloque con ese id. Los números ("Figura 3.2", "(3.5)") **no**
se guardan: se recalculan del orden del documento al abrir. Migración
16 → 17 aditiva: sin pie no hay número, y tablas e imágenes reciben id
al leerse. Una app anterior perdería las referencias al guardar; por eso
avisa `newerSchema`. Probado en `project.spec.ts` (abrir, mostrar y
guardar un archivo de esquema 17).

### Esquema 16 (M10.4b: gráficas vinculadas)

El nodo `div[data-plot]` admite `data-kind="linked"` y los atributos
`data-dataset-id`, `data-x-column-id` y `data-y-column-id` con UUID.
La fuente debe ser una tabla del mismo documento con identidad única.
Las muestras SI y los diagnósticos son derivados, no se serializan.
Migración 15 → 16 aditiva: las gráficas anteriores conservan su tipo
y puntos propios. Una versión anterior no interpreta el tipo nuevo;
debe advertir de esquema desconocido. El selector de fuentes se
añadirá en M10.4c. Prueba de reapertura y edición con IPC simulado
pendiente de CI.

### Esquema 15 (M10.3c: datasets científicos)

Las tablas pueden llevar el atributo HTML opcional `data-ink-dataset`
con JSON versionado (versión interna 1): UUID de dataset, primera fila
como encabezado y columnas con UUID, etiqueta, tipo, unidad y política
decimal. Cada celda de la tabla lleva `data-ink-column-id` cuando
pertenece a un dataset. El texto literal sigue siendo la autoridad;
no se serializan resultados de validación ni valores SI derivados.
Migración 14 → 15 aditiva: una tabla ordinaria no gana identidad ni
se convierte automáticamente. El mismo HTML viaja por guardado,
plantillas y recuperación. La app anterior puede perder los atributos
y debe advertir de un esquema más nuevo. Prueba de archivo simulado
añadida; validación nativa pendiente.

### Esquema 14 (B05.2: ajustes de estilos)

`styleOverrides` es un objeto opcional y disperso por rol semántico
(`p`, `h1`, `h2`, `h3`). Cada rol admite valores acotados de fuente,
tamaño en pt, peso, color semántico, alineación, interlineado y espacio
anterior/posterior en pt. Valores no reconocidos se ignoran; ausencia
hereda del perfil activo. No admite CSS arbitrario. Se guarda junto al
perfil, incluso en recuperación. El HTML y las marcas directas no
se modifican. Migración 13 → 14 aditiva.

### Esquema 13 (B05.1: perfiles de estilo)

Campo opcional `styleProfile` en el JSON: `classic`, `editorial` o
`technical`. Ausente o desconocido → `classic`, que reproduce la
apariencia de los esquemas anteriores. El HTML no cambia: el perfil
aplica valores CSS acotados a cada documento y conserva el formato
directo. Se usa el mismo payload para guardado y recuperación.
Migración 12 → 13 aditiva; el lector antiguo debe advertir que no
conserva perfiles. Plantillas existentes pueden elegir su perfil.

### Esquema 12 (B04.2b: redimensionamiento)

B04.3 reutiliza la marca HTML `a[href]` de StarterKit sin cambiar el
esquema. Solo destinos HTTP, HTTPS y mailto explícitos; otros destinos
no se importan como enlaces activos. No se serializa estado del diálogo.

El atributo `data-ink-width` acepta enteros del 10 al 100 (porcentaje de
la zona de texto). Los cuatro valores anteriores siguen siendo válidos.
Migración 11 → 12 aditiva, sin reescribir figuras existentes. Versiones
anteriores no conservan anchos fuera de sus presets y deben advertir
del esquema nuevo. Las manijas y el estado de arrastre son solo UI;
no se serializan. El alto se deriva de las proporciones originales.

### Esquema 11 (B04: imagen portable)

Figura atómica `figure[data-ink-figure]` con `img[data-ink-image]` y
`figcaption` opcional de texto plano (máximo 500 caracteres). También
lee el nodo de imagen suelto de la primera implementación de B04.1,
sin pie. El inspector permite modificar texto alternativo y ancho.
La imagen raster tiene `src` data URL
PNG/JPEG/WebP embebido, `alt` y `data-ink-width` (25/50/75/100 %).
No hay rutas externas ni SVG. Importación local limitada a 5 MiB y 16
megapíxeles por archivo; el lector valida formato y limita la longitud
del data URL. Los bytes aumentan el tamaño de JSON en aproximadamente
un tercio. Migración 10 → 11 aditiva, sin cambios a documentos antiguos.
Pruebas de apertura/guardado simuladas añadidas; límites acumulados,
rendimiento, impresión y validación nativa pendientes.

### Esquema 10 (B02: párrafo)

Párrafos y títulos admiten los atributos opcionales `data-ink-align`
(left/center/right/justify), `data-ink-line-height` (1/1.15/1.5/2),
`data-ink-indent` (0/6/12/18 mm) y `data-ink-first-line` (0/5/10/15 mm).
El CSS se genera exclusivamente desde estos valores admitidos; si faltan
o son inválidos se conserva el estilo heredado. No cambian los márgenes
del papel ni la estructura de las tablas. Migración 9 → 10 aditiva:
el contenido anterior se lee igual. Una versión antigua puede perder
el formato nuevo al guardar y debe advertirlo. Prueba de round-trip con
IPC/disco simulados añadida; CI, impresión y prueba nativa pendientes.

### Esquema 9 (B01: tipografía)

Añade marcas independientes de texto, representadas por spans con
`data-ink-font`, `data-ink-size`, `data-ink-color`, `data-ink-highlight`
y estilo derivado de una lista cerrada, además de `sup` y `sub`.
Familias locales: STIX Two Text, IBM Plex Sans y IBM Plex Mono; tamaños
en puntos y paleta fija. El valor ausente conserva el estilo heredado.
No se aplica CSS arbitrario de los atributos del archivo. Migración 8 → 9
aditiva: el contenido antiguo no necesita reescritura ni marcas nuevas.
Una versión anterior puede perder estas marcas, por lo que avisa de
esquema más nuevo. Prueba de reapertura con IPC/disco simulados pendiente
de CI; comprobación de impresión y archivo real pendiente.

### Esquema 8 (integración M07–M09)

Una ecuación en bloque puede participar en el cálculo vivo de forma optativa:

```html
<div data-math-block data-math-id="<uuid>" data-live="true" data-latex="V=I\cdot R"></div>
```

`data-live` ausente o distinto de `true` mantiene la notación sin evaluar.
`data-math-id` da identidad estable al bloque, independiente de los ids de
cálculos de texto. Migración 7 → 8: no se altera el LaTeX existente; los
bloques antiguos se abren inactivos y reciben un id al parsear su HTML.
Una aplicación anterior debe advertir que el esquema es más nuevo.
La salida numérica es derivada y no se guarda. Verificación de abrir/guardar
un archivo real y de compatibilidad nativa pendiente de ejecutar.

### Esquema 7 (M11: gráfica de función)

Igual que la 6; añade un nuevo bloque dentro de `content`, la gráfica de
función (M11, primera porción):

```html
<div data-plot data-plot-id="<uuid>" data-expression="sin(x)" data-variable="x" data-from="-10" data-to="10"></div>
```

`data-plot-id`: identidad estable (misma regla que un cálculo). `data-
expression`: la función de `data-variable` (por defecto `x`); `data-from`/
`data-to`: el rango que se traza. Se evalúa con el mismo núcleo que un
cálculo (`engineering-core::plot`, que reusa `expression.rs`) pero SOLO
con la variable independiente y constantes — todavía no referencia una
variable definida en otro bloque del documento (pendiente, ver
DOCUMENT_DESIGN.md §Gráfica de función). **Migración 6 → 7**: no hay que
reescribir nada; un archivo sin ningún `data-plot` simplemente no tiene
gráficas (comportamiento idéntico a antes). Una versión anterior abre un
archivo 7 con el aviso de esquema más nuevo (no conoce `data-plot`: lo
perdería al guardar). Verificado en la app nativa
(`app/scripts/native-plot-check.mjs`).

### Esquema 6 (ADR-0007 §3: visibilidad de tres niveles)

Igual que la 5; cambia cómo se guarda la visibilidad de un cálculo (ya no
solo privado/global) y añade la página como alcance de una privada:

```html
<div data-chapter-start data-chapter-id="<uuid>" data-chapter-title="Ensayo A"></div>
<div data-calculation data-calc-id="<uuid>" data-expression="R := 4.7" data-visibility="global"></div>
<div data-calculation data-calc-id="<uuid>" data-expression="I := 2.5" data-visibility="private"></div>
```

`data-visibility` en un cálculo: `private` (visible solo desde su propia
página, ADR-0008), `global` (visible desde cualquier capítulo) o ausente
(**pública**, el valor por defecto — visible en todo su capítulo, páginas
incluidas; es el comportamiento que el esquema 5 llamaba "privado"). La
página de un bloque no es un atributo suyo: se deriva de la marca
`data-page-start` más cercana antes de él, igual que el capítulo con
`data-chapter-start`. **Migración 5 → 6**: no hay que reescribir nada; un
archivo con `data-global="true"` (esquema 5) se lee como `global`, uno sin
ese atributo (o con cualquier otro valor) como pública — exactamente el
comportamiento de antes. Una versión anterior abre un archivo 6 con el
aviso de esquema más nuevo (no conoce `data-visibility` ni la privada por
página). Verificado en la app nativa
(`app/scripts/native-calculation-visibility-check.mjs`).

### Esquema 5 (ADR-0008: capítulos y alcances)

Igual que la 4; añade los **capítulos** dentro de `content` y la
visibilidad de un cálculo:

```html
<div data-chapter-start data-chapter-id="<uuid>" data-chapter-title="Ensayo A"></div>
<div data-calculation data-calc-id="<uuid>" data-expression="R := 4.7" data-global="true"></div>
```

Desde la marca `data-chapter-start` hasta la siguiente (de cualquier tipo)
o el final es un capítulo: empieza en hoja nueva y es el alcance de las
definiciones que contiene (ADR-0007 §3). `data-chapter-id`: identidad
estable (misma regla que las páginas y los cálculos — sin id o repetida
por un pegado, recibe una nueva al leerse). `data-chapter-title`: texto
libre, puede faltar (capítulo sin título). `data-global="true"` en un
cálculo lo hace visible desde cualquier capítulo, no solo el suyo
(ausente = privado, el valor por defecto). **Migración 4 → 5**: no hay que
reescribir nada; un archivo sin marcas de capítulo es un único capítulo
implícito (exactamente el comportamiento de antes) y sin `data-global` es
privado. Una versión anterior abre un archivo 5 con el aviso de esquema
más nuevo (no conoce capítulos ni la visibilidad). Verificado en la app
nativa (`app/scripts/native-chapters-check.mjs`).

### Manifiesto de proyecto (ADR-0008 §4, versión propia desde 2026-11-20)

Distinto del `schemaVersion` de cada `.engnb` de arriba: un **proyecto**
(carpeta con varios cuadernos) tiene su propio `manifest.json`, con su
propia versión:

```json
{ "schemaVersion": 1, "name": "Mi proyecto" }
```

Junto al manifiesto, una subcarpeta `notebooks/` con los `.engnb` del
proyecto (de las subcarpetas del documento maestro — `notebooks/`,
`models/`, `datasets/`, `simulations/`, `publications/`, `assets/`,
`references/` — esta porción solo crea y usa `notebooks/`). Sin paquete
comprimido (`.siproj`) todavía. Ver `app/src/lib/shell/projectFiles.ts`.

### Esquema 4 (ADR-0007: cálculo vivo)

Igual que la 3; cambian los bloques de cálculo dentro de `content`:

```html
<div data-calculation data-calc-id="<uuid>" data-expression="V := I * R"></div>
```

`data-calc-id`: identidad estable del bloque (las definiciones se
identifican por él). Un bloque sin id (archivos 1–3) recibe uno al leerse;
uno con el id de otro (pegado) recibe uno nuevo. `data-expression` puede
ser una definición `nombre := expresión`. Verificado en la app nativa
(`app/scripts/native-calculation-sheet-check.mjs`).

### Esquema 3 (ADR-0008: orientación y páginas con formato propio)

```json
{
  "schemaVersion": 3,
  "id": "<uuid del documento>",
  "title": "<nombre, sin extensión>",
  "content": "<HTML de Tiptap>",
  "pageSize": "a4 | letter",
  "margins": "narrow | normal | wide",
  "headerFooter": {
    "header": { "left": "", "center": "", "right": "" },
    "footer": { "left": "", "center": "Página {página} de {páginas}", "right": "" },
    "differentFirstPage": false
  },
  "orientation": "portrait | landscape"
}
```

**Versión 3** (ADR-0008): `orientation` del documento (ausente → vertical)
y **páginas conceptuales** dentro de `content`, como marcas de bloque:

```html
<div data-page-start data-page-id="<uuid>" data-page-size="a4"
     data-page-margins="narrow" data-page-orientation="landscape"></div>
```

Desde la marca hasta la siguiente (o el final) es una página con identidad
propia (`data-page-id`, estable; un pegado que la duplica recibe otra) que
empieza en hoja nueva. Cada `data-page-*` de formato es opcional: ausente =
como el documento. El texto dentro de la marca es solo su rótulo y se
ignora al leer. **Migración 2 → 3**: no hay que reescribir nada; un archivo
sin `orientation` es vertical y uno sin marcas es una sola página
implícita. Una versión anterior de la app abre un archivo 3 con el aviso de
esquema más nuevo (no conoce las marcas). Verificado en la app nativa con
un borrador real (`app/scripts/native-page-sections-check.mjs`).

`headerFooter` (versión 2): texto plano por celda (máx. 200 caracteres),
con los campos `{página}`, `{páginas}` y `{título}` (también sin tilde),
que se sustituyen al dibujar cada hoja; el archivo guarda el texto con los
campos, no los números. **Migración 1 → 2**: un archivo sin el campo (o con
el campo mal formado) abre sin encabezado ni pie; nunca falla
(`normalizeHeaderFooter`). Verificado en la app nativa con un borrador real
del esquema 1 (`app/scripts/native-header-footer-check.mjs`).

**Archivo de un esquema más nuevo** (desde esta versión): se abre igual y
se muestra el aviso "se creó con una versión más nueva… si lo guardas con
esta versión podrían perderse datos que esta no conoce". Verificado en
nativo con un borrador de esquema 3. `KNOWN_SCHEMA_VERSION` del frontend
(`documentPayload.ts`) y `FILE_SCHEMA_VERSION` del core (Rust) deben
coincidir.

### Esquema 2 (M05, encabezados y pies)

Igual que el 3 sin `orientation` ni marcas de página.

### Esquema 1 (M05, tamaño y márgenes)

Igual que el 2 sin `headerFooter`.

`pageSize`/`margins` se agregaron en M05 (formato de página real, ver
`app/src/lib/shell/pageFormat.ts`) — subieron `FILE_SCHEMA_VERSION` de 0 a 1
en `crates/engineering-core/src/lib.rs`. Antes de esto, el esquema era:

```json
{
  "schemaVersion": 0,
  "id": "<uuid del documento>",
  "title": "<nombre, sin extensión>",
  "content": "<HTML de Tiptap>"
}
```

### Salto de página dentro de `content` (M05, sin cambio de versión)

El salto de página manual se guarda como un bloque más del HTML:
`<div data-page-break="" class="page-break" role="separator"
aria-label="Salto de página">Salto de página</div>` (al leer solo cuenta
`div[data-page-break]`). Es aditivo, como las ecuaciones de M07: no cambia
`schemaVersion`. Una versión anterior de la app no conoce el nodo; no se
ha probado qué hace con él (lo esperable de ProseMirror es descartar el
envoltorio y dejar el texto "Salto de página" como párrafo).

La paginación en sí (dónde cae cada hoja) es de vista y **no** se guarda:
se recalcula al abrir con el tamaño de página y los márgenes del archivo.

### Migración real versión 0 → 1

`openDocumentFromDisk` (`persistence.ts`) rellena `pageSize`/`margins` con
sus valores por defecto (`a4`/`normal`) cuando el archivo no los trae (JSON
sin esos campos, o con un valor no reconocido) — no falla ni los deja
`undefined`. Verificado abriendo un archivo real de la versión 0 (creado a
mano, sin `pageSize`/`margins`) contra el binario nativo: abrió sin error y
el inspector mostró los valores por defecto correctos. Esta es la primera
migración de esquema real del proyecto (antes solo existía un comentario
marcando dónde iría).

`schemaVersion` se obtiene en tiempo real del propio core de Rust (comando
`file_schema_version`, existente desde M01) — nunca se hardcodea en el
frontend. El `title` se escribe ya renombrado al nombre real de archivo
(ver "Defectos reales encontrados" más abajo).

### Escritura atómica real

`writeDocumentAtomically` escribe a `<ruta>.tmp` y luego hace `rename()` al
destino final (plugin `tauri-plugin-fs`/`@tauri-apps/plugin-fs`), nunca
sobrescribe el archivo original in-situ — confirmado con un archivo real en
disco durante la verificación nativa de M06, no solo por lectura del código.

### Autoguardado

Desde M06 (continuación), `app/src/lib/shell/autosave.ts` reguarda
automáticamente cada 15s los documentos que ya se guardaron al menos una vez
(`doc.filePath` existe) y tienen cambios sin guardar, reutilizando la misma
`writeDocumentAtomically`. Un documento que nunca se guardó a mano no se
autoguarda (no se le inventa una ruta) — eso es una limitación conocida, ver
`docs/PROJECT_STATUS.md`.

### Archivos recientes

`app/src/lib/shell/recentFiles.ts` guarda una lista de rutas abiertas/
guardadas recientemente en `localStorage` (no en el `.engnb` — es metadato
de la aplicación, no del documento), con hasta 10 entradas ordenadas por
fecha real. `persistence.ts::openDocumentFromPath` comprueba que el archivo
siga existiendo antes de leerlo; si ya no existe, quita la entrada de la
lista en vez de fallar.

### Recuperación ante cierre inesperado

`app/src/lib/shell/crashRecovery.ts` protege documentos que **nunca** se
guardaron a mano: el autoguardado les escribe un borrador en
`$APPLOCALDATA/recovery/<id>.engnb` (carpeta privada de la app, nunca un
archivo visible del usuario), con el mismo esquema `DocumentFilePayload`
que un archivo real. Al arrancar la app, cualquier borrador se reabre como
documento real (sin `filePath` todavía). El borrador se borra al guardar el
documento de verdad o al cerrarlo explícitamente sin guardar.

Un borrador que no se puede leer al arrancar (JSON roto, campos imposibles)
**nunca se borra**: se mueve a `$APPLOCALDATA/recovery/unreadable/` con un
prefijo de fecha (`2026-11-17T20-05-35-593Z-<nombre>.engnb`, nunca reemplaza
a otro) y un aviso da la ruta completa. Si ni siquiera se puede mover, se
deja donde está, se avisa y se reintenta al próximo arranque. La app no
vuelve a leer `unreadable/`: el contenido queda para recuperarlo a mano.

### Historial de versiones (ADR-0093)

`app/src/lib/shell/versionHistory.ts`: cada guardado de un documento con
archivo propio deja además una copia en
`$APPLOCALDATA/history/<clave>/<fecha>.engnb` (carpeta privada de la
app). `<clave>` son los primeros 16 bytes, en hexadecimal, del SHA-256 de
la ruta del archivo (con `/` y en minúsculas): el `id` del documento
cambia en cada sesión, la ruta no. `<fecha>` es la hora UTC del guardado
(`2027-01-01T10-15-30-123Z`). La copia es el mismo JSON que se escribió
en el archivo, sin cambios. Ctrl+S deja copia si la última tiene más de
un minuto; el autoguardado, si tiene más de diez. Quedan las 50 más
nuevas. Un fallo al dejar la copia no es un fallo al guardar (solo se
avisa). No cambia el esquema del documento.

### Defectos reales encontrados y corregidos durante la verificación nativa

La verificación contra el binario empaquetado (no solo Playwright contra
`vite preview`) encontró dos defectos reales que ningún chequeo estático,
lint, o prueba en navegador plano detectó, porque solo se manifiestan dentro
del WebView real de Tauri:

1. **`isPersistenceAvailable()` lanzaba una excepción dentro de la app real.**
   El código trataba `window.isTauri` como una función (`window.isTauri?.()`),
   pero en Tauri 2 es un booleano plano que lee la función real `isTauri()` de
   `@tauri-apps/api/core`. Fuera de Tauri (`undefined?.()`) no fallaba, por
   eso las pruebas en navegador plano nunca lo detectaron — solo se rompía
   dentro del WebView real, exactamente donde debía funcionar. Corregido
   importando `isTauri` real del SDK en vez de reimplementarlo.
2. **El título guardado en el archivo no coincidía con el nombre de archivo
   real.** `saveDocumentAs` escribía el archivo con el título viejo del
   documento y solo renombraba `doc.title` después, así que el campo `title`
   persistido en el JSON quedaba desincronizado del nombre real en disco. Al
   reabrir el archivo, el documento mostraba un título distinto al de su
   propio nombre de archivo. Corregido renombrando antes de escribir.

Ambos se encontraron guardando y reabriendo un archivo real en disco con el
binario de release real, controlado por CDP (Playwright `connectOverCDP`) +
automatización de los diálogos nativos del SO — no se habrían detectado sin
esa verificación nativa real.

### Limitación de prueba conocida

El diálogo nativo de guardar/abrir (`rfd`, ventana real del sistema
operativo) no es controlable desde Playwright/CDP vía DOM — es una ventana de
SO, no una página web. La suite de Playwright (`tests/e2e/persistence.spec.ts`)
verifica el comportamiento de fallback fuera de Tauri (comandos deshabilitados
con motivo visible); el round-trip real de guardar/reabrir en disco se
verifica aparte, a mano, contra la app nativa empaquetada, usando
automatización de ventanas de Windows (UI real, no simulada) para manejar el
diálogo del SO.

Confirmado de nuevo con el selector de carpeta de proyecto (ADR-0008 §4): se
probó interceptar `window.__TAURI_INTERNALS__.invoke` desde un script de
automatización conectado a la app real (para simular la respuesta del
diálogo sin abrirlo) — en esta versión de Tauri tanto esa propiedad como
`window.__TAURI_INTERNALS__` mismo son de solo lectura a propósito (por
seguridad), así que no es posible ni siquiera con ese rodeo. El flujo de
interfaz completo se prueba con Tauri enteramente simulado en Playwright
(`tests/e2e/project.spec.ts`); la app nativa verifica aparte que el plugin
de filesystem real funciona para una carpeta cualquiera del usuario
(`scripts/native-project-check.mjs`), llamando sus comandos directamente
(mismo patrón que `export_pdf` en `native-table-pagination-check.mjs`).

## Principios

- Formato propio, abierto, versionado (campo de esquema explícito) y
  documentado — nunca un blob binario opaco.
- Legible/depurable: contenedor estructurado con partes inspeccionables, para
  poder diagnosticar archivos corruptos y dar soporte.
- Escritura atómica: se escribe a un archivo temporal y se reemplaza el
  original (rename atómico); nunca se sobrescribe el archivo original in-situ.
- Migraciones explícitas y probadas: abrir un archivo de una versión de
  esquema anterior soportada debe funcionar, con una prueba que lo verifique.
- Contenido de bloques de extensión desconocidos se preserva al abrir sin la
  extensión correspondiente.

## Extensión de archivo (temporal)

`.engnb` — working title, sujeto a cambio junto con el nombre del producto.

## Import/export

**Word (`.docx`, ADR-0028), hecho.** Exportar lleva:
- texto con formato, títulos, listas y tablas;
- notas al pie y comentarios;
- ecuaciones editables (OMML);
- imágenes, y los dibujos como PNG;
- página, encabezado y pie.

Importar trae títulos, formato, listas, tablas, notas, imágenes y
ecuaciones (OMML → LaTeX). Las limitaciones de ida y vuelta están en el
ADR. Se probó con LibreOffice y con lectores de `.docx`, no con Microsoft
Word en sí.

**LaTeX (ADR-0030), hecho.** Exportar da un `.zip` con `main.tex` y las
figuras, para pdfLaTeX u Overleaf.

### Planeado

PDF, DOCX, LaTeX, Markdown, HTML, SVG, PNG, CSV, XLSX, JSON. Cada formato
documenta su subconjunto soportado y sus limitaciones de round-trip. Nunca se
afirma compatibilidad perfecta con DOCX (o cualquier otro formato) sin
demostrarla con archivos reales validados. La exportación a PDF debe
preservar notación matemática, texto legible, layout de página y diagramas
vectoriales donde sea posible.

## Persistencia local vs. formato portable

SQLite (u equivalente) puede usarse para metadatos de workspace, indexado,
recuperación y persistencia local, pero el documento portable en sí nunca
depende de una base de datos específica de la aplicación.
