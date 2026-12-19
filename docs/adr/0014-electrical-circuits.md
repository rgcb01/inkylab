# ADR-0014: Circuitos eléctricos — esquemático semántico y resolución serie (M13)

## Estado

Aceptada la arquitectura, la primera porción (2026-12-01: resistencia,
fuente de tensión DC y cable, con terminales fijos, conectividad real y
valor semántico con unidad), la segunda porción (2026-12-01: resolución
de circuito serie con ley de Ohm, ver "Segunda porción" abajo), la
tercera porción (2026-12-04: snapping entre componentes, ver "Tercera
porción" abajo), la cuarta porción (2026-12-05: accesibilidad por
teclado, ver "Cuarta porción" abajo), la quinta a novena porción
(2026-12-05/06: puntos de unión, capacitor, inductor, fuente AC y
comandos de circuito/diagrama movidos a la cinta, ver "Quinta a novena
porción" abajo) y la décima porción (2026-12-06: tierra/referencia, ver
"Décima porción" abajo), la décima-primera porción (2026-12-06:
rotulado automático e integración con el Inspector global, ver
"Décima-primera porción" abajo), la décima-segunda porción (2026-12-06:
resolución real de capacitor/inductor/fuente AC en un lazo mediante
análisis fasorial, ver "Décima-segunda porción" abajo), la décima-
tercera porción (2026-12-06: guía visual al enganchar un cable a un
terminal, ver "Décima-tercera porción" abajo) y la décima-cuarta porción
(2026-12-07: resolución de estado estable DC con capacitor/inductor
presente, ver "Décima-cuarta porción" abajo) y la décima-quinta porción
(2026-12-19: análisis nodal general para ramas en paralelo y varias
fuentes, ver "Décima-quinta porción" abajo — adelantado desde M15 a
pedido del usuario, con un solver lineal mínimo propio de M13).

## Contexto

M13 ("Ingeniería eléctrica", ROADMAP.md) no tenía ninguna porción
implementada. La meta final, ya escrita en `docs/PRODUCT_VISION.md`
§Ejemplo A, es un circuito RC con esquemático editable, R y C como
variables con unidad, ecuación de constante de tiempo y gráfico de
respuesta reactivo — pero esa es la meta, no el primer paso, igual
criterio que M12 empezó con "un rectángulo y una línea, sin álgebra".

Se preguntó al usuario por dónde arrancar, con tres caminos concretos
(esquemático sin resolver; cálculo con variables existentes sin
esquemático nuevo; los dos juntos). Eligió **esquemático primero**
(2026-11-30/12-01).

## Decisión

1. **Nodo átomo nuevo `circuit`** (misma familia que `diagram`/`plot`/
   `calculation`/`mathBlock`), archivo `CircuitExtension.ts` — **no**
   extiende `DiagramExtension.ts` (M12). La conectividad es distinta en
   naturaleza: un componente eléctrico tiene **terminales fijos** (puntos
   de conexión en posiciones conocidas según su tipo y rotación, nunca
   arbitrarias), mientras que un conector de M12 une dos formas libres
   centro-a-centro. Mezclar los dos modelos en un mismo motor de
   interacción sería forzar una abstracción que no comparten.
2. **Tres piezas en esta porción**: resistencia, fuente de tensión DC,
   cable — lo mínimo para que "conectividad" signifique algo real (una
   sola pieza no tiene nada que conectar).
3. **Símbolos**: ya decidido en `docs/SCIENTIFIC_VISUAL_LANGUAGE.md`
   §Contratos de muestras futuras — resistencia en zigzag (ANSI) entre
   dos terminales. La fuente DC usa el símbolo de dos líneas paralelas
   de distinto largo (+ larga, − corta), misma convención.
4. **El valor de un componente es una variable real con unidad**, no
   texto libre: se evalúa con el motor de expresiones YA existente
   (`evaluate_sheet`, `crates/engineering-core/src/sheet.rs`) — mismo
   criterio que "M10: tablas con fórmulas" fue un hallazgo, no una
   construcción. Un componente con nombre `R1` y valor `10 kΩ` se maneja
   exactamente como una definición de cálculo (`R1 := 10 kΩ`) metida en
   el mismo grafo de variables del documento: utilizable después en
   cualquier otra fórmula (p. ej. una ecuación de ley de Ohm escrita a
   mano, que ya funciona hoy sin código nuevo). Las unidades eléctricas
   (V, Ω, A, F) ya existen en `units.rs` — sin trabajo nuevo de Rust para
   esto.
5. **Terminales y cables**: cada componente declara sus terminales como
   offsets fijos relativos a su posición/rotación (p. ej. una resistencia
   horizontal de ancho `W` tiene terminales en `(0, h/2)` y `(W, h/2)`).
   Un cable (`WireShape`) conecta DOS terminales por referencia
   (`{componentId, terminal}` en cada extremo) — nunca coordenadas
   propias para sus extremos conectados, mismo principio que el
   `ConnectorShape` de M12 §Cuarta porción (la relación se recalcula en
   cada render desde la geometría actual, nunca se guarda una posición
   que pueda desincronizarse). Un cable puede además tener un tramo
   intermedio con uno o más vértices arrastrables (para no forzar
   siempre una línea recta entre dos puntos cualquiera), guardados como
   coordenadas propias de ESE cable (no de un terminal).
6. **Snapping**: mismo criterio de M12 — grilla durante el arrastre de un
   componente completo; un cable debe enganchar EXACTO a un terminal
   dentro de un radio (reusa `SNAP_RADIUS`), nunca queda "cerca pero sin
   conectar". Rotación de un componente en pasos de 90° (0/90/180/270°,
   sin ángulos libres en esta porción — los componentes eléctricos casi
   siempre se dibujan en horizontal o vertical).
7. **Sin resolución de circuito en esta porción**: ni ley de Ohm
   automática, ni verificación de que el circuito esté cerrado o tenga
   cortos. Eso es la(s) siguiente(s) porción(es) (ver Pendiente).

## Por qué

- **Nodo nuevo, no extensión de M12**: forzar terminales fijos dentro del
  modelo de "forma libre + conector centro-a-centro" de `DiagramExtension.ts`
  habría significado una rama de comportamiento paralela dentro del mismo
  archivo para un modelo de datos incompatible (terminales con offsets
  fijos por tipo de componente vs. coordenadas libres) — más confuso que
  un archivo propio, y consistente con que M12 y M13 son milestones
  distintos del roadmap con sus propios ADR.
- **Reusar `evaluate_sheet` para el valor**: evita inventar un segundo
  parser de cantidades con unidad cuando ya existe uno probado,
  consistente con `scientific-computing` (toda cantidad física con
  unidad pasa por una sola fuente de verdad) y con el principio general
  del proyecto de no duplicar lógica científica entre TypeScript y Rust
  (CLAUDE.md). También es lo que hace que "R1" ya sea usable en una
  ecuación de otra parte del documento sin ningún trabajo adicional.
- **Terminales fijos, no arrastrables por separado**: un terminal es
  parte de la IDENTIDAD semántica del componente (una resistencia de dos
  terminales siempre tiene exactamente dos, en los extremos de su
  cuerpo) — dejar que el usuario los mueva libremente rompería la
  correspondencia entre el símbolo dibujado y lo que representa
  eléctricamente.
- **Sin resolución todavía**: resolver un circuito real (ley de Ohm para
  el caso serie trivial, análisis nodal para topologías arbitrarias)
  significa decidir el alcance de un solver nuevo — mejor decidirlo con
  evidencia de cómo se usa la conectividad real en esta porción, no
  antes. Mientras tanto, nada impide a un usuario avanzado escribir la
  ecuación a mano.

## Diseño

