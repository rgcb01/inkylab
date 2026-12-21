# ADR-0011: Diagramas vectoriales — SVG propio y modelo de objetos semántico

## Estado

Aceptada la arquitectura (2026-11-22); primera porción implementada el mismo
día (ver "Primera porción implementada"): rectángulo y línea, seleccionables,
con arrastre en vivo y entrada numérica exacta — deliberadamente sin ningún
cálculo real todavía, así que esta porción no tocó `engineering-core` (ver
"Decisión" y "Por qué"). Segunda porción (2026-11-27): snapping a grilla
durante el arrastre — ver "Enmienda (segunda porción)", que corrige una
afirmación demasiado amplia de la Decisión original. Tercera porción
(mismo día): snapping a esquinas/extremos de otras formas, mismo criterio
que la Enmienda. Cuarta porción (2026-11-28): conectores entre formas — ver
"Cuarta porción: conectores". Quinta porción (2026-11-28): manijas para
arrastrar un extremo de una línea por separado y snapping a ángulos
notables (0°/45°/90°...) al hacerlo — ver "Quinta porción: manijas de
extremo y snapping a ángulos".

## Contexto

M12 (`docs/ROADMAP.md`) pide un motor de diagramas vectoriales completo:
geometría, selección, transformaciones, snapping, conectores, propiedades,
serialización — un alcance grande, del tamaño de M11 completo o mayor. La
skill `engineering-diagrams` (`.claude/skills/engineering-diagrams/SKILL.md`)
ya fija el principio rector: cada elemento es un objeto con tipo y
propiedades explícitas (no trazos sueltos), las relaciones entre objetos se
modelan explícitamente, hay snapping y entrada numérica exacta, la edición
pasa por undo/redo, y un valor físico mostrado en el diagrama viene del
modelo de datos con su unidad (nunca texto suelto).

Antes de escribir código hacían falta dos decisiones de fondo, ambas con
precedente directo en ADR-0010 (gráfica de función):

1. **¿Cómo se dibuja?** ¿Una librería de diagramas (Konva, Fabric.js,
   JointJS, Rough.js…) o SVG propio a mano, como ya se decidió para las
   gráficas?
2. **¿Dónde vive la lógica real del modelo de objetos** (geometría,
   snapping, restricciones, valores con unidades) **— Rust o TypeScript?**

## Decisión

1. **SVG propio, sin librería de diagramas.** Mismo criterio y mismas
   razones que ADR-0010.
2. **El modelo de objetos semántico (forma, propiedades, relaciones,
   snapping, valores con unidades) vive en `engineering-core` (Rust) EN
   CUANTO exista álgebra real que resolver** (p. ej. una restricción
   "paralelo a", una cota cuyo valor es una `Quantity` con unidad, snapping
   a un ángulo notable) — nunca duplicada en TypeScript (ADR-0001). La
   interacción de arrastre en vivo (mover el mouse, vista previa mientras
   se arrastra) se queda en TypeScript/SVG, sin round-trip a Rust en cada
   frame; solo el COMMIT final de una transformación (soltar el mouse,
   escribir un valor exacto) se valida/resuelve contra el modelo real.
   Mientras una porción no tenga ningún cálculo real (p. ej. colocar y
   mover una forma simple sin restricciones ni cotas), sus datos son solo
   coordenadas — no hay álgebra que mover a Rust todavía, y crear ese
   módulo antes de tener algo real que ponerle sería una abstracción
   adivinada (mismo criterio YAGNI que ya evitó un tipo de nodo nuevo
   para M10 hasta que hizo falta de verdad).

## Por qué

- **SVG propio (razón 1), igual que ADR-0010**: el caso de uso real sigue
  siendo contenido ESTÁTICO de un documento de ingeniería (un esquema, un
  diagrama de cuerpo libre, un plano simple), no un editor gráfico de
  propósito general con capas, animación o miles de objetos — lo que
  resuelven Konva/Fabric/JointJS. Local-first sin presupuesto de GPU/RAM
  (CLAUDE.md): esas librerías traen su propio motor de renderizado
  (normalmente Canvas) y varias decenas/centenas de KB que esta escala no
  necesita. Consistencia visual: un diagrama debe usar los mismos tokens
  de color del documento (`--document-accent`, `--document-rule`…), no la
  identidad visual de un tercero.
- **Por qué NO alcanza una librería de diagramas de todas formas**: el
  problema real de M12 no es "dibujar formas que se puedan arrastrar"
  (eso sí lo resuelve cualquier librería) sino el modelo SEMÁNTICO que
  pide la skill `engineering-diagrams` — un objeto con propiedades
  editables, relaciones que se actualizan solas al mover algo, y valores
  físicos con unidad reales. Una librería de diagramas genérica no sabe
  nada de eso: habría que construir el modelo semántico por encima de
  ella igual, sin ahorrar la parte difícil, solo añadiendo una dependencia
  más que pelear.
