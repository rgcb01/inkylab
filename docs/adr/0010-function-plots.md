# ADR-0010: Gráfica de función — SVG propio, sin librería de gráficos

## Estado

Aceptado e implementado (M11, primera porción, 2026-11-21; segunda
porción —referenciar variables de otros cálculos—, 2026-11-21; tercera
porción —datasets, puntos propios—, 2026-11-22; cuarta porción
—personalización: título, etiquetas de ejes y color—, 2026-11-28; quinta
porción —gráficos de barras—, 2026-11-28).

## Contexto

M11 (graficación científica) pide gráficos 2D de funciones y datasets,
gráficos estadísticos y personalización — un alcance grande. La primera
porción solo atacó el caso más simple: graficar `y = f(x)` en un rango,
como un cálculo vivo pero dibujado en vez de un número, SIN poder
referenciar una variable de otro cálculo del documento (`y = R * x` daba
siempre "no definida", aunque `R` existiera). El resto (datasets, gráficos
estadísticos, personalización de ejes/colores) sigue para porciones
futuras.

Antes de escribir código hacía falta decidir CÓMO se dibuja la curva:
¿una librería de gráficos (Chart.js, D3, Plotly, ECharts…) o algo propio?

## Decisión

SVG propio, construido a mano con el DOM (`document.createElementNS`),
sin ninguna librería de gráficos. El muestreo numérico (evaluar la función
en muchos puntos) vive en Rust (`crates/engineering-core/src/plot.rs`,
nuevo módulo), reusando el parser/evaluador del cálculo vivo
(`expression.rs`) — nunca una copia del álgebra en TypeScript (ADR-0001).

## Por qué

- **El caso de uso real es simple**: una curva 2D continua con ejes y
  algunas etiquetas, contenido ESTÁTICO de un documento (no un dashboard
  interactivo con zoom/pan/tooltips). Las librerías de gráficos existen
  para resolver problemas que esta porción no tiene todavía (series
  múltiples interactivas, leyendas, animación, miles de puntos). Traer una
  solo para dibujar una `<polyline>` sería una abstracción adivinada, no
  una que ya hace falta — el mismo criterio que ya evitó una librería de
  tablas completa para `table.spec.ts` (M04) y que sí justificó MathLive
  en ADR-0004 (ese caso SÍ era complejo: edición visual de LaTeX con su
  propio manejo de teclado).
- **Local-first y sin presupuesto de GPU/RAM que gastar** (CLAUDE.md): una
  librería de gráficos típica pesa cientos de KB y trae su propio motor de
  renderizado (casi siempre Canvas, a veces WebGL) — innecesario para una
  curva por documento, y en contra del principio "anda en una laptop vieja
  de 4GB". SVG es nativo del navegador/WebView2, sin dependencia nueva,
  cada curva es un elemento DOM inspeccionable (accesible, imprimible sin
  trucos: `print.css` ya sabe tratar SVG igual que cualquier otro
  contenido vectorial del documento).
- **El álgebra real va en Rust de todas formas** (ADR-0001): la parte
  difícil de verdad (parsear `sin(x)`, evaluarla en 200 puntos, manejar un
  punto fuera de dominio sin romper los demás) ya la resuelve
  `expression.rs`; una librería de gráficos no habría ahorrado nada ahí,
  solo en el DIBUJO, que es la parte simple.
- **Consistencia de estética**: una librería de gráficos trae su propia
  identidad visual (fuentes, colores, tooltips) difícil de alinear con la
  cinta/documento Mathcad-like ya establecida (skill
  `professional-desktop-ui`); a mano, la gráfica usa los mismos tokens de
  color (`--document-accent`, `--document-rule`…) que el resto del
  documento, sin pelear contra el CSS de un tercero.

## Diseño