- **`CircuitExtension.ts`** (nuevo): nodo átomo de bloque (`circuit`).
  Sus piezas (`ResistorShape`, `SourceShape`, `WireShape`) se guardan como
  JSON en un único atributo `components` — aditivo, sin cambio de
  esquema (un archivo sin `data-components` es un circuito vacío, mismo
  criterio que `shapes` en `DiagramExtension.ts`).
  - `ResistorShape`/`SourceShape`: `{id, kind, x, y, rotation: 0|90|180|270, name, valueExpr}`.
    `name` es el nombre de variable (`R1`, `V1`, editable); `valueExpr` es
    la expresión de su valor (`10 kΩ`), evaluada como una definición
    `name := valueExpr` inyectada en `collectDocumentSheet`.
  - `WireShape`: `{id, kind: "wire", from: {componentId, terminal}, to: {componentId, terminal}, waypoints: {x,y}[]}`.
  - Terminales por tipo/rotación: función pura `terminalsOf(shape)` que
    devuelve los puntos absolutos de un componente dados su posición y
    rotación — la misma función la usan el render, el hit-testing de
    "enganchar un cable" y el recálculo de un `WireShape` en cada render.
- **`documentSheet.ts`**: `collectDocumentSheet` gana una rama
  `node.type.name === "circuit"` que, por cada componente con `name`, agrega
  un `SheetBlock` con `source: \`${name} := ${valueExpr}\`` e id derivado
  (`circuit:<circuitId>:<componentId>`, mismo patrón que `liveMathId`) —
  sin tocar la forma de `evaluate_sheet` en Rust.
- **Ribbon**: pestaña Insertar, nuevo grupo "Circuito" (o dentro de
  "Contenido científico", a decidir en el plan con el inventario real de
  espacio) con "Circuito" (inserta el nodo con una resistencia y una
  fuente ya conectadas, mismo criterio que un diagrama/gráfica trae algo
  visible de entrada), "Resistencia", "Fuente de tensión", "Cable".
- **i18n**: nuevas claves bajo `m.circuit.*` (nombre, insertar cada pieza,
  campos de nombre/valor, sin selección).

## Verificado

- `circuit.spec.ts`: 18/18. Suite completa del proyecto: 487/487. Lint
  y `svelte-check` limpios.
- Verificación visual nativa real (WebView2, no solo Playwright):
  `scripts/native-circuit-check.mjs`, capturas en
  `docs/screenshots/circuit-native-*.png` — confirma contra el núcleo
  REAL (no el mock de `circuit.spec.ts`) que el valor de un componente
  se evalúa y muestra ("R1 = 1 kΩ", "V1 = 5 V"); un cable conecta dos
  terminales; rotar mueve el cable al terminal nuevo con coordenadas
  enteras exactas.
- **Revisión final de la rama**: dos pasadas independientes con
  fresh reviewers (modelo opus) — ambas encontraron, por su cuenta y
  de forma reproducible (una incluso escribió una prueba temporal con
  tecleo real para confirmarlo), los mismos tres hallazgos reales:
  - **Crítico, corregido**: escribir en Nombre/Valor/X/Y perdía el
    foco a la primera tecla — cada evento `input` dispara `commit()` →
    `update()` → `renderFields()`, que reconstruía el DOM de los
    campos sin condición. Las pruebas no lo detectaban porque usaban
    `.fill()` (un solo evento, no tecla por tecla). `renderFields()`
    ahora solo reconstruye cuando cambia la selección; con la misma
    forma seleccionada, refresca los campos que NO tienen el foco.
  - **Importante, corregido**: `terminalsOf()` daba el mismo par de
    puntos para 0°/180° y 90°/270°, así que la polaridad de la fuente
    DC (la placa larga "+" siempre junto al terminal "a") nunca
    cambiaba al rotar 180°/270° — un segmento de dos puntos tiene
    simetría de 180° (mismos puntos absolutos), así que el fix
    intercambia cuál extremo es "a"/"b" para 180°/270° sin tocar la
    geometría.
  - **Importante, corregido**: borrar el componente que era el origen
    pendiente de un cable no limpiaba `pendingWireFrom` — el siguiente
    clic en otro terminal podía confirmar un `WireShape` apuntando a
    un id ya borrado. Limpiado en tres lugares (botón Eliminar,
    `update()`, `handleTerminalClick`).
  - **Importante, diferido deliberadamente**: el esquemático es
    operable solo con mouse (selección, arrastre, cable y rotar no
    tienen ruta de teclado); "Rotar"/"Eliminar componente" ahora se
    deshabilitan sin selección (mitigación parcial ya hecha, mismo
    criterio "nada de botones falsos" de CLAUDE.md), pero falta una
    ruta de teclado real para seleccionar un componente y crear un
    cable — mismo hueco heredado de M12 (manijas de línea/rectángulo
    también son solo de mouse), ver Pendiente abajo.

Diferidos deliberadamente (Minor de ambas revisiones, ninguno
bloqueante): un cable es difícil de clickear por sí solo (trazo de
1.5px sin área ancha, a diferencia de los componentes); editar el
valor de un componente no marca "pendiente/obsoleto" a los cálculos
que dependen de él (`calculationResults.markEdited` no se llama
todavía); un nombre con texto inválido genera un mensaje de error
del núcleo un poco confuso en vez de uno específico para circuitos;
la prueba de nombre duplicado solo prueba que las dos definiciones se
mandan a evaluar, no el diagnóstico real (ya cubierto aparte en
sheet.rs); sin límites de lienzo (arrastrar o el desplazamiento de
`shapes.length*20` al agregar puede sacar un componente del
`viewBox` visible tras varias piezas).

## Segunda porción: resolución de circuito serie (ley de Ohm)

Implementada (2026-12-01) — plan completo en
`docs/superpowers/plans/2026-12-01-circuit-series-ohm.md`. El usuario
eligió esta dirección ("Resolución (Ohm)") frente a adelantar
accesibilidad por teclado del esquemático, tras cerrar la primera
porción.

**Decisión**: cuando un bloque `circuit` forma una única malla serie
cerrada (cada terminal conectado por exactamente un cable, exactamente
una fuente, uno o más resistores), se calcula la corriente real del
lazo (`I = V / R_total`) y la caída de tensión de cada resistencia
(`V = I·R`) con el motor de unidades ya existente (`Quantity`/`Dim` de
`units.rs`) — nunca reimplementado en TypeScript. Cualquier otra
topología (circuito abierto, cortocircuito, más de una fuente, sin
fuente, rama paralela, valor con unidad incompatible, o la propia
definición de un componente con error) es un diagnóstico explícito y
localizado, nunca un número silenciosamente incorrecto
(`scientific-computing`). Análisis nodal general para topologías
arbitrarias queda fuera, pendiente de la infraestructura de sistemas de
ecuaciones de M15.

Un circuito recién insertado (sin cables) nunca se manda a resolver —
decisión del lado cliente (`circuitSolvePlugin`), no del núcleo: no hay
ningún "intento" de lazo todavía, así que no debe aparecer ningún
diagnóstico prematuro (CLAUDE.md, nada de avisos/botones falsos). El
núcleo (`solve_series`) es total y siempre intenta resolver lo que
recibe; es el cliente quien decide CUÁNDO vale la pena preguntarle.

**Diseño**:
- `crates/engineering-core/src/circuit.rs` (nuevo): `solve_series()`
  pura — construye los "nodos eléctricos" uniendo terminales por cada
  cable (union-find simple, sin crate externa); grado exactamente 2 en
  todo nodo más conectividad total identifica una única malla serie
  (grado > 2 es una rama paralela; grado < 2 o mallas desconectadas es
  circuito abierto; un componente puenteado a sí mismo es corto).
- Comando Tauri `solve_circuits` (`app/src-tauri/src/lib.rs`): mismo
  patrón que `evaluate_plots` — re-evalúa `evaluate_sheet` una vez y lo
  comparte entre todos los circuitos del lote. Cada componente se busca
  por el mismo id calificado que ya usaba la porción anterior
  (`circuitComponentId`, documentSheet.ts) — una sola fuente de verdad
  para ese formato, nunca rearmado en Rust.