- **Por qué Rust solo cuando hay álgebra real (razón 2)**: es el MISMO
  criterio que ya separó, en ADR-0010, el muestreo numérico (Rust, porque
  es álgebra real desde el primer día) del dibujo SVG (TypeScript, porque
  dibujar una `<polyline>` no es lógica de negocio). Un diagrama con solo
  formas sueltas sin restricciones ni cotas es, en ese sentido, puro
  dibujo — exactamente como insertar una tabla sin fórmulas no necesitó
  ningún cambio en Rust (M10, primera porción). En cuanto una porción
  necesite snapping a un ángulo exacto, una restricción "paralelo-a", o
  una cota con una `Quantity` real, ESA lógica va a `engineering-core`
  desde el día uno de esa porción (no después) — mismo motivo que
  `plot.rs` reusa `expression.rs` en vez de evaluar algo parecido a mano
  en TypeScript.
- **Por qué no round-trip a Rust por cada mouse-move**: un arrastre genera
  decenas de eventos por segundo; pasar cada uno por IPC de Tauri (y, en
  la build web, por el puente de WASM) sería un costo de rendimiento sin
  beneficio real — la vista previa mientras se arrastra no necesita ser
  la resolución autoritativa, solo verse bien. El patrón ya existe en el
  cálculo vivo (`sheetPlugin`/`plotPlugin`): la edición de texto SÍ dispara
  una evaluación real, pero con debounce (200 ms), nunca por cada tecla
  synchronamente — un arrastre es ese mismo patrón llevado a su extremo
  natural (evaluar solo al soltar, no en cada frame).

## Enmienda (segunda porción, 2026-11-27): el snapping simple no fue a Rust

La Decisión original agrupó "snapping" junto con restricciones y cotas con
unidad como algo que, en cuanto existiera, iría a `engineering-core`. Al
implementar snapping a grilla de verdad, esa previsión resultó demasiado
amplia:

- Redondear una coordenada al múltiplo de grilla más cercano
  (`Math.round(v / GRID_SIZE) * GRID_SIZE`) no es álgebra de negocio con
  unidades ni un sistema de restricciones — es aritmética de una línea,
  de la misma naturaleza que mapear un punto del dominio al `viewBox` de
  una gráfica (`toViewBox` en `PlotExtension.ts`, siempre TypeScript).