- **`engineering-core::plot::sample_function`**: `(source, variable, from,
  to, steps) -> Result<Vec<Sample>, EvalError>`. Parsea una vez
  (`expression::parse`); un error de la propia expresión se devuelve una
  sola vez, antes de muestrear nada. Por cada uno de `steps + 1` puntos
  repartidos uniformemente, evalúa con un `lookup` que resuelve SOLO la
  variable independiente (constantes como `pi`/`e` ya las resuelve
  `Expr::eval` aparte) — cualquier otro nombre da `UndefinedVariable`, el
  mismo diagnóstico que un cálculo que usa algo que no existe. Un error
  en UN punto (p. ej. `1/x` en `x=0`) no invalida los demás: cada
  `Sample` lleva su propio `Result`.
- **Comando Tauri `evaluate_plot`**: localiza los mensajes de error
  (`EvalError::message(lang)`, ADR-0009) antes de cruzar a TypeScript — el
  cliente nunca inventa un texto de diagnóstico.
- **`PlotExtension.ts`**: nodo átomo de bloque (`plot`, igual familia que
  `calculation`/`mathBlock`: `insertBlockAtom.ts`, no
  `commands.insertContent`, por el bug de `NodeSelection` ya documentado
  ahí). **Desde la segunda porción**, igual que `CalculationExtension`,
  un plugin compartido (`plotPlugin`) recoge TODAS las gráficas y TODOS
  los cálculos del documento tras cada cambio y los manda juntos — ver
  más abajo.
- **El SVG**: un `viewBox` fijo (560×260, con margen de 28px), eje X en
  `x=0` y eje Y en `y=0` si están dentro del rango, una `<polyline>` por
  tramo continuo (se corta un tramo nuevo en cada punto sin valor — así
  `1/x` se ve como dos ramas, no como una línea que cruza por el hueco),
  y una etiqueta de texto en cada esquina con los extremos de cada eje.
  Sin ticks intermedios ni leyenda todavía (ver "Pendiente").

### Segunda porción: referenciar una variable de otro cálculo (`y = R * x`)

La primera porción dejaba esto fuera deliberadamente (YAGNI): el lookup de
`sample_function` solo resolvía la variable que recorre la gráfica, nunca
un nombre del documento. Para resolverlo de verdad hacía falta la MISMA
regla de alcance (capítulo/página, ADR-0007 §3) que ve un cálculo — así
que la gráfica se integra con `sheet.rs`, no con un lookup aparte:

- **`sheet::resolve_plot_context(blocks, scope, page, sweep_name, names)`**
  (nuevo, en `sheet.rs` — nunca duplicado en TypeScript): evalúa el
  documento una vez (`evaluate_sheet`) y, para cada nombre que usa la
  gráfica salvo la variable que recorre, lo resuelve con la MISMA cascada
  que un cálculo (privada de su página → pública de su capítulo → global).
  El primer nombre que no resuelve (no definido, ambiguo, o depende de un
  bloque con error) detiene la resolución entera — es el diagnóstico de
  toda la gráfica, no un valor parcial ni una reasignación a otra cosa.
  Deliberadamente fuera todavía: la referencia calificada por capítulo
  (`capítulo.nombre`, §3) y las referencias por id que sobreviven a un
  renombrado (§2) — ninguna tiene un caso real que la pida desde una
  gráfica.
- **`plot::sample_function`** gana un parámetro `context: &dyn Fn(&str) ->
  Option<Quantity>`: la variable que recorre sigue siendo la única que
  cambia por punto; cualquier otro nombre se busca en `context` (constante
  entre puntos, a diferencia de la variable). `plot.rs` sigue sin saber
  nada de documentos ni capítulos — la resolución real ya ocurrió en
  `resolve_plot_context`; esto mantiene la separación de capas.
- **Comando Tauri `evaluate_plots`** (reemplaza a `evaluate_plot`): por
  lotes, igual que `evaluate_sheet` — el frontend manda TODOS los cálculos
  del documento y TODAS las gráficas a evaluar juntos; el documento se
  resuelve UNA sola vez (`evaluate_sheet`) y se comparte entre todas las
  gráficas del lote, no una vez por gráfica.