- `documentSheet.ts`: `collectDocumentSheet` gana un tercer campo,
  `circuits: CircuitRequest[]` (topología completa de cada bloque,
  con o sin cables — filtrar por "tiene al menos un cable" es
  responsabilidad de quien lo consume, no de esta función).
- `CircuitExtension.ts`: `circuitSolvePlugin`, mismo patrón que
  `plotPlugin` (debounce 150 ms); el resultado se guarda en
  `circuitSolutions.svelte.ts` (nuevo store, mismo patrón que
  `plotResults.svelte.ts`) y se pinta junto al esquemático — `I = ...`
  bajo la fuente, `V = ...` bajo cada resistencia con caída, o un único
  `.circuit-diagnostic` cuando la topología no es válida.

### Verificado (segunda porción)

- `circuit.rs`: 13/13 pruebas (las 10 originales más 3 de la revisión
  final: dos mallas serie desconectadas en un mismo bloque, resistencia
  negativa, corriente que desborda a infinito). `solve_circuits_tests`
  (`lib.rs`): 5/5 (las 2 originales más 3 de la revisión: dos circuitos
  independientes en un mismo lote, `value_id` ausente, diagnóstico en
  inglés). Suite completa de Rust: 159/159 (`engineering-core`), 11/11
  (`app`). `circuit.spec.ts`: 25/25 (18 de la primera porción más 7 de
  esta). Suite completa de Playwright: 498/498.
- Verificación nativa real (WebView2): cerrar el segundo cable del lazo
  del script existente y leer el resultado contra el núcleo REAL —
  `I = 5 mA`, `V = 5 V` (5V / 1kΩ), exactamente la ley de Ohm calculada a
  mano. `docs/screenshots/circuit-native-solved.png`.
- **Revisión final** (agente con contexto fresco, modelo Opus, sobre el
  diff completo de la porción): confirmó la detección de topología
  (union-find, grado de nodo, puenteo, conectividad) y la aritmética de
  `Quantity`/`Dim` como correctas para todos los casos que probó a mano
  (incluidos varios no cubiertos todavía por una prueba automatizada en
  ese momento). Encontró y se corrigieron cuatro hallazgos Importantes
  reales:
  - Los diagnósticos mostraban el `id` interno del componente (un UUID)
    y la dimensión real en unidades base SI (`kg·m²/(s³·A²)`) — ninguno
    de los dos le dice nada a quien lee el mensaje. `SeriesComponent`
    gana un campo `label` (el nombre visible, `R1`/`V1`..., con un
    genérico "resistencia"/"fuente" si el componente todavía no tiene
    nombre) que los diagnósticos usan en vez del `id`; `IncompatibleUnit`
    ahora dice la unidad que SÍ se esperaba (Ω o V), no la real en
    unidades base.
  - Ningún lector de pantalla podía enterarse del resultado ni del
    diagnóstico: ambos son `<text>` dentro de un `<svg role="img">`, cuyos
    hijos son presentacionales. Nueva región viva
    (`role="status" aria-live="polite"`, visualmente oculta) fuera del
    SVG, actualizada en cada render con el mismo texto.
  - Una resistencia con magnitud negativa se calculaba igual (corriente
    con el signo volteado, sin ningún aviso) — nuevo diagnóstico
    `NegativeResistance`, nunca un número.
  - 3 de los 5 puntos de "Review Focus" del plan no tenían una prueba que
    los ejecutara de punta a punta (dos circuitos independientes en un
    mismo documento; cambiar a un valor inválido en un lazo ya resuelto;
    borrar el cable que cierra el lazo) — las tres tienen prueba ahora
    (Rust y/o E2E, según el caso).
  - Además (Minor, corregido de paso por ser una línea): un resultado
    (corriente o caída) que desborda a `f64::INFINITY` ahora es
    diagnóstico (`Overflow`), nunca Infinity mostrado como si fuera un
    número real; el "no definido" de un componente sin bloque de valor
    ya no está escrito a mano en `lib.rs` (`CircuitError::UndefinedComponent`,
    la misma fuente de verdad que el resto de los mensajes).
- Diferidos deliberadamente (Minor de la revisión, ninguno bloqueante):
  mensaje de "circuito abierto" poco específico para el caso de dos
  mallas desconectadas entre sí (dice "un terminal no está conectado",
  que no es exactamente lo que pasa); un cable puenteando un componente
  DENTRO de un lazo mayor se diagnostica como corto aunque el resto del
  lazo sería resoluble; `terminal`/`kind` inválidos en el JSON (archivo
  corrupto) se interpretan silenciosamente en vez de rechazarse; el
  resultado anterior queda visible unos ~150ms+IPC mientras llega uno
  nuevo tras editar un valor (mismo comportamiento ya aceptado de
  `plotPlugin`). **Hallazgo nuevo, también diferido** (encontrado al
  escribir las pruebas de esta porción, no por el agente de revisión):
  en la posición por defecto (R1 y V1 en fila horizontal), el cable que
  cierra un lazo de dos vuelve en línea recta colineal con el cuerpo de
  ambos componentes — un clic para reseleccionar uno de los dos después
  de cerrar el lazo puede resolver al cable en vez de al componente.
  Mismo tipo de hueco que "un cable es difícil de clickear por sí solo"
  de la primera porción; una guía de enganche o una separación visual
  mínima entre cable y componente lo resolvería, pero es una porción de
  diagramación nueva, no de resolución.

## Tercera porción: snapping entre componentes

Implementada (2026-12-04) — decisión del usuario tras cerrar la segunda
porción: "seguir sumando piezas al esquemático", empezando por la más
barata de las tres ofrecidas (snapping, más piezas pasivas, análisis
nodal general).

**Decisión**: al arrastrar un componente, si alguna de sus DOS terminales
prospectivas cae a menos de `SNAP_RADIUS` (12, mismo valor que M12) de
una terminal de OTRO componente del mismo circuito, se engancha exacto
ahí — gana sobre la grilla dentro de su radio. Mismo criterio que
`snapAnchor()` en `DiagramExtension.ts` (M12 §Tercera porción): alinear
con algo que ya está en el esquemático es casi siempre más útil que la
grilla, y es más fácil cablear dos componentes cuyas terminales ya
coinciden exactamente.

**Diseño**: `snapComponentPosition(x, y, rotation, shapes, excludeId)`
en `CircuitExtension.ts` — función pura, exportada (testeable aparte de
la `NodeView`), que calcula las dos terminales que tendría el componente
arrastrado en `(x, y)` con esa rotación (reusando `terminalsOf`), las
compara contra las terminales de todos los demás componentes (nunca un
cable, que no tiene terminales propias) y devuelve la posición ajustada
por la delta exacta hacia la terminal más cercana dentro del radio, o el
resultado de `snap()` (grilla) si ninguna está cerca. `draggedShape()` la
usa en vez de `snap()` directo.

**Por qué una función pura separada** (en vez de otra rama inline dentro
de `draggedShape`): permite escribir la prueba crítica de esta porción
sin orquestar un arrastre completo — aunque, dado que la lógica es corta
y ya estaba cableada con `draggedShape`, la prueba real que se escribió
es E2E (ver "Verificado"), no una prueba unitaria aislada de la función;
queda como posible mejora de prueba, no como deuda de diseño.

### Verificado (tercera porción)

- `circuit.spec.ts`: 26/26 (las 25 anteriores más 1 nueva). Suite
  completa de Playwright: 495/495. Lint y `svelte-check` limpios.
- La prueba nueva mueve la fuente a una posición FUERA de la grilla
  (177, 83) con sus campos X/Y (que nunca pasan por `snap()`, solo el
  arrastre lo hace) antes de arrastrar la resistencia cerca de esa
  terminal — así, un resultado exacto ahí solo puede ser por el
  enganche a otro componente, nunca por coincidir con la grilla por
  casualidad (en la posición por defecto, ambos componentes ya están
  sobre la grilla, así que esa coincidencia habría sido un falso
  positivo real). Confirmada en rojo (sin la corrección, cae a (80, 80),
  el resultado de la grilla) antes de implementar.