- Para que el snapping se SIENTA en vivo (la forma "engancha" en la grilla
  mientras se arrastra, no recién al soltar), el cálculo tiene que correr
  en CADA `mousemove` — exactamente el round-trip a Rust por cada frame
  que la Decisión original ya había descartado por rendimiento (ver "Por
  qué"). Ponerlo en Rust habría exigido romper esa otra regla para cumplir
  esta, una contradicción que solo aparece al implementarlo de verdad.

Snapping a grilla se queda en TypeScript (`snap()`, `DiagramExtension.ts`).
El criterio que SÍ se sostiene — y que esta porción no tocó — es más
angosto de lo que decía el texto original: Rust entra cuando hay una
cantidad con significado de dominio (una unidad física, una restricción
entre dos objetos que un solver debe resolver), no por el solo hecho de
que una posición se ajuste a un valor "más prolijo". Snapping a OTROS
OBJETOS (sus bordes/esquinas) y a ÁNGULOS NOTABLES probablemente sigan el
mismo criterio que la grilla (distancias y ángulos entre coordenadas
sueltas, sin unidad) — se confirma cuando les toque su porción.

## Diseño (para cuando exista la primera porción con álgebra real)

- Un diagrama es un bloque átomo más (`diagram`, misma familia que
  `calculation`/`plot`/`mathBlock`: `insertBlockAtom.ts`, nunca
  `commands.insertContent`, por el bug de `NodeSelection` ya documentado).
- Mientras los objetos sean solo geometría sin restricciones ni cotas, se
  guardan como at­tributo serializado del nodo (JSON), igual que cualquier
  otro atributo de Tiptap — sin tocar `engineering-core` todavía.
- En cuanto haga falta una restricción o una cota con unidad, el modelo de
  esos objetos (no su renderizado) pasa a un nuevo módulo de Rust (p. ej.
  `crates/engineering-core/src/diagram.rs`), con su propio tipo de error
  bilingüe (`message(lang)`, mismo patrón que `EvalError`/`SheetError`/
  `PointsError`) y sus propias pruebas unitarias antes de tocar
  TypeScript (TDD, como el resto del proyecto).
- Snapping a grilla es aritmética de interacción, no álgebra de negocio:
  se queda en TypeScript (ver "Enmienda" arriba). Snapping a otros objetos
  y a ángulos notables, cuando lleguen, se evalúan con el mismo criterio
  (no asumir Rust solo porque el texto original de este ADR lo sugería).
- Un diagrama nuevo tipo de nodo es aditivo (como `plot` lo fue para el
  esquema 7): un archivo sin ninguno simplemente no tiene diagramas, sin
  subir `FILE_SCHEMA_VERSION` por el solo hecho de añadir el tipo de nodo.

## Primera porción implementada (2026-11-22)

Forma más simple posible, deliberadamente sin nada de lo anterior todavía
(mismo criterio "el caso más simple primero" de M11): insertar un
rectángulo y una línea, seleccionables, con arrastre en vivo (vista previa
en TypeScript/SVG) y entrada numérica exacta de posición/tamaño (no solo
arrastre), integrado con el undo/redo del documento. Sin snapping, sin
conectores, sin restricciones, sin cotas con unidad — cada uno, cuando
llegue, es la porción que de verdad necesita tocar `engineering-core` por
primera vez.

- **`DiagramExtension.ts`** (nuevo): nodo átomo de bloque (`diagram`, misma
  familia que `calculation`/`plot`/`mathBlock`). Sus formas (`RectShape`,
  `LineShape`) se guardan como JSON en un único atributo `shapes` —
  aditivo, sin cambio de esquema (un archivo sin `data-shapes` es un
  diagrama vacío, igual criterio que el salto de página manual de M05).
  Al insertar trae ya un rectángulo visible (igual que una gráfica trae
  `sin(x)` por defecto) en vez de empezar completamente vacío.
- **Selección**: clic en una forma la selecciona (resaltado punteado) y
  muestra sus campos exactos en la cabecera; clic en el lienzo vacío
  deselecciona. La selección es estado de interfaz, no un atributo del
  nodo — pero se guarda en un `Map` a nivel de módulo, por id del
  diagrama (no por instancia de `NodeView`), para que sobreviva a que
  ProseMirror reconstruya la vista (encontrado deshaciendo justo después
  de arrastrar: sin esto, el resaltado desaparecía aunque la forma
  siguiera ahí).
- **Arrastre**: `mousedown` en una forma guarda su geometría original y
  engancha `mousemove`/`mouseup` en `window`; mientras se arrastra solo se
  re-dibuja una vista previa LOCAL (`renderShapes(preview)`), sin tocar el
  documento; recién al soltar el mouse se confirma con una única
  transacción (`setNodeMarkup`) — un solo paso de deshacer por arrastre,
  confirmado contra el motor de undo/redo real (prosemirror-history),
  tanto en Playwright como en la app nativa.
- **Entrada numérica exacta**: un campo por coordenada (X/Y/Ancho/Alto de
  un rectángulo; X1/Y1/X2/Y2 de una línea), cada uno confirma al teclear
  (mismo patrón sin debounce que `from`/`to` de una gráfica).
- **Coordenadas en espacio del `viewBox`**: `clientToSvg` convierte un
  punto del mouse (píxeles de pantalla) al espacio del `viewBox` SVG vía
  `getScreenCTM().inverse()` — funciona sin importar a qué tamaño esté
  renderizado el lienzo (zoom del documento, ancho de página).
- **Defecto real encontrado y corregido durante la verificación** (fuera
  del alcance de diagramas en sí, pero expuesto por esta porción): agregar
  un quinto comando ("Diagrama") al grupo "Contenido científico" del
  ribbon recortaba ese grupo a 1024×600 — `CollapsibleRibbon.svelte`
  comparaba el ancho disponible contra el `clientWidth` de
  `.ribbon-content` sin descontar el `padding` horizontal propio del
  contenedor (8 px reales, pero no disponibles para los grupos). Corregido
  restando ese padding antes de decidir si un grupo entra completo; el
  umbral de `ribbon-overflow.spec.ts` (Portapapeles/Fuente/Documento) se
  corrió de 250 a 260px en consecuencia (ver el comentario en ese archivo).

## Segunda porción implementada (2026-11-27): snapping a grilla

Arrastrar una forma ajusta su punto de ancla (la esquina de un rectángulo,
el primer extremo de una línea) al múltiplo de grilla más cercano
(`GRID_SIZE = 20`, mismo valor que ya usaba el rectángulo por defecto); el
resto de la forma se traslada la misma distancia exacta, así que su
tamaño/ángulo no cambia por el redondeo. La grilla se dibuja como un
patrón de puntos tenues (`<pattern>` SVG, un solo elemento reusado en todo
el lienzo, no un punto por intersección a mano). La entrada numérica
exacta de los campos sigue sin snapping a propósito — es la vía para un
valor que no cae en la grilla. Sin toggle para desactivarlo todavía (ver
Pendiente).

## Tercera porción implementada (2026-11-27): snapping a otras formas

`snapAnchor(x, y, excludeId)` busca, entre TODAS las demás formas del
diagrama, la esquina (rectángulo) o extremo (línea) más cercano al punto
de ancla que se está arrastrando; si hay alguno a menos de `SNAP_RADIUS`
(12 unidades), GANA sobre la grilla — alinear con algo que ya está
dibujado suele ser más útil que un múltiplo de grilla arbitrario, incluso
si ese múltiplo quedara técnicamente más cerca. Sin ninguna forma dentro
del radio, cae a la grilla como antes (segunda porción). Mismo criterio
de la Enmienda: son distancias entre coordenadas sueltas sin unidad, así
que se queda en TypeScript — no hay nada nuevo que justifique
`engineering-core` todavía.

## Verificado

- `app/tests/e2e/diagram.spec.ts`: 13 pruebas — insertar crea un
  rectángulo visible sin nada seleccionado; clic en una forma la
  selecciona y muestra sus valores exactos; clic en el lienzo vacío
  deselecciona; arrastrar mueve la forma y queda como UN solo paso de
  deshacer (separado de la inserción, pasado el `newGroupDelay` de
  `prosemirror-history`); el lienzo muestra la grilla de puntos; arrastrar
  ajusta la posición al punto de grilla más cercano (53, 27 de
  desplazamiento termina en 100, 60 — no en 93, 67, prueba de que el
  snapping actúa de verdad); arrastrar cerca de la esquina de OTRA forma
  (colocada a propósito fuera de grilla, en 77, 143) engancha a esa
  esquina exacta, no a la grilla más cercana (80, 140); editar un campo
  numérico mueve con precisión exacta (sin snapping); "Agregar línea" crea
  una línea seleccionada con sus propios campos; "Agregar rectángulo"
  agrega una segunda forma sin tocar la primera; "Eliminar forma" la borra
  y vuelve a ocultar los campos; axe (WCAG 2 A/AA) sin selección y con una
  forma seleccionada; el comando está deshabilitado sin documento abierto.
  Sin ninguna prueba de Rust — no hay módulo nuevo en `engineering-core`
  (consistente con la Decisión y la Enmienda).
- Verificado con la app nativa real (`app/scripts/native-diagram-check.mjs`,
  captura en `docs/screenshots/diagram-native.png`): insertar, seleccionar
  (valores reales `X=40 Y=40`), arrastrar con el mouse real de WebView2 a
  un punto grid-aligned (`X=100 Y=80`), deshacer (`X=40 Y=40` de nuevo),
  arrastrar por un desplazamiento NO múltiplo de grilla (53, 27) y
  confirmar el snap a grilla (`X=100 Y=60`), una segunda forma colocada
  fuera de grilla y un arrastre que engancha a su esquina real (no a la
  grilla), editar "Ancho" a 300 y confirmar que el `<rect>` real del SVG
  lo refleja, agregar una línea (seleccionada) y eliminarla.
- `cargo test --workspace`, `cargo clippy --workspace`, `npm run lint` y
  `svelte-check` limpios (sin cambios en Rust, como ya señaló la
  Decisión/Enmienda). Suite Playwright completa: 321/323 (los dos fallos
  son la intermitencia pre-existente de `zoom.spec.ts`, en zooms
  distintos según la corrida — confirmado no relacionado con
  `--repeat-each=2` solo sobre ese archivo, documentada ya en ADR-0010).

## Cuarta porción: conectores

Dos decisiones de diseño, tomadas con el usuario antes de implementar
(2026-11-28):

1. **Modelo de anclaje: centro a centro, recortado al borde.** Un
   conector es un tercer tipo de forma (`ConnectorShape`: `id`, `kind:
   "connector"`, `fromId`, `toId` — SIN coordenadas propias, a diferencia
   de `RectShape`/`LineShape`) que referencia dos formas existentes por
   id. Sus puntos visibles se CALCULAN en cada render, nunca se guardan:
   el punto de cada extremo es la intersección del segmento entre los
   centros de ambas formas con el borde de la forma de ese lado (para un
   rectángulo: intersección rayo-rectángulo desde su centro; para una
   línea, que no tiene "adentro" que recortar, su propio punto medio, sin
   recorte). Esto sigue el mismo criterio de la Enmienda (segunda
   porción): es geometría de interacción sin unidad física ni
   restricción que resolver, así que se queda en TypeScript, no en
   `engineering-core` — calcular una intersección rayo-rectángulo no es
   distinto en naturaleza de redondear una coordenada a la grilla.
   Guardar coordenadas fijas (la alternativa más simple) se descartó
   porque un conector dejaría de seguir a la forma si esta cambia de
   tamaño después — contradice el principio de la skill
   `engineering-diagrams` de que las relaciones entre objetos se
   actualizan solas al mover algo.
2. **Interacción de creación: botón "Conectar" + dos clics.** Mismo
   patrón que "Agregar rectángulo"/"Agregar línea" ya existentes (un
   botón de la barra, luego clics en el lienzo) en vez de manijas de
   conexión arrastrables tipo Visio/draw.io — significativamente menos
   trabajo de implementación y consistente con el resto de la barra de
   herramientas del bloque. Arrastrar desde el borde de una forma queda
   fuera de este ADR (ver Pendiente).

Consecuencias de que el conector no tenga coordenadas propias: no es
arrastrable (no tiene posición propia que mover) y no participa como
origen de `snapAnchor` de otras formas (solo lo son `RectShape`/
`LineShape`); si se borra cualquiera de las dos formas que conecta, el
conector se borra también en la misma transacción (integridad
referencial — nunca queda una referencia a un id que ya no existe), con
un solo paso de deshacer para "borrar forma + sus conectores huérfanos".
Aditivo en el mismo atributo `shapes` (JSON) que ya existe — sin subir
`FILE_SCHEMA_VERSION`, mismo criterio que `LineShape` al añadirse en la
primera porción.

## Quinta porción: manijas de extremo y snapping a ángulos

El "Pendiente" de esta ADR ya anotaba que el snapping a ángulos notables
"necesita antes poder arrastrar un EXTREMO de una línea por separado
(hoy solo se traslada entera)" — esta porción construye las dos cosas
juntas, porque la segunda no tiene sentido sin la primera. Decisión de
diseño tomada con el usuario antes de implementar (2026-11-28):

- **Manijas visibles en los extremos** (en vez de un radio de agarre
  invisible cerca de un extremo existente): al seleccionar una línea
  aparecen dos cuadrados pequeños, uno en cada extremo
  (`diagram-line-handle`), mismo patrón que las manijas de redimensionar
  de Word/Fusion 360 (skill `professional-desktop-ui`) — descubrible sin
  necesitar que el usuario adivine que ahí se puede arrastrar algo
  distinto. Arrastrar el cuerpo de la línea (no una manija) sigue
  moviendo la línea entera, sin cambios de comportamiento. Un rectángulo
  no gana manijas en esta porción (redimensionar un rectángulo arrastrando
  quedaría para cuando haga falta; hoy solo sus campos numéricos).

**Snapping a ángulos**: solo se aplica al arrastrar una manija (nunca al
trasladar la línea entera, donde el ángulo no cambia por definición).
Ángulos notables cada 45° (0°/45°/90°/135°/180°/225°/270°/315°), con una
tolerancia de 6° — igual de arbitraria en espíritu que `SNAP_RADIUS = 12`
o `GRID_SIZE = 20` ya existentes, ajustable sin cambiar el diseño.
Prioridad, para no pelear con el snapping ya existente: **la esquina o
extremo de otra forma sigue ganando** si cae dentro de `SNAP_RADIUS`
(alinear con algo real del diagrama vale más que un ángulo redondo); solo
si NINGUNA otra forma está cerca se evalúa el ángulo respecto al extremo
FIJO de la misma línea, y si cae dentro de la tolerancia se fija ese
ángulo exacto conservando la distancia real del cursor al extremo fijo
(no la distancia redondeada a la grilla — mismo criterio que el ángulo:
se fija lo que tiene un valor "notable", se deja libre el resto). Sin
ninguna de las dos condiciones, cae al snapping a grilla de siempre, sin
cambios.

`snapAnchor` (ya existente) gana un campo `snappedToShape: boolean` en
su valor de retorno — así el nuevo código puede distinguir "encontró una
esquina real" de "cayó a la grilla por descarte" sin otro recorrido del
arreglo de formas. Pura aritmética de interacción (ángulo entre dos
puntos), sin unidad física que resolver — se queda en TypeScript, mismo
criterio que toda la Enmienda (segunda porción).

Las manijas se muestran siempre que la línea esté seleccionada, incluso
con el modo "Conectar" activo — un clic ahí sigue resolviendo por
`data-shape-id` (que toda manija también lleva) exactamente igual que un
clic en cualquier otro punto de la forma, sin caso especial para modo
Conectar.

## Sexta porción: redimensionar un rectángulo con manijas

Primer ítem del "Pendiente" de abajo. Decisión de diseño (2026-11-30):
**8 manijas, como Word/PowerPoint/Fusion 360** — 4 esquinas (cambian
ancho y alto juntos) + 4 puntos medios de borde (cambian solo ancho o
solo alto), en vez de solo 4 esquinas. Se preguntó al usuario; no llegó
una respuesta directa a esa pregunta puntual, así que se toma como
Ruling la opción recomendada (el patrón estándar de estas referencias,
`professional-desktop-ui`) — costo si está mal: bajo, es aditivo (4
manijas más no rompen las 4 de esquina) y se puede recortar a solo
esquinas después sin rediseñar nada.

- **Arrastrar una esquina** mueve esa esquina; la esquina DIAGONALMENTE
  OPUESTA queda fija. El nuevo rectángulo se normaliza tomando min/max de
  las dos esquinas (la fija y la arrastrada, ya snapeada) — así que
  arrastrar una esquina más allá de la opuesta "voltea" el rectángulo en
  vez de colapsarlo o invertir ancho/alto negativos, mismo comportamiento
  que Word/PowerPoint permiten a propósito.
- **Arrastrar un punto medio de borde** mueve solo esa coordenada (alto
  para los bordes superior/inferior, ancho para los laterales); el borde
  opuesto y la otra dimensión quedan exactamente sin tocar.
- **Tamaño mínimo**: ancho y alto nunca bajan de `MIN_RECT_SIZE` (1 unidad)
  — mismo motivo que el guard de línea de longitud cero de la quinta
  porción (CLAUDE.md: nada de funcionalidad que deje un objeto fantasma,
  invisible y sin área de clic).
- **Snapping**: una esquina arrastrada usa `snapAnchor` tal cual existe
  (grilla + esquina/extremo de otra forma, gana la forma dentro de
  `SNAP_RADIUS`) — es, igual que mover una forma entera, el punto de
  ancla de un rectángulo. Un punto medio de borde solo mueve UNA
  coordenada suelta (no un punto 2D), así que usa el snap de grilla
  (`snap()`) en esa sola coordenada — enganchar un borde al borde de OTRA
  forma queda fuera de esta porción (ver Pendiente actualizado). Ningún
  snapping a ángulo (ya existe para líneas): un rectángulo no tiene
  ángulo que fijar al redimensionar.
- **Reusa la infraestructura de arrastre existente**: el `dragging` que ya
  existía para mover una forma o un extremo de línea gana un tercer campo
  opcional (`resizeHandle`), en vez de un segundo mecanismo de arrastre
  paralelo — mismo patrón de un solo `mousemove`/`mouseup` en `window` y
  una sola transacción al soltar.

## Verificado (sexta porción)

- `diagram.spec.ts`: 48/48 (19 pruebas nuevas de redimensionado). Suite
  completa del proyecto en verde, lint y `svelte-check` limpios.
- Verificación visual nativa real (WebView2, no solo Playwright):
  `scripts/native-diagram-rect-resize-check.mjs`,
  capturas en `docs/screenshots/diagram-rect-resize-native-*.png`.
- Revisión final de rama (fresh reviewer, modelo opus): código de
  producción correcto, sin hallazgo Crítico. Dos Importantes, los dos
  sobre pruebas débiles (no sobre el código): la prueba de "nunca
  colapsa a cero" nunca llegaba de verdad al guard `MIN_RECT_SIZE`, y
  varias pruebas de geometría solo comprobaban signos (`> 0`) en vez de
  fijar los valores exactos esperados, así que no habrían atrapado una
  regresión futura. Corregido: nuevo helper `dragRectHandle` con delta
  exacto (el patrón anterior, una posición absoluta relativa a
  `box.x`, dependía del tamaño en píxeles de la manija); pruebas de
  "colapsa a MIN_RECT_SIZE" rediseñadas para aterrizar EXACTO sobre el
  borde/esquina fijo; valores exactos fijados donde antes solo se
  comprobaba una desigualdad; dos pruebas paramétricas nuevas que
  cubren las 8 direcciones (antes solo 3 de 8 tenían su punto fijo
  verificado). Las dos pruebas de `MIN_RECT_SIZE` se confirmaron
  RED→GREEN quitando el guard a propósito, viéndolas fallar, y
  restaurándolo.

Diferidos deliberadamente (Minor de la misma revisión, ninguno
bloqueante): con `GRID_SIZE = 20` y `MIN_RECT_SIZE = 1`, colapsar cerca
del lado opuesto dentro del radio de snap a grilla deja una "astilla"
de 1 unidad en vez de caer al punto crudo del cursor (inconsistente con
el guard de línea de la quinta porción, que sí cae al punto crudo —
ver `snappedEndpoint`); en un rectángulo más angosto que ~8 unidades
las manijas de borde pueden tapar el cuerpo entero, sin espacio para
arrastrar la forma completa (mismo límite que Word); el script nativo
registra booleans por consola pero nunca sale con código de error
(sirve para lectura humana, no como gate automatizado).

## Séptima porción: diagramas usables (2026-12-21)

Cambio de prioridad pedido por el usuario: primero un editor, después
una calculadora. Si dibujar un diagrama es difícil o el resultado no se
entiende, calcular no sirve de nada. Esta porción no agrega geometría
nueva. Ataca lo que más estorbaba al usarlo:

- **Texto dentro de un rectángulo.** Antes un rectángulo no podía
  rotularse, así que no servía para un diagrama de flujo ni de bloques.
  `RectShape.text` (opcional, aditivo: un documento viejo sigue igual)
  se dibuja centrado y con ajuste de línea en un `foreignObject` con
  `pointer-events: none`. Doble clic abre un `<textarea>` encima del
  rectángulo: Enter confirma, Mayús+Enter salta de línea, Escape
  cancela y salir del campo confirma. Cada edición es un solo paso de
  deshacer. El doble clic se detecta con `event.detail` del
  `mousedown`, porque el mousedown redibuja las formas, reemplaza el
  nodo bajo el puntero y el navegador nunca emite `dblclick`.
- **Valores en el Inspector global**, como en circuito y cuerpo libre.
  La franja de campos propia del bloque se retiró (era la pieza
  "Integración con el inspector de propiedades" de Pendiente). Puente
  `diagramContext` con `selected`/`setSelectedField`. Un rectángulo
  muestra Texto (multilínea: `TextInput` gana `rows`), X, Y, Ancho y
  Alto; una línea muestra X1–Y2; un conector muestra solo su
  descripción. `isOutsideDiagramUi` excluye `.inspector`, así que usar
  el Inspector no desactiva el diagrama.
- **Formas nuevas en un hueco libre.** Antes cada forma nueva caía 20
  unidades en diagonal desde la anterior, encimada sobre ella y
  tapando su texto. `freeSlot()` busca, por filas sobre la grilla, el
  primer lugar donde la forma nueva no toca ninguna otra (con una celda
  de margen). Así el segundo rectángulo queda a la derecha del
  primero, como se arma un diagrama de flujo. Con el lienzo lleno cae
  en escalera como antes.
- **Botones de la cinta con nombre visible.** Los botones de las
  pestañas Diagrama y Circuito eran solo icono; ahora son grandes con
  etiqueta, como los de Cuerpo libre.

Verificado: `diagram.spec.ts` 54/54 (6 pruebas nuevas: escribir con
doble clic y deshacer en un paso, Escape cancela, Texto desde el
Inspector, etiquetas visibles en la cinta, axe con el editor de texto
abierto, formas nuevas sin encimarse). Tres pruebas que asumían la
posición en diagonal fijan ahora sus coordenadas por el Inspector.
`svelte-check` 0 errores, `eslint` limpio. Playwright completo: 545 de
551; fallan solo las 6 capturas de `gallery.spec.ts` (sin referencia de
Linux). En las corridas completas intermedias falló además la prueba de
hover de terminal de circuito: leía la opacidad de cada terminal por
separado, y un redibujado entre lecturas la dejaba leyendo un nodo ya
quitado del DOM (opacidad calculada vacía). Ahora lee las dos en una
sola evaluación y sondea hasta que se cumpla. Inspección visual con capturas reales: texto de dos
líneas centrado, segundo rectángulo a la derecha del primero e
Inspector con el texto completo.

Siguientes porciones candidatas, en orden de utilidad para dibujar:
flechas en conectores y líneas; formas elipse, rombo (decisión) y texto
suelto; acceso por teclado a las formas (hoy el lienzo es
`role="img"`); guía visual al enganchar; el editor de texto en el
lugar alinea arriba mientras el texto confirmado se centra.

## Octava porción: paleta de formas y conectar arrastrando (2026-12-21)

El usuario aclaró la referencia: un diagrama se arma como en draw.io o
Lucidchart, arrastrando figuras de una paleta, no con botones de la
cinta y campos. La séptima porción (texto, Inspector) no bastaba.

- **Galería "Formas" en la cinta** (pestaña contextual Diagrama, grupo
  Insertar), no en la hoja: las herramientas van en la cinta (regla de
  ADR-0014 §Novena porción, que el usuario recordó al ver una primera
  versión de esta porción con la paleta dentro del bloque). Figuras:
  rectángulo, rectángulo redondeado, elipse, rombo (decisión),
  paralelogramo (entrada/salida), texto suelto y línea, cada una un
  comando `diagram.shape.*` con su muestra (`shape:*`, ShapePreview).
  Arrastrar una muestra y soltarla sobre el lienzo deja la figura
  centrada en el punto, alineada a la grilla y dentro del lienzo, con
  vista previa mientras se arrastra. Un clic o Enter la agrega en el
  primer hueco libre. Soltar fuera del lienzo no hace nada. Para esto
  los comandos ganan `dragStart` opcional, que la galería llama en el
  `mousedown` de la muestra; un clic simple no apaga el modo Conectar
  ni cierra un texto en edición. Reemplaza a "Agregar rectángulo" y
  "Agregar línea".
- **Figuras como variante del rectángulo**: `RectShape.figure`
  (opcional; ausente = rectángulo, así los documentos anteriores no
  cambian). Mover, redimensionar, enganchar, escribir texto y el
  Inspector valen igual para todas. Rectángulo, redondeado y texto
  siguen siendo `<rect>`; la elipse es `<ellipse>`; rombo y
  paralelogramo son `<polygon>`. El texto suelto no tiene borde y abre
  el editor de texto al soltarlo.
- **Conectores recortados en el contorno real** (`figureOutlinePoint`):
  la elipse por su ecuación, los polígonos por intersección del rayo
  con sus lados. Antes se recortaba siempre en la caja.
- **Flecha en los conectores** (`marker-end`), del origen al destino.
- **Conectar arrastrando**: la forma seleccionada muestra cuatro puntos
  de conexión, uno fuera de cada lado. Arrastrar desde uno muestra una
  línea punteada con flecha que se engancha al contorno de la forma
  bajo el puntero, y la resalta. Soltar sobre otra forma crea el
  conector (un paso de deshacer). Soltar en el vacío no crea nada, y
  tampoco se duplica un conector igual. El botón "Conectar" de la cinta
  sigue funcionando.

Verificado: `diagram.spec.ts` 62/62 (8 pruebas nuevas: la galería de
la cinta ofrece las figuras con nombre accesible y el bloque no tiene
botones propios; arrastrar un rombo lo deja en (320, 200) y
se deshace en un paso; soltar fuera no agrega; clic y Enter agregan en
hueco libre; Texto se escribe al soltarlo; conectar arrastrando crea un
conector con flecha cuya punta cumple la ecuación de la elipse con 9
decimales; soltar en el vacío no conecta; axe sin violaciones).
`svelte-check` 0 errores, `eslint` limpio, Playwright completo 553/559
(las 6 restantes son las capturas de `gallery.spec.ts` sin referencia de
Linux). Inspección visual de un diagrama de flujo armado arrastrando
figuras desde la cinta y conectándolas arrastrando.

Siguientes candidatas: puntos de conexión al pasar el mouse (hoy hay que
seleccionar la forma primero); soltar un conector en el vacío para
crear ahí una forma nueva, como draw.io; mover varias formas a la vez
(selección por recuadro); estilos (color de relleno, grosor, línea
punteada); acceso por teclado a las formas del lienzo.

## Pendiente (fuera de este ADR, alcance completo de M12)

- Enganchar un borde arrastrado (punto medio) al borde de OTRA forma —
  hoy solo engancha a la grilla (ver "Sexta porción" arriba).
- Guía visual al enganchar con otra forma o con un ángulo notable (hoy el
  enganche es real pero silencioso en los dos casos — no hay una línea
  punteada ni resaltado que indique CON QUÉ se alineó).
- Un modo para desactivar el snapping (tecla modificadora al arrastrar) y
  tamaño de grilla configurable — hoy fijo en 20 unidades, siempre activo.
- Conectores: arrastrar desde el borde de una forma a otra (manijas de
  conexión) — hecho en la octava porción, con flecha. Queda: estilo
  visual propio y dirección opcional (hoy todo conector lleva flecha).
- Restricciones explícitas (paralelo-a, perpendicular-a, restringido-por).
- Cotas y ángulos con valor real (`Quantity`, con unidad) en vez de
  geometría pura.
- ~~Integración con el inspector de propiedades.~~ Hecho en la séptima
  porción.
- Serialización estable a través de versiones de esquema (cuando el
  modelo de objetos deje de ser solo geometría).
