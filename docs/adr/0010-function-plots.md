# ADR-0010: Gráfica de función — SVG propio, sin librería de gráficos

## Estado

Aceptado e implementado (M11, primera porción, 2026-11-21; segunda
porción —referenciar variables de otros cálculos—, 2026-11-21).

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

## Verificado

- `crates/engineering-core/src/plot.rs`: 9 pruebas (muestreo correcto,
  error de parseo una sola vez, error de dominio en un punto sin romper
  el resto, constantes, nombre no definido sin contexto, `steps=0`
  tratado como 1, un nombre resuelto por `context` se usa en cada punto,
  el valor de `context` es constante entre muestras a diferencia de la
  variable que recorre, `variables_of` lista los nombres a resolver).
- `crates/engineering-core/src/sheet.rs`: 6 pruebas nuevas de
  `resolve_plot_context` (pública del propio capítulo, privada de otra
  página da "no definida", global desde cualquier capítulo, nombre que
  nadie define, bloque con error da "depende de", nombre duplicado da
  "depende de", magnitud con unidades en SI).
- `app/tests/e2e/plot.spec.ts`: inserción y cableado con `evaluate_plots`
  simulado (expresión/rango por defecto, pedir de nuevo al editar,
  cortar la curva en el hueco, mostrar el error del núcleo sin curva,
  distinguir un error por punto de un fallo de IPC completo, comando
  deshabilitado sin documento, UNA prueba nueva que confirma que el
  frontend manda los cálculos del documento junto con la gráfica en el
  mismo lote), más una prueba de axe (WCAG 2 A/AA) con la curva trazada y
  con un error visible.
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

## Pendiente (fuera de esta porción)

- **Referencia calificada por capítulo** (`capítulo.nombre`, ADR-0007
  §3) y **referencias por id que sobreviven a un renombrado** (§2) desde
  una gráfica: `resolve_plot_context` resuelve siempre por nombre simple,
  sin ninguna de las dos — sin caso real que las pida todavía.
- **Datasets** (puntos propios, no una función) y **gráficos
  estadísticos** (barras, dispersión con regresión…): el resto del
  alcance de M11.
- **Personalización**: color de la curva, título, etiquetas de los ejes,
  número de muestras configurable, ticks intermedios reales (hoy solo las
  4 esquinas).
- **Integración con el inspector de propiedades**: hoy seleccionar una
  gráfica no muestra nada especial en "Propiedades del documento" (a
  diferencia de un cálculo o una tabla).
- Navegación con teclado dentro del bloque (Tab entre los campos de la
  cabecera) no se probó explícitamente más allá del uso normal de
  `<input>`.