- Verificación nativa real (WebView2): un segundo circuito, aislado del
  primero, repite el mismo experimento contra la app real —
  `componentSnap: { x: "77", y: "83" }`, exactamente la terminal de la
  fuente, confirmado también visualmente (`circuit-native-snapped.png`:
  las dos terminales se tocan, sin separación).
- **Revisión final** (agente de contexto fresco, Opus, sobre el diff
  completo de esta porción): confirmó la geometría (exclusión del
  propio componente y de los cables, elección determinista en empates,
  elección correcta de terminal propia con cualquier rotación, caída a
  la grilla sin nada cerca, `terminalPoint()` de los cables ya
  conectados sigue resolviendo bien) y el rendimiento (O(4N) por
  `mousemove`, insignificante) como correctos. Encontró y se
  corrigieron dos hallazgos Importantes reales:
  - La fórmula original (`x + (terminal_ajena − terminal_propia)`) no
    cancelaba exacto en punto flotante para una `x` con decimales
    (confirmado con un experimento en Node: 68.3 da
    `76.99999999999999`, no `77`, bajo esa fórmula) — nunca ocurre con
    deltas de arrastre enteros (de ahí que la prueba E2E original no lo
    detectara), pero sí con una `x` fraccionaria real (zoom, DPI, o
    directamente escrita en el campo). `snapComponentPosition()` ahora
    calcula el resultado directo desde la terminal ajena, nunca sumando
    y restando sobre un número ya fraccionario — mismo criterio que
    `snapAnchor()` en M12.
  - Dos terminales enganchadas exactas (el propio objetivo de esta
    porción) quedaban imposibles de clickear para cablearlas: la manija
    dibujada después tapaba del todo a la primera (un primer intento de
    separarlas 4 unidades resultó insuficiente — el radio PINTADO real
    de una manija es ~5.75, no 5, por su `stroke-width`). Corregido
    separando 10 unidades, más del doble de ese radio. Verificado
    también nativamente: `wireAfterSnap: 1`
    (`circuit-native-snapped-wired.png`).
  - De paso (Minor): `snapComponentPosition()` recibe el
    `CircuitComponent` original en vez de construir un "resistor" falso
    solo para calcular sus terminales.
- Diferido deliberadamente (Minor de la revisión, no bloqueante):
  cobertura de prueba más fina (deltas con decimales vía mouse real en
  vez del campo directo, enganche específicamente por la terminal "a",
  las cuatro rotaciones, empates exactos) — la corrección es
  correcta por construcción (no depende de qué terminal/rotación
  ganó), así que estas son pruebas adicionales de robustez, no deuda
  de corrección.

## Cuarta porción: accesibilidad por teclado

Implementada (2026-12-05) — decisión del usuario, consistente con la
prioridad permanente de este proyecto de favorecer el trabajo visual/de
editor sobre profundizar el cálculo: cerrar el hueco de teclado del
esquemático (heredado desde la primera porción, ver "Verificado"
arriba) en vez de avanzar análisis nodal o piezas nuevas. Diseño y plan
completos en
`docs/superpowers/specs/2026-12-04-circuit-keyboard-accessibility-design.md`
y `docs/superpowers/plans/2026-12-04-circuit-keyboard-accessibility.md`.
Alcance: solo M13 (el hueco análogo de M12 queda fuera, deliberadamente).

**Decisión**: cada forma (componente o cable) es ahora un elemento SVG
real con `tabindex`, foco visible y manejador de teclado — Tab/Mayús+Tab
recorren las formas en orden de creación, Enter/Espacio sobre un
terminal enfocado inicia o cierra un cable (mismo gesto que hoy hace un
clic), igual que la ruta de teclado ya existente para mover/rotar un
componente seleccionado. `aria-label` describe cada forma (tipo + nombre
o índice ordinal si no tiene nombre; para un cable, ambos extremos con
su terminal) para que un lector de pantalla distinga formas que de otro
modo compartirían el mismo nombre visible.

**Diseño**: el foco por teclado y la selección por mouse comparten el
mismo estado de "forma seleccionada" (`setSelected`), nunca dos fuentes
de verdad paralelas — seleccionar con mouse mueve el foco a esa forma, y
enfocar con teclado selecciona. `shapeAriaLabel()` (nuevo, en
`CircuitExtension.ts`) calcula la etiqueta de cada forma a partir del
estado actual del circuito (nunca un texto hardcodeado), incluyendo un
índice ordinal (posición entre las formas del mismo tipo, 1-based)
cuando el componente no tiene nombre propio, y la terminal de cada
extremo para un cable.

**Verificado (cuarta porción)**:

- `circuit.spec.ts`: 32/32 (las 26 anteriores más 6 nuevas de teclado).
  Suite completa de Playwright: 505/505 antes de la revisión final.
- Verificación nativa real (WebView2): un tercer circuito aislado,
  navegado y cableado 100% por teclado (Tab hasta la resistencia, Enter
  sobre su terminal, Tab hasta la terminal de la fuente, Enter) —
  `keyboardSelectedName: "R1"`, `wireByKeyboard: 1`, confirmado también
  visualmente (`circuit-native-keyboard.png`: resistencia seleccionada y
  cableada a la fuente, inspector mostrando "Nombre R1").
- **Revisión final** (agente de contexto fresco, Opus, sobre el diff
  completo de la porción): confirmó la navegación por teclado, el
  manejo de foco y los `aria-label` como correctos para los casos que
  probó a mano. Encontró y se corrigieron un hallazgo Crítico y tres
  Importantes reales:
  - **Crítico**: un clic de mouse después de haber usado el teclado no
    cambiaba la selección de verdad — `renderShapes()` capturaba el
    foco viejo (que el navegador todavía no había movido al elemento
    clicado, porque ese movimiento de foco por defecto corre DESPUÉS
    del manejador de `mousedown`) y lo restauraba al final, lo que
    disparaba `focusin` de nuevo y revertía lo que el mouse acababa de
    elegir. Corregido con un `blur()` explícito al principio del
    manejador de `mousedown` cuando el foco actual está dentro del SVG.
  - **Importante**: `renderShapes()` restauraba el foco también cuando
    `document.activeElement` ya no pertenecía a ESTE circuito (caso
    reproducible por copiar/pegar un bloque `circuit` completo — el
    `uniqueIdPlugin` solo regenera el id del bloque, no los ids dentro
    del JSON de `components`, así que dos circuitos pueden compartir
    ids de forma tras un copy/paste). Corregido ignorando un
    `activeElement` fuera del propio `svg`. *Ruling*: se aplicó la
    corrección sin construir infraestructura de prueba nueva para
    reproducir el escenario completo de copy/paste (requeriría un hook
    de prueba exclusivo en el editor) — es una mejora defensiva de
    costo cero, y el riesgo de estar equivocado es bajo (en el peor
    caso, el comportamiento vuelve a ser el de antes de este fix).
  - **Importante**: borrar con Enter el componente enfocado dejaba el
    foco en `<body>` — al no quedar selección, el propio botón
    "Eliminar componente" se deshabilita, y un elemento deshabilitado no
    puede retener el foco. Corregido moviendo el foco a la siguiente
    forma enfocable, o al primer botón de la barra si no queda ninguna.
  - **Importante**: dos componentes del mismo tipo sin nombre propio (o
    dos cables de un mismo lazo cerrado) compartían el mismo
    `aria-label` exacto. Corregido con el índice ordinal y, para
    cables, la terminal de cada extremo (ver "Diseño" arriba).
- Diferido deliberadamente (Minor de la revisión, no bloqueante):
  cobertura de prueba más fina para combinaciones de rotación/orden de
  Tab, y `getByRole` sin `exact: true` en algunas pruebas nuevas (riesgo
  de coincidencia ambigua si se agregan más formas con nombres que
  comparten prefijo) — ninguno afecta la corrección del comportamiento
  verificado.