- **`documentSheet.ts`** (nuevo, compartido entre `CalculationExtension` y
  `PlotExtension`): un solo recorrido del documento que reúne los bloques
  de cálculo y las gráficas con su (capítulo, página) — dos recorridos
  separados podrían desincronizar los contadores de capítulo/página.
- **`plotPlugin`** (en `PlotExtension.ts`, mismo patrón que `sheetPlugin`):
  tras cada cambio del documento (debounce 200 ms), manda el lote completo
  y guarda el resultado en `plotResults.svelte.ts` (nuevo store, paralelo a
  `calculationResults.svelte.ts`); cada `NodeView` de gráfica solo se
  suscribe y dibuja. Efecto importante: una gráfica ahora se vuelve a
  trazar sola cuando cambia el CÁLCULO que referencia, no solo cuando se
  edita ella misma — antes cada gráfica se evaluaba aislada (sin plugin
  compartido) porque no había nada más de qué depender.

### Tercera porción: dataset de puntos propios

El resto del alcance de M11 pide graficar datos reales, no solo una
función — un dataset no es álgebra: son los números que alguien escribió.
Se integra en el MISMO bloque de gráfica (`kind: "function" | "dataset"`),
no un tipo de nodo nuevo, porque ambos comparten cabecera, lienzo SVG y
reactividad; cambia qué controles se muestran y cómo se obtienen las
muestras:

- **`engineering_core::plot::parse_points(source) -> Result<Vec<DataPoint>,
  PointsError>`** (nuevo, en `plot.rs`): una línea por punto, `x, y` (coma
  y/o espacio como separador); nunca pasa por `expression.rs` — cada
  coordenada es un número literal (`f64::parse`), no una expresión. La
  primera línea con una forma distinta a "dos números" detiene todo el
  dataset (`PointsError::InvalidLine(línea, texto)`, 1-based); sin ninguna
  línea con datos es `PointsError::Empty`. Bilingüe vía `message(lang)`
  (ADR-0009), igual patrón que `EvalError`/`SheetError`.
- **Comando Tauri `evaluate_plots`**: `PlotRequestDto` gana `kind` (por
  defecto `"function"`, retrocompatible) y `points`; si `kind == "dataset"`
  el handler llama a `parse_points` directo — nunca a `sheet.rs` ni a
  `expression.rs` — y devuelve cada punto como un `PlotSampleDto` normal
  (mismo DTO que una función: no hizo falta uno nuevo). Deliberadamente sin
  poder referenciar un cálculo del documento desde un dataset todavía (sin
  caso real que lo pida, mismo criterio que el resto de "Pendiente").
- **`documentSheet.ts`/`PlotExtension.ts`**: `PlotNode` gana `kind` y
  `points`; el `<select>` de tipo (función/datos) alterna, en la cabecera,
  entre los campos de función (expresión, desde, hasta) y un `<textarea>`
  de puntos más la casilla "Unir puntos" (`connect`) — un atributo más del
  nodo, sin cambio de esquema (aditivo, igual criterio que el salto de
  página manual de M05).
- **Dibujo**: un dataset no tiene un dominio continuo que fije el eje X
  como una función (`from`/`to`); los límites de AMBOS ejes se calculan de
  los propios puntos (mínimo/máximo + 8 % de margen, igual fórmula que ya
  usaba el eje Y de una función). Se dibujan como marcadores (`<circle
  class="plot-point">`), nunca como una `<polyline>` continua — el orden de
  las filas no implica una curva; `connect` agrega el polígono que los une
  SIN quitar los marcadores (se ven ambos a la vez). El marco común (borde,
  ejes en 0, etiquetas de las 4 esquinas) se factorizó en `drawFrame`,
  compartido entre una curva de función y un dataset, para no duplicar esa
  parte entre los dos modos.

### Cuarta porción: personalización (título, etiquetas de ejes, color)

