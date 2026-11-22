# ADR-0010: Gráfica de función — SVG propio, sin librería de gráficos

## Estado

Aceptado e implementado (M11, primera porción, 2026-11-21).

## Contexto

M11 (graficación científica) pide gráficos 2D de funciones y datasets,
gráficos estadísticos y personalización — un alcance grande. Esta porción
solo ataca el primer caso, el más simple y el que más valor demuestra de
inmediato: graficar `y = f(x)` en un rango, como un cálculo vivo pero
dibujado en vez de un número. El resto (datasets, gráficos estadísticos,
personalización de ejes/colores) queda para porciones futuras.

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
  ahí). A diferencia de `CalculationExtension`, cada gráfica se evalúa
  SOLA — no hay un plugin que recoja todos los bloques del documento a la
  vez, porque esta porción no referencia variables de otros bloques
  (ver "Pendiente").
- **El SVG**: un `viewBox` fijo (560×260, con margen de 28px), eje X en
  `x=0` y eje Y en `y=0` si están dentro del rango, una `<polyline>` por
  tramo continuo (se corta un tramo nuevo en cada punto sin valor — así
  `1/x` se ve como dos ramas, no como una línea que cruza por el hueco),
  y una etiqueta de texto en cada esquina con los extremos de cada eje.
  Sin ticks intermedios ni leyenda todavía (ver "Pendiente").

## Verificado

- `crates/engineering-core/src/plot.rs`: 6 pruebas (muestreo correcto,
  error de parseo una sola vez, error de dominio en un punto sin romper
  el resto, constantes, nombre no definido, `steps=0` tratado como 1).
- `app/tests/e2e/plot.spec.ts`: inserción y cableado con `evaluate_plot`
  simulado (expresión/rango por defecto, pedir de nuevo al editar,
  cortar la curva en el hueco, mostrar el error real sin curva, comando
  deshabilitado sin documento), más una prueba de axe (WCAG 2 A/AA) con
  la curva trazada y con un error visible.
- Verificado con el núcleo real en la app nativa
  (`app/scripts/native-plot-check.mjs`, captura en
  `docs/screenshots/plot-native.png`): `x^2` entre -2 y 2 es una parábola
  de una sola curva; `1 / x` entre -1 y 1 se corta en dos ramas en `x=0`;
  una expresión que no parsea (`x +`) muestra el diagnóstico real del
  núcleo ("The expression is incomplete", en inglés en esa corrida —
  confirma que el idioma de la interfaz llega hasta el mensaje).

## Pendiente (fuera de esta porción)

- **Referenciar una variable de otro cálculo del documento** (`y = R *
  x`): necesita integrarse con el grafo de `sheet.rs` (alcances,
  referencias por id), no solo con el evaluador de expresiones — la
  misma clase de trabajo que ya tiene `CalculationExtension`.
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