## Quinta a novena porción: puntos de unión, piezas pasivas, fuente AC y comandos en la cinta

Implementadas (2026-12-05/06) — una sola entrada para las cinco, en vez de
un cierre de porción propio por cada pieza chica (prioridad permanente del
usuario de menos ritual cuando el trabajo se hace en lote; el diseño
corto de la quinta porción sí quedó escrito aparte, antes del lote:
`docs/superpowers/specs/2026-12-05-circuit-junction-dots-design.md` y su
plan en `docs/superpowers/plans/`).

- **Quinta porción — puntos de unión**: dos o más cables que comparten
  una terminal (rama en paralelo, ya mecánicamente posible desde la
  segunda porción) ahora dibujan un punto relleno ahí (IEEE 315 / ANSI
  Y32.2), antes del trazo de los cables para que el cable quede encima.
  Puramente derivado de `renderShapes()` — cuenta referencias
  `{componentId, terminal}` entre los `from`/`to` de cada cable, sin
  guardar nada nuevo en el modelo; decorativo (`aria-hidden`), nunca
  seleccionable.
- **Sexta/séptima/octava porción — capacitor, inductor, fuente AC**:
  mismo modelo de dos terminales fijas que resistencia/fuente DC
  (`CircuitExtension.ts`), símbolo propio por tipo (dos placas iguales;
  bobina ANSI; círculo + onda senoidal IEEE/IEC). Deliberadamente sin
  resolución en `solve_circuits`: `ComponentKind::Capacitor/Inductor/
  AcSource` en Rust (`circuit.rs`) hace que `solve_series` devuelva un
  `CircuitError` explícito ("No soportado todavía: …") apenas uno
  participa en el lazo, revisado ANTES que cualquier otro chequeo de
  topología — nunca un número en Ohm silenciosamente incorrecto a partir
  de un valor en faradios/henrios/voltios AC (scientific-computing).
- **Novena porción — comandos de circuito/diagrama en la cinta**: cada
  bloque de circuito/diagrama tenía su propia barra de botones inline
  (`.circuit-toolbar`/equivalente de diagrama) desde M12/M13 — una
  segunda superficie de comandos fuera de la cinta, inconsistente con
  Tabla/Ecuación (professional-desktop-ui, RIBBON_SPEC.md §4) y con la
  regla de que los comandos de la cinta nunca roban el foco al pulsarlos
  con mouse (esa barra inline sí lo hacía). Se la reemplazó por dos
  pestañas contextuales nuevas, "Circuito" y "Diagrama" (RIBBON_SPEC.md
  §3–§4), con `circuitContext.svelte.ts`/`diagramContext.svelte.ts`
  (nuevos, mismo criterio que `mathContext.svelte.ts`: deciden sobre qué
  instancia actúan los comandos cuando hay más de un circuito/diagrama).
  Los comandos `circuit.*`/`diagram.*` se registraron en el
  `commandRegistry` por primera vez (antes eran manejadores de DOM
  propios del bloque, nunca alcanzables desde la paleta de comandos ni
  los menús).
- **Revisión final (lote completo, agente de contexto fresco)**: 8
  ángulos en paralelo sobre el diff completo del lote; 4 hallazgos
  Importantes confirmados y corregidos, cada uno con su propia prueba
  RED→GREEN:
  - Los comandos `circuit.*`/`diagram.*`, al registrarse en el
    `commandRegistry` por primera vez, aparecían siempre en la paleta de
    comandos (sin `isAvailable`) y no-opeaban en silencio si se
    ejecutaban sin un circuito/diagrama actual. Corregido con
    `isAvailable: () => !!circuitContext.active` (y el equivalente de
    diagrama) en cada uno.
  - `nextComponentPosition()` ubicaba el cuarto componente agregado por
    botón exactamente en el borde inferior del `viewBox` (`y = 240 =
    VIEW_H`) — se recortaba a la mitad. Corregido subiendo `VIEW_H` a
    360 (margen para varias filas más de la grilla de 3 columnas).
  - `clearIfOutside` (circuitContext.svelte.ts/diagramContext.svelte.ts)
    corría solo en `mousedown` — a propósito, para no desactivar con el
    `focusin` puramente programático que Tiptap dispara al
    contenteditable principal como efecto colateral de CUALQUIER
    comando. Pero eso significaba que un Tab de teclado genuino, que
    tampoco trae `mousedown`, nunca desactivaba — la pestaña contextual
    quedaba pegada. Corregido: el `focusin` ahora también desactiva,
    salvo que su `target` sea exactamente la raíz `.tiptap` (la única
    firma real del refoco programático de Tiptap; un Tab real deja el
    foco en un elemento concreto, nunca en esa raíz).
  - `.circuit-canvas` no tenía su propio anillo de `:focus-visible`,
    aunque `svg.tabIndex = -1` ya lo vuelve blanco de foco real cuando se
    borra el último componente (cuarta porción). Corregido con el mismo
    anillo de 2px que el resto del esquemático.
- **Verificado**: `circuit.spec.ts` 57/57, `diagram.spec.ts` 48/48 (105
  juntas). Verificación nativa real (WebView2) de las 4 piezas nuevas,
  los puntos de unión y el refactor de cinta, con capturas en
  `docs/screenshots/circuit-native-*.png` y `diagram-*-native-*.png`.

## Décima porción: tierra/referencia

Implementada (2026-12-06) — última pieza pendiente para el circuito RC
completo del Ejemplo A de PRODUCT_VISION.md. A diferencia de toda otra
pieza de este esquemático, tiene **una sola terminal** y **ni nombre ni
valor propio**: no es una cantidad física como R/C/L/V, sino un marcador
de referencia (0V) sobre un nodo ya existente.

- **Modelo**: `GroundShape` (`CircuitExtension.ts`) — `{id, kind:
  "ground", x, y, rotation, name: "", valueExpr: ""}`. Mantiene `name`/
  `valueExpr` (siempre vacíos) en vez de un tipo sin esos campos, para no
  forzar un caso especial en `addComponent`/`CircuitComponent` en
  general; sí se especializan `renderFields()` (solo X/Y, nunca Nombre/
  Valor — mostrar esos campos para algo sin valor sería la funcionalidad
  decorativa que CLAUDE.md prohíbe) y `shapeAriaLabel()` (`m.circuit.
  groundLabel(index)`, nunca un nombre propio).
- **Símbolo**: `groundSymbol()` — un tramo corto (`GROUND_STEM_LENGTH`,
  dirección según `rotation`) desde la terminal hasta tres barras
  horizontales de largo decreciente (IEEE 315/ANSI Y32.2). `terminalsOf`
  devuelve `{a: p, b: p}` (el mismo punto dos veces) para que el código
  genérico de dos terminales (snapping de arrastre, hit-area) siga
  funcionando sin casos especiales; una nueva función `terminalCount(kind)`
  (1 para tierra, 2 para todo lo demás) sí distingue en el ÚNICO lugar
  donde "b" sería un blanco de clic/foco fantasma: el modo "Cable" nunca
  ofrece una segunda terminal propia para la tierra.
- **Exclusión del solver, sin ningún cambio en Rust**: `documentSheet.ts`
  ya armaba `request.components` a partir de una lista explícita de
  `kind`s conocidos (resistor/source/capacitor/inductor/acSource) —
  "ground" deliberadamente nunca se agregó a esa lista, así que nunca
  llega a `solve_circuits` como un `SeriesComponent` más. Su cable, si lo
  tiene, SÍ viaja en `request.wires` (esa recolección es independiente de
  a qué está conectado) y solo une ese nodo en el union-find de
  `solve_series` — sin aportar terminales propias al chequeo de "cada
  nodo real tiene grado 2", nunca lo abre. Pin de este invariante al nivel
  del core: `circuit.rs::a_wire_to_a_component_outside_the_list_never_changes_the_solution`
  (un cable a un `component_id` ausente de `components` no cambia el
  resultado frente al mismo lazo sin ese cable).