El resto del "Pendiente" de esta ADR agrupaba cuatro cosas bajo
"Personalización": color de la curva, título, etiquetas de los ejes,
número de muestras configurable y ticks intermedios reales. Las dos
últimas quedan fuera a propósito de esta porción — tocan el comando
Tauri `evaluate_plots` (número de muestras) o requieren lógica de escala
de ejes nueva (ticks intermedios), mientras que título/etiquetas/color
son aditivos y puramente de presentación en TypeScript, sin pasar por
Rust: un "right-sizing" deliberado para que esta porción siga siendo un
entregable probable de punta a punta por sí solo (`writing-plans`).
Quedan documentadas de nuevo como pendientes al final de esta sección.

- **Cuatro atributos nuevos en `Plot`, aditivos** (sin cambio de esquema,
  mismo criterio que `kind`/`points`/`connect`): `title`, `xLabel`,
  `yLabel` (los tres strings, default `""`) y `color` (string hex o
  vacío, default `""`). Un archivo guardado antes de esta porción sigue
  abriendo igual — ningún atributo nuevo tiene valor por defecto distinto
  de "no personalizado".
- **Dónde van los controles**: una fila nueva en `plot-header`
  (`plot-personalization-fields`), compartida entre `kind: "function"` y
  `kind: "dataset"` (la personalización no depende del tipo de gráfica,
  a diferencia de los campos de expresión/rango vs. puntos), con el mismo
  patrón de inputs a mano ya usado (`<input type="text">` para
  título/etiquetas, `<input type="color">` nativo para el color — sin
  selector de color propio, ADR ya rechazó traer una librería de
  gráficos completa por el mismo principio de "nada de funcionalidad
  decorativa"). Deliberadamente NO en el inspector de propiedades: esa
  integración sigue sin existir para gráficas (ver "Pendiente" de la
  ADR), y construirla seria una pieza mucho más grande que personalizar
  tres textos y un color.
- **`color` vacío ≡ el aspecto de siempre**: si `color === ""`, la curva/
  los puntos siguen pintados por la clase CSS existente
  (`--document-accent`), cero regresión visual en cualquier gráfica ya
  creada. Si `color` tiene un valor, se aplica como `style="stroke: …"` /
  `style="fill: …"` inline en la `<polyline>`/`<circle>`, que en CSS gana
  sobre la clase — sin tocar `drawFrame` (los ejes/borde/ticks SIEMPRE
  quedan neutros, solo la curva/los puntos cambian de color).
- **Espacio dinámico, no reservado siempre**: el `viewBox` del SVG crece
  SOLO en los lados donde hay algo que dibujar — `title` no vacío agrega
  una franja arriba, `xLabel` agrega una franja abajo, `yLabel` agrega
  una franja a la izquierda (texto rotado -90°) — así una gráfica sin
  nada personalizado ocupa exactamente el mismo espacio que antes de esta
  porción (mismo criterio de cero regresión que el color). `toViewBox` y
  `drawFrame` pasan a recibir el área real de trazado (sus bordes, ya
  desplazados por esas franjas) en vez de asumir siempre `VIEW_W`/
  `VIEW_H` fijos.

### Quinta porción: gráficos de barras

Primer "gráfico estadístico" de los que el "Pendiente" de esta ADR
agrupaba bajo barras y dispersión con regresión. Decisión de diseño
tomada con el usuario antes de implementar (2026-11-28): empezar por
barras (autocontenido, sin álgebra real nueva en Rust) y dejar
dispersión con regresión lineal (sí necesita álgebra real —
mínimos cuadrados— en `engineering-core`) para una porción futura.

- **`kind` gana un tercer valor, `"bars"`**, en la MISMA cabecera que ya
  alternaba entre `"function"`/`"dataset"` — comparte el campo de texto
  de `datasetFields` (antes solo para puntos de un dataset) con una
  placeholder/aria-label distinta ("etiqueta, valor" en vez de "x, y") y
  oculta la casilla "Unir puntos" (no tiene sentido entre barras). Sin
  atributo nuevo en el nodo: el mismo `points` (string) que un dataset
  ya usaba se reinterpreta distinto según `kind`, nunca un atributo
  paralelo — mismo criterio aditivo que el resto de ADR-0010.
- **`engineering_core::plot::parse_bars(source) -> Result<Vec<BarDatum>,
  BarsError>`** (nuevo, en `plot.rs`): una línea por barra, `etiqueta,
  valor` — el separador es la ÚLTIMA coma de la línea (`rsplit_once`),
  no la primera, para que una etiqueta que contenga una coma propia
  ("Final, fase 2, 42") siga funcionando; la parte después de esa coma
  debe parsear como `f64`, todo lo anterior (recortado) es la etiqueta
  completa. Igual criterio que `parse_points`: la primera línea inválida
  detiene TODO el conjunto (diagnóstico de todo el gráfico, con su
  número de línea), un conjunto vacío es `BarsError::Empty`, bilingüe vía
  `message(lang)` (ADR-0009), mismo patrón que `PointsError`.
- **DTO compartido, sin tipo nuevo**: `PlotSampleDto` gana un campo
  `label: Option<String>` (vacío para función/dataset); para una barra,
  `x` lleva su índice (0, 1, 2…, un orden estable) y `label` su texto —
  se evitó introducir un `BarResultDto` paralelo que habría que roscar
  por todo el comando/el store/el render para una sola diferencia real
  (el texto de la etiqueta). El comando `evaluate_plots` gana una rama
  `kind == "bars"` que llama a `parse_bars`, igual de aislada que la
  rama `"dataset"` ya existente (sin tocar `sheet.rs` ni
  `expression.rs` — una etiqueta no es álgebra).
- **Eje Y con base en cero**: a diferencia de una curva/un dataset (cuyo
  rango viene de `withMargin`, centrado en los propios datos), un
  gráfico de barras SIEMPRE incluye el 0 en su rango — una barra que no
  arranca en su línea base es la distorsión visual estadística más común
  (y más confusa) que existe. `barYRange` (nuevo) calcula
  `[min(0, ...valores) - margen si hay negativos, max(0, ...valores) +
  margen]`, nunca desplaza el 0 por el margen de 8 %.
  **Eje X categórico, no numérico**: cada barra ocupa un carril propio
  (`(area.right - area.left) / n`, con la barra misma más angosta que su
  carril para dejar espacio entre barras); `drawFrame` gana un parámetro
  `hideXTicks` (los valores min/max numéricos de las esquinas no
  significan nada para un eje de categorías) — en su lugar, cada barra
  dibuja su propia etiqueta centrada debajo, reusando la clase
  `plot-tick` ya existente.
- **`color` (cuarta porción) se aplica igual**: las barras respetan el
  mismo atributo de color que la curva/los puntos, sin una personalización
  aparte — consistencia con lo ya construido en vez de un control
  duplicado.

## Verificado

- **Quinta porción (barras)**: `crates/engineering-core/src/plot.rs` gana
  6 pruebas de `parse_bars` (una barra por línea, etiqueta con su propia
  coma parseada por la última, conjunto vacío, línea sin coma, línea sin
  un número válido tras la última coma, la coma decimal española fijada
  como comportamiento conocido — no un error silencioso sin documentar).
  `app/tests/e2e/plot.spec.ts` gana 9 pruebas — el tipo "Barras" reusa el
  campo de puntos y oculta "Unir puntos" (confirmando además que la
  petición real manda `kind: "bars"`, no solo el estado visual del
  `<select>` — Important encontrado y corregido: `documentSheet.ts`
  colapsaba "bars" a "function" antes de llegar al núcleo), barras reales
  con línea base en 0 y sus etiquetas, una sola barra no rompe el
  layout, solo valores negativos sigue incluyendo 0 (comparado contra el
  borde real del marco, no entre las dos barras — la comparación
  original era vacía: dos negativos siempre comparten "y" sin importar
  si el rango es correcto, Important corregido), el texto sobrevive a
  cambiar de tipo y volver, axe sin violaciones con barras trazadas.
  Suite completa: 373/373. Verificado con el núcleo real en la app
  nativa (`app/scripts/native-plot-bars-check.mjs`, captura en
  `docs/screenshots/plot-bars-native.png`): tres barras reales (Enero=10,
  Febrero=15, "Final, fase 2"=42) con línea base compartida en 0 y la
  etiqueta con su propia coma intacta; una línea mal formada muestra el
  diagnóstico real del núcleo. El script ahora mata cualquier `app.exe`
  previo antes de arrancar uno nuevo y cierra el suyo al terminar — un
  intento de verificación anterior probó, sin aviso, un binario viejo
  que había quedado corriendo de una corrida anterior (Important
  encontrado por la revisión final, no un defecto del producto).
- **Cuarta porción (personalización)**: `app/tests/e2e/plot.spec.ts` gana
  10 pruebas — color personalizado pintado en la curva, el swatch sin
  personalizar muestra el color real por defecto (`--document-accent`,
  no un azul inventado — Important encontrado y corregido por la
  revisión final), deshacer un cambio de color en un solo paso, un color
  personalizado no aparece cuando hay un error del núcleo, un título
  agrega una franja arriba del viewBox y se dibuja como texto, borrar el
  título quita la franja de nuevo, las etiquetas de eje se dibujan
  cuando no están vacías (con placeholder cuando SÍ están vacías —
  segundo Important corregido), título/color sobreviven a cambiar entre
  función y dataset, axe sin violaciones con todo personalizado a la
  vez. Suite completa: 354/354 (sin relación con esta porción, ver
  historial de `zoom.spec.ts`). Verificado con el núcleo real en la app
  nativa: `app/scripts/native-plot-personalization-check.mjs`, captura
  en `docs/screenshots/plot-personalization-native.png` — confirma el
  viewBox exacto antes/después de personalizar y tras borrar el título
  (crece y encoge solo del lado correcto), el título y las dos etiquetas
  de eje dibujados con el texto real, y el color `#e8590c` aplicado a la
  curva.
- `crates/engineering-core/src/plot.rs`: 16 pruebas — 9 de `sample_function`
  (muestreo correcto, error de parseo una sola vez, error de dominio en un
  punto sin romper el resto, constantes, nombre no definido sin contexto,
  `steps=0` tratado como 1, un nombre resuelto por `context` se usa en cada
  punto, el valor de `context` es constante entre muestras a diferencia de
  la variable que recorre, `variables_of` lista los nombres a resolver) y
  7 nuevas de `parse_points` (tercera porción: comas, espacios, líneas en
  blanco ignoradas, espacios de más recortados, dataset vacío, línea
  inválida con su número de línea, línea con tres números también
  rechazada).
- `crates/engineering-core/src/sheet.rs`: 6 pruebas de
  `resolve_plot_context` (pública del propio capítulo, privada de otra
  página da "no definida", global desde cualquier capítulo, nombre que
  nadie define, bloque con error da "depende de", nombre duplicado da
  "depende de", magnitud con unidades en SI).
- `app/tests/e2e/plot.spec.ts`: 13 pruebas — inserción y cableado con
  `evaluate_plots` simulado (expresión/rango por defecto, pedir de nuevo
  al editar, cortar la curva en el hueco, mostrar el error del núcleo sin
  curva, distinguir un error por punto de un fallo de IPC completo,
  comando deshabilitado sin documento, una prueba que confirma que el
  frontend manda los cálculos del documento junto con la gráfica en el
  mismo lote, axe con la curva trazada y con un error visible) más 5
  nuevas de la tercera porción (alternar tipo oculta/muestra los campos
  correctos, un dataset manda sus puntos y se dibuja como marcadores sin
  curva, "Unir puntos" agrega la curva sin quitar los marcadores, un
  dataset vacío/mal formado muestra el error real sin marcadores, axe sin
  violaciones con un dataset trazado y unido). Suite completa:
  310/311 (falla `zoom.spec.ts` a 150 % de zoom, intermitencia
  pre-existente sin relación con esta porción).
- Verificado con el núcleo real en la app nativa:
  - `app/scripts/native-plot-check.mjs` (sin cambios, captura en
    `docs/screenshots/plot-native.png`): `x^2` entre -2 y 2 es una
    parábola de una sola curva; `1 / x` entre -1 y 1 se corta en dos
    ramas en `x=0`; una expresión que no parsea (`x +`) muestra el
    diagnóstico real del núcleo.
  - `app/scripts/native-plot-refs-check.mjs` (nuevo, captura en
    `docs/screenshots/plot-refs-native.png`): un cálculo `R := 4.7` con
    una gráfica `R * x` debajo traza con el valor real de R (sin error);
    cambiar el cálculo a `R := 10` sin tocar la gráfica vuelve a trazar
    la curva sola, con los puntos cambiados (confirma la reactividad del
    plugin compartido); referenciar `NoExiste * x` muestra "no está
    definida", el mismo diagnóstico real que un cálculo con el mismo
    problema.
  - `app/scripts/native-plot-dataset-check.mjs` (nuevo, tercera porción,
    captura en `docs/screenshots/plot-dataset-native.png`): tres puntos
    reales (`0,0 / 1,1 / 2,4`) se dibujan como tres marcadores sin curva;
    activar "Unir puntos" agrega el polígono real SIN quitar los
    marcadores; una línea mal formada (`hola`) muestra el diagnóstico real
    con su número de línea ("Line 2 is invalid: 'hola' (expected 'x,
    y')"). Los dos scripts anteriores se volvieron a correr sin cambios:
    mismos resultados, sin regresión.

## Pendiente (fuera de esta porción)

- **Referencia calificada por capítulo** (`capítulo.nombre`, ADR-0007
  §3) y **referencias por id que sobreviven a un renombrado** (§2) desde
  una gráfica: `resolve_plot_context` resuelve siempre por nombre simple,
  sin ninguna de las dos — sin caso real que las pida todavía.
- **Referenciar un cálculo del documento desde un dataset**: `parse_points`
  solo lee números literales, nunca pasa por `sheet.rs` — sin caso real
  que lo pida todavía.
- **Dispersión con regresión lineal** (de "Gráficos estadísticos"):
  necesita álgebra real nueva en `engineering-core` (mínimos
  cuadrados) — la quinta porción solo atacó barras, sin esto todavía.
- **Referenciar un cálculo del documento desde un gráfico de barras**:
  `parse_bars` solo lee números literales, nunca pasa por `sheet.rs` —
  mismo criterio que un dataset, sin caso real que lo pida todavía.
- **Coma decimal en un valor de barra** (revisión final de la quinta
  porción): `parse_bars` separa por la ÚLTIMA coma de la línea, así que
  "Enero, 10,5" da la etiqueta "Enero, 10" con valor 5, no un error ni
  "Enero" con 10,5 — `f64::parse` nunca entiende la coma como decimal,
  solo el punto. Fijado como comportamiento conocido y probado
  (`a_spanish_decimal_comma_is_misread_as_a_separator_not_rejected`),
  no corregido: la solución real (exigir punto decimal en toda la
  interfaz, igual que ya hace cualquier `<input type="number">` del
  resto de la app, y decirlo en el placeholder del campo) es más grande
  que esta porción.
- **Número de muestras configurable** (de "Personalización"): sigue fijo
  en `SAMPLE_STEPS = 200`, sin control en la interfaz — toca el comando
  Tauri `evaluate_plots`, pieza aparte.
- **Ticks intermedios reales** (de "Personalización"): el eje sigue
  mostrando solo sus 4 esquinas (min/max de cada eje), nunca marcas
  intermedias — necesita lógica de escala (elegir un paso "redondo"
  según el rango) que la cuarta porción no construyó.
- **Integración con el inspector de propiedades**: hoy seleccionar una
  gráfica no muestra nada especial en "Propiedades del documento" (a
  diferencia de un cálculo o una tabla).
- Navegación con teclado dentro del bloque (Tab entre los campos de la
  cabecera) no se probó explícitamente más allá del uso normal de
  `<input>`.