- **Verificado**: `circuit.spec.ts` 63/63 (3 pruebas nuevas: una sola
  terminal real sin Nombre/Valor, cableada a un lazo válido sin cambiar la
  corriente ni aparecer en `solve_circuits`, y axe sin violaciones con
  tierra seleccionada), `circuit.rs` 17/17. Hallazgo real de esta porción,
  no del producto: `clickTerminal()` (helper de prueba) solo consultaba
  `boundingBox()` una vez — bajo los 8 workers de Playwright, el solve
  asíncrono *debounced* de un cable anterior reconstruye el SVG entero
  (`replaceChildren`) y podía dejar la siguiente terminal sin blanco un
  instante; ya flaqueaba para capacitor/inductor antes de esta porción
  (confirmado en el baseline limpio). Corregido con una espera que
  reintenta hasta encontrar la terminal, beneficiando a toda prueba que ya
  usaba ese helper.

## Décima-primera porción: rotulado automático e integración con el Inspector

Implementada (2026-12-06) — cierra las dos últimas piezas chicas de
"Pendiente" nombradas explícitamente para M13: rotulado automático de
nombres e integración con el inspector de propiedades. El mismo hueco de
integración seguía abierto en ADR-0011 (diagramas, M12); esta porción lo
resuelve solo para `circuit`, con un mecanismo pensado para que una
porción futura de M12 lo reutilice sin rediseño.

- **Rotulado automático**: `nextComponentName()` (`CircuitExtension.ts`)
  — letra fija por tipo (convención SPICE: R resistencia, C capacitor, L
  inductor, V fuente — **DC y AC comparten el contador de "V"**, ambas
  son fuentes de tensión, distinguidas por su `kind` real, nunca por el
  nombre), sin colisión con cualquier nombre YA en uso con esa letra
  (puesto a mano o automático — renombrar R1 a mano a "R5" hace que el
  próximo agregado sea "R6", nunca repite un número salteado). Tierra
  nunca llama a esto (decisión de la décima porción: no tiene nombre).
  Alcance deliberado: sin colisión DENTRO del mismo circuito solamente —
  dos circuitos distintos nombrando ambos "R1" a mano ya era posible
  antes de esta porción y sigue siéndolo (mismo riesgo preexistente que
  nombres de variable duplicados en cualquier cálculo del documento, no
  nuevo aquí).
- **Integración con el Inspector**: Nombre/Valor/X/Y de la forma
  seleccionada se editan ahora en `PropertiesInspector.svelte` (el panel
  global de la derecha), igual que tabla/imagen/cálculo — nunca más en
  una franja propia dentro del bloque (`.circuit-fields`, retirada por
  completo junto con sus helpers `textField`/`numberField`/
  `renderFields`). Un `circuit` es un solo nodo átomo de ProseMirror
  (`atom: true`): sus componentes/cables viven en el estado propio del
  `NodeView`, invisibles para `describeSelection()` (que solo ve
  selección real de ProseMirror). El puente es el mismo que ya usa la
  pestaña contextual "Circuito" del ribbon —
  `circuitContext.active.selected`/`.setSelectedField()`, nuevos en
  `CircuitHandle` (`circuitContext.svelte.ts`) — así que no hizo falta
  ningún mecanismo nuevo, solo extender uno existente.
  - **Hallazgo real de esta porción** (no capturado por ningún test hasta
    manejarlo a mano en el navegador): `circuitContext.svelte.ts` ya
    desactivaba el circuito "actual" en cualquier `mousedown`/`focusin`
    fuera de `.circuit-block` y `.ribbon` (para que un clic real en prosa
    apagara la pestaña contextual) — el Inspector es un `<aside>` fuera
    de ambos por diseño (misma raíz para toda selección del documento),
    así que clickear/enfocar su propio campo "Nombre" apagaba el circuito
    en el mismo instante en que se lo editaba. Corregido agregando
    `.inspector` a la misma excepción que ya tenía `.ribbon` (un control
    real del circuito que vive fuera del bloque a propósito).
  - Selección por mouse o teclado (sin pasar por `commit()`, que ya
    bumpeaba `activeEditorState.version` indirectamente vía la
    transacción de ProseMirror) ahora también bumpea la versión
    (`mousedown`/`focusin` llaman a `render()` completo en vez de solo
    `renderShapes()`) — sin esto, el Inspector global habría seguido
    mostrando la selección anterior hasta el próximo cambio real de
    datos.
- **Verificado**: `circuit.spec.ts` 62/62 (reescritos los ~30 puntos de
  prueba que apuntaban a la franja propia, mismo comportamiento probado;
  3 pruebas nuevas de rotulado automático), `cargo test --workspace`
  163/163 (sin cambios en Rust — ninguna de las dos piezas lo necesita),
  `svelte-check` 0 errores, suite Playwright completa 531/531.

## Décima-segunda porción: resolución real de capacitor/inductor/fuente AC en un lazo

Implementada (2026-12-06) — última pieza pendiente de ADR-0014 sobre
`solve_series`: antes de esta porción, cualquier capacitor, inductor o
fuente AC en el lazo era un diagnóstico explícito "no soportado todavía"
(sexta a octava porción); ahora, un lazo cuya única fuente es una fuente
AC se resuelve de verdad mediante análisis fasorial.

- **Modelo**: la fuente AC gana un segundo campo propio, "Frecuencia"
  (Hz) — nunca inferido de la amplitud ni compartido con ella, mismo
  principio de `scientific-computing` que cualquier otra magnitud física
  con su propia unidad explícita. Se evalúa como una definición
  independiente del documento (`${nombre}_f := ${freqExpr}`,
  `documentSheet.ts::circuitFrequencyId`), igual que la amplitud. Solo
  visible en el Inspector para `kind === "acSource"`.
- **Álgebra (Rust, `circuit.rs`)**: `solve_series_ac`, función nueva y
  separada de `solve_series` (nunca una rama especial dentro de ella) —
  la corriente y la impedancia son cantidades complejas, no un `f64` con
  signo, así que necesitan su propio tipo (`PhasorQuantity`:
  magnitud + fase en grados + dimensión) y su propia aritmética
  (`Complex`, struct chica a mano con `add`/`mul`/`div`/`from_polar`/
  `magnitude`/`phase` — sin crate externa, mismo criterio que
  `UnionFind`). Impedancia por tipo: `Z_R = R`, `Z_L = jωL`,
  `Z_C = -j/(ωC)` (`ω = 2πf`), suma en serie (el orden de las piezas no
  importa: KVL en un lazo serie es una suma, no depende del camino,
  igual que `r_total` en `solve_series`). Corriente `I = V/Z_total`, con
  la fuente AC como referencia de fase (0°) — nunca un valor que el
  usuario fije: un solo fasor de referencia no tiene fase "propia" que
  importe, solo las fases relativas a él.
  - **Refactor previo** (comportamiento idéntico, sin cambios de
    tests): la validación de topología de `solve_series` (unión de
    terminales, chequeo de grado, caminata de conectividad) se extrajo a
    `validate_single_loop_topology()`, reutilizada por ambas funciones —
    la forma de la malla no depende de si sus componentes son
    resistivos o reactivos.
  - **Alcance deliberado**: solo cuando la ÚNICA fuente del lazo es la
    fuente AC. Una fuente DC junto con capacitor/inductor (sin ninguna
    fuente AC) sigue siendo "no soportado" — esa mezcla es análisis de
    estado estable DC (el capacitor bloquea DC, el inductor es un cable
    ideal), un cálculo distinto del fasorial, fuera de alcance de esta
    porción. Una fuente AC junto con una fuente DC (dos fuentes) cae en
    el diagnóstico `MultipleSources` ya existente, sin ningún caso
    nuevo.
  - **Guardas explícitas** (`scientific-computing`: nunca `NaN`/
    `Infinity` en silencio): frecuencia cero o negativa
    (`NonPositiveFrequency` — `1/(ωC)` con `ω=0` divide por cero, y una
    fuente "alterna" a frecuencia nula no es alterna), capacitancia cero
    o negativa (`NonPositiveCapacitance` — mismo motivo que la
    frecuencia, además de no tener sentido físico negativa),
    inductancia negativa (`NegativeInductance` — a diferencia del
    capacitor, `L = 0` no rompe ningún cálculo, el inductor se comporta
    como un cable ideal, así que solo se rechaza el signo, no el cero).
    Impedancia total con magnitud compleja cero (`Short`, generalización
    de `r_total == 0.0`) y corriente/caída no finita (`Overflow`) se
    reutilizan sin cambios de significado.
- **Tauri (`lib.rs`)**: `solve_circuits` despacha a `solve_series_ac` en
  vez de `solve_series` cuando CUALQUIER componente del lazo es
  `acSource` — nunca al revés, y `solve_series` queda intacto (sus 15
  tests no se tocaron). Los DTOs de salida (`ComponentSolutionDto`/
  `CircuitResultDto`) ganan `currentPhaseDeg`/`voltageDropPhaseDeg`
  (`Option<f64>`): `None` para un lazo DC, `Some` para uno con fuente AC
  — la magnitud sigue pasando por el mismo `format()` ya existente (solo
  mira la magnitud para elegir una unidad legible, nunca la fase).
- **UI**: la notación de fase ("∠", estándar de ingeniería eléctrica) se
  agrega en `formatQuantity()` cuando el resultado trae `phaseDeg`,
  nunca como una segunda línea ni una unidad de ángulo distinta.
  **Hallazgo real de esta porción** (no visto hasta escribir las
  pruebas, no del diseño): la etiqueta inline "I = …" bajo el
  esquemático solo se dibujaba para `shape.kind === "source"` — la
  fuente AC, al no haber sido nunca resoluble antes, había quedado
  afuera de ese chequeo; corregido para incluir `"acSource"` también
  (`renderValueLabel` en `CircuitExtension.ts`). Dos pruebas
  preexistentes que asumían un solo `.circuit-result` para un lazo con
  fuente AC (consecuencia exacta de ese bug) se actualizaron a dos,
  igual que el lazo DC equivalente.
- **Verificado**: `circuit.rs` 29/29 (14 pruebas nuevas: resistor/
  inductor/capacitor puros con fórmulas de fase conocidas — 0°/-90°/90°
  independientes del `Complex` interno —, triángulo 3-4-5 con ángulo por
  `atan2`, cada guarda de signo/cero, fuente AC + DC → `MultipleSources`,
  cortocircuito/abierto/tierra reutilizando la topología compartida),
  `cargo test --workspace` 175/175, `svelte-check` 0 errores,
  `circuit.spec.ts` 66/66 (6 pruebas nuevas: visibilidad del campo
  Frecuencia, `freqValueId` como valor propio nunca mezclado con la
  amplitud, fase mostrada en pantalla, axe con la fuente AC seleccionada,
  más las 2 correcciones de conteo), suite Playwright completa 535/535.

## Décima-tercera porción: guía visual al enganchar un cable a un terminal

- **Alcance**: la única pieza de "Pendiente" compartida textualmente con
  M12 (ADR-0011 §Pendiente), resuelta aquí SOLO para circuitos (M13) —
  diagramas (M12) mantiene su propio pendiente, sin tocar
  `DiagramExtension.ts` en esta porción.
- **Qué enganchaba en silencio**: `snapComponentPosition` (tercera
  porción) ya enganchaba exacto la terminal de un componente arrastrado a
  la de otro dentro de `SNAP_RADIUS` (12 unidades) — pero sin ningún
  indicio visual ANTES de soltar el mouse de CON QUÉ se iba a alinear,
  mismo defecto que el Pendiente de M12 describe ("el enganche es real
  pero silencioso"). El modo "Cable" (clic-clic sobre terminales) no
  tenía este problema de raíz — sus manijas ya son blancos de clic
  visibles por sí mismos — pero tampoco distinguía la terminal bajo el
  cursor antes del clic.
- **Guía durante el arrastre de un componente**: `snapComponentPosition`
  gana un campo `snappedAt?: {x, y}` en su valor de retorno (aditivo,
  nunca cambia qué `{x, y}` devuelve — la misma única fuente de verdad
  de la tercera porción) con el punto absoluto exacto al que enganchó.
  `draggedShape` lo propaga sin una segunda llamada a
  `snapComponentPosition` (evita recalcular el mismo enganche dos
  veces); `onMouseMove` lo guarda en `snapGuide` (estado efímero, mismo
  criterio que `dragging`/`wireMode`) y `renderShapes()` dibuja un
  anillo (`.circuit-snap-guide`, `aria-hidden`, `pointer-events: none`)
  EXACTO ahí mientras dura. Se limpia al soltar el mouse o al dejar de
  estar dentro del radio — nunca cambia qué pasa al confirmar el
  arrastre, solo lo hace visible antes.
- **Resaltado al pasar el mouse sobre una terminal (modo "Cable")**: una
  sola regla CSS `:hover` nueva (`.circuit-terminal:hover`, sin estado
  en TypeScript) — la terminal bajo el cursor se nota distinta de las
  demás ANTES del clic, útil tanto para elegir el origen como el
  destino del cable. Opacidad reducida en vez de relleno opaco, para no
  confundirse con `.circuit-terminal-pending` (el origen YA elegido,
  relleno sólido).
- **Verificado**: `svelte-check` 0 errores, `circuit.spec.ts` 68/68 (2
  pruebas nuevas: la guía aparece/desaparece exacto en el punto de
  enganche durante el arrastre — lejos de cualquier terminal ajena sin
  guía, dentro del radio con `cx`/`cy` exactos, y desaparece al soltar
  el mouse —, y el resaltado de hover distingue la terminal bajo el
  cursor de las demás, verificado con `getComputedStyle` real tras un
  `hover()` de Playwright), suite Playwright completa 537/537.
  Verificado también en el navegador real contra la app nativa: el
  hover cambia `opacity` de 1 a 0.5 exactamente en la terminal bajo el
  cursor (`matches(':hover')` true), nunca en las demás.

## Décima-cuarta porción: resolución de estado estable DC con capacitor/inductor

- **Alcance**: la última pieza de "Pendiente" de M13 alcanzable sin la
  infraestructura de M15 — análisis nodal general queda explícitamente
  diferido (ver "Pendiente" abajo). `solve_series_dc_steady_state()`
  nueva, completamente separada de `solve_series` (que queda intacta: su
  diagnóstico "no soportado" para capacitor/inductor sigue siendo el
  comportamiento de quien la llame directo) y de `solve_series_ac`
  (fuente AC presente sigue yendo ahí, sin cambios).
- **Modelo físico (estado estable, t→∞)**: el inductor se comporta como
  un cable ideal — 0 Ω, corriente plena, caída 0 V exacto (nunca `I·L`,
  dimensionalmente inválido fuera del dominio de la frecuencia; `L = 0`
  sigue siendo válido, mismo criterio que `solve_series_ac`). El
  capacitor bloquea DC por completo (circuito abierto): si hay uno en el
  lazo, la corriente es 0 exacto en TODO el lazo — cada resistor/inductor
  cae 0 V, y por KVL (sin ninguna otra caída) toda la tensión de la
  fuente cae en el capacitor, sin que su capacitancia entre en la cuenta.
  Un capacitor en el lazo nunca es cortocircuito, aunque la resistencia
  total del resto sea nula (a diferencia de la rama sin capacitor, que
  reutiliza el mismo criterio `r_total == 0.0` de `solve_series`).
- **Alcance deliberado, acotado a 0 o 1 capacitor**
  (`CircuitError::MultipleCapacitors` con 2+): con dos o más capacitores
  en serie, la tensión se repartiría según cada capacitancia (misma
  física que la impedancia de `solve_series_ac`, carga igual en serie) —
  más cálculo del que pide el único caso de referencia del producto
  (PRODUCT_VISION.md, Ejemplo A: circuito RC con un solo capacitor);
  diferido hasta que exista un caso de uso real.
- **Tauri (`lib.rs`)**: `solve_circuits` gana `is_reactive_dc` (sin fuente
  AC, pero con capacitor o inductor) — como `solve_series` y
  `solve_series_dc_steady_state` comparten tipo de retorno
  (`CircuitSolution`), el resto del `match` de construcción del DTO se
  reusa sin cambios para los dos, eligiendo la función vía un puntero
  (`fn(...)  -> Result<...>`) en vez de duplicar ese bloque. Dos pruebas
  preexistentes ("capacitor/inductor mapea su kind real, nunca como
  resistencia") que asumían el diagnóstico "no soportado" se actualizaron
  a la resolución real — un capacitor solo (sin resistor) da corriente 0
  sin error; un inductor solo (sin resistor) da cortocircuito (0 Ω total,
  NUNCA `IncompatibleUnit`, lo que confirma que seguía llegando como
  inductor de verdad).
- **UI**: sin cambios — `renderValueLabel`/`formatQuantity` ya eran
  genéricos (muestran lo que el solver devuelva para cualquier `kind`,
  sin ninguna rama propia de "no soportado"), así que la resolución real
  se ve de inmediato sin tocar ningún archivo de frontend.
- **Verificado**: `circuit.rs` 40/40 (11 pruebas nuevas: inductor como
  cable ideal con y sin resistor — cortocircuito sin resistor—,
  inductancia negativa, capacitor bloqueando con y sin resistor — nunca
  cortocircuito—, capacitancia cero/negativa, 2 capacitores diagnosticado,
  fuente AC rechazada, desbordamiento, tierra sin cambiar la solución),
  `cargo test --workspace` 203/203 (incluye 17/17 de `app` — 2 pruebas
  actualizadas y 2 nuevas que ejercitan la resolución real a través de
  `solve_circuits`), suite Playwright completa 537/537 (sin cambios de
  frontend: las pruebas de capacitor/inductor existentes mockean
  `solve_circuits` en el límite de IPC, nunca ejercitan el core real).

## Décima-quinta porción: análisis nodal general (2026-12-19)

- **Decisión**: el usuario pidió terminar M13 ("Haz M13") y la única
  pieza pendiente era el análisis nodal, diferido hasta que M15 tuviera
  infraestructura de sistemas de ecuaciones. Se adelanta con un solver
  lineal **mínimo y privado** (`circuit/nodal.rs::solve_dense`), sin
  exponerlo como API general: M15 puede reemplazarlo sin tocar el
  contrato de `solve_nodal`. Los tres solvers serie quedan intactos.
- **Método**: análisis nodal modificado (MNA). Incógnitas: tensión de
  cada nodo menos uno de referencia (terminal `b` de la primera fuente;
  solo se muestran diferencias de tensión, así que la elección no
  cambia ningún resultado) más una corriente por "rama": fuentes de
  tensión y pasivos de impedancia nula (0 Ω, inductor en DC o con
  `L = 0`). Los demás pasivos aportan su admitancia (`1/R`, `jωC`,
  `1/(jωL)`); el capacitor en DC no aporta nada (abierto). El sistema
  es complejo en los dos dominios (DC con parte imaginaria nula).
- **Solver y estado final** (skill scientific-computing): eliminación
  gaussiana con pivoteo parcial y equilibrado de filas. Es un método
  directo, sin iteraciones ni criterio de convergencia, y determinista.
  Su resultado se verifica siempre: pivote menor que `1e-13` (tras
  equilibrar) o residuo relativo `‖Ax−b‖∞ / (‖A‖∞‖x‖∞ + ‖b‖∞)` mayor que
  `1e-9` → `CircuitError::Indeterminate`, nunca un número. Casos
  cubiertos: fuentes en paralelo (en conflicto o iguales: el reparto de
  corriente no está determinado), fuente puenteada por 0 Ω, nodo
  aislado por capacitores en DC.
- **Convenciones de signo**: el terminal `a` de una fuente es el polo +
  (placa larga). La corriente de una fuente es la que entrega por `a`;
  en DC puede ser negativa (absorbe energía, p. ej. la fuente menor de
  dos que se oponen). Un pasivo en DC muestra magnitudes (en un pasivo
  la corriente va siempre del potencial mayor al menor; mismo formato
  que los solvers serie). Un pasivo en AC muestra el fasor de `a` a `b`
  relativo a la referencia de fase.
- **Alcance deliberado**: todas las fuentes AC con fase 0° (no existe
  todavía un campo de fase) y la misma frecuencia
  (`MixedFrequencies`, tolerancia relativa `1e-12`); fuentes DC y AC
  juntas necesitan superposición (`MixedSourceTypes`). Las
  precondiciones de topología son las mismas que en los solvers serie:
  terminal suelta o piezas desconectadas → `Open`; un componente
  puenteado por un cable → `Short`.
- **Despachador (`lib.rs::solve_circuits`)**: el solver serie que
  corresponda corre primero, igual que antes. Solo si responde
  `Parallel`, `MultipleSources` o `MultipleCapacitors` se reintenta con
  `solve_nodal`. Con dos capacitores en el mismo lazo DC, el nodal da
  `Indeterminate` (el nodo entre ellos flota) y se conserva el
  diagnóstico original, que es más específico. El resultado nodal no
  trae corriente de lazo (`current: null`): cada componente lleva la suya.
- **UI**: con un resultado nodal, cada fuente muestra la corriente que
  entrega y cada pasivo "V = … · I = …"; la región en vivo anuncia
  "R1: I = …, V = …" por componente. Un resultado serie se ve igual que
  antes.
- **Verificado**: `circuit/nodal.rs` 21/21, con casos de resultado
  analítico conocido: paralelo, divisor con carga, dos fuentes por
  superposición con una que absorbe, fuentes en serie aditivas y
  opuestas, puente de Wheatstone equilibrado, RC paralelo en cuadratura,
  tanque LC en resonancia, inductor/capacitor en DC en paralelo y 0 Ω
  como cable ideal. También hay verificaciones cruzadas: KCL en cada
  nodo y KVL de una escalera de 6 peldaños con valores no redondos, el
  nodal contra `solve_series` en un lazo simple, y un rango de diez
  órdenes de magnitud (1 mΩ ‖ 10 MΩ). Además: `lib.rs` 21/21 (4 pruebas
  nuevas del despachador), `cargo test --workspace` 228/228 y una prueba
  E2E nueva (falla sin el cambio de frontend, pasa con él).
  Inspección visual en Chromium (Linux): ver "Pendiente".

## Pendiente (fuera de esta ADR hasta ahora)

- Validación nativa (WebView2, Windows) de la décima-quinta porción.
- Etiquetas de resultado de un componente **horizontal**: la línea de
  resultado (`circuit-result`) se dibuja a `mid.y + 2`, encima del
  cable y del símbolo. Ya pasaba con "V = 5 V" de los solvers serie
  (`docs/screenshots/circuit-native-solved.png` solo muestra
  componentes verticales); con "V = … · I = …" del nodal se nota más.
- Superposición: fuentes DC y AC juntas, fuentes AC de frecuencias
  distintas, y un campo de fase propio para la fuente AC.
- Simulación transitoria desde el esquemático. El gráfico de respuesta
  de voltaje del Ejemplo A (PRODUCT_VISION.md) se arma hoy con un
  cálculo `τ = R·C` y una gráfica de M11 que referencian las variables
  del esquemático, no con el solver de circuitos.
- Reemplazar `nodal.rs::solve_dense` por la infraestructura general de
  M15 cuando exista.
- Serialización estable a través de versiones de esquema (cuando el
  modelo deje de ser solo geometría + una expresión de valor).
