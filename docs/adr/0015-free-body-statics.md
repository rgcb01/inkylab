# ADR-0015: Cuerpo libre y estática de una barra rígida (M14)

## Estado

Aceptada la arquitectura y la primera porción (2026-12-21): bloque
"Cuerpo libre" con una barra rígida, fuerzas a cualquier ángulo, pares
y apoyos (articulación, rodillo, empotramiento). Rust calcula las
reacciones con ΣFx = 0, ΣFy = 0, ΣM = 0. Segunda porción (2026-12-21):
cargas distribuidas y diagramas de cortante y momento (ver "Segunda
porción" abajo).

## Contexto

M14 ("Mecánica de ingeniería", ROADMAP.md) no tenía ninguna porción.
Su alcance es amplio: diagramas de cuerpo libre, sistemas de fuerzas,
reacciones, vigas y cálculos de estática validados. Se le preguntó al
usuario por dónde empezar y eligió **cuerpo libre primero**: un bloque
2D donde se dibujan cargas y apoyos y el núcleo resuelve las reacciones
desconocidas.

## Decisión

### Modelo

- Un nodo atómico nuevo, `freeBody`, independiente de diagramas (M12) y
  circuitos (M13). Sus atributos son `length` (expresión con unidad,
  por defecto `"4 m"`) e `items` (JSON con `{id, kind, name, valueExpr,
  positionExpr, angle}`).
- `kind` puede ser `force`, `couple`, `pin`, `roller` o `fixed`.
- Toda cantidad física es una expresión del documento: el largo, cada
  posición y cada magnitud. `collectDocumentSheet` las inyecta en la
  hoja como bloques de cálculo. Las magnitudes se inyectan como
  `F1 := 10 kN`, así que son variables reales del documento. Ningún
  número se calcula en TypeScript (ADR-0001).
- La posición es un valor con unidad sobre el eje de la barra, no una
  coordenada de dibujo. Por eso no hay arrastre en esta porción: el
  dibujo es una consecuencia de los valores, nunca su fuente.

### Convenciones de signo

- x hacia la derecha, y hacia arriba.
- Ángulos en grados, antihorarios desde +x. Una fuerza de 270° apunta
  hacia abajo.
- Momentos antihorarios positivos.
- Una magnitud negativa invierte el sentido (el dibujo también).
- La reacción de un rodillo actúa a lo largo de su ángulo (90° =
  vertical). Se reporta con signo como `normal`, además de sus
  componentes x e y.
- Una articulación aporta Rx y Ry; un empotramiento, Rx, Ry y M.

### Núcleo (`engineering_core::statics`)

- `solve_rigid_bar(&RigidBar)` arma un sistema 3×3 con una columna por
  incógnita y lo resuelve con `linalg::solve_dense`. Es eliminación
  gaussiana con pivoteo parcial, equilibrado de filas, tolerancia de
  pivote y un control de residuo relativo de 1e-9. El módulo es
  `pub(crate)` y lo podrá reemplazar M15.
- Menos de 3 incógnitas da `Mechanism`; más de 3, `Hyperstatic`. Un
  sistema singular (tres rodillos paralelos, todos los apoyos en el
  mismo punto) da `ImproperSupports`. Nunca se devuelve un número en
  esos casos.
- También son diagnósticos: un valor inválido, una unidad incompatible
  (fuerza en N, par en N·m, posición y largo en m), un largo no
  positivo, un punto fuera de la barra, un ángulo no finito y un
  desbordamiento.
- Se devuelve el residuo de ΣF y ΣM con las reacciones ya calculadas.
  Se muestra en el bloque como prueba de equilibrio.
- `units::format_moment` presenta N·m con el prefijo de ingeniería en
  el newton ("kN·m"). `units::format` lo mostraría como J, que tiene la
  misma dimensión pero es otra magnitud.
- El lexer de expresiones ahora acepta `·` como multiplicación, para
  poder escribir `1 kN·m`.

### Comando Tauri

`solve_free_bodies(blocks, bodies, locale)` evalúa la hoja, convierte
cada cuerpo a `RigidBar` y devuelve, por cuerpo, el valor presentado de
cada carga, las reacciones de cada apoyo, el residuo y un diagnóstico
localizado. Los valores de las cargas llegan aunque la estática dé
diagnóstico, para que el dibujo los siga rotulando.

### Interfaz

- Insertar → Contenido científico → "Cuerpo libre".
- Pestaña contextual "Herramientas de cuerpo libre" (keytip B), con
  Cargas (Fuerza, Par), Apoyos (Articulación, Rodillo, Empotramiento) y
  Edición (Eliminar elemento). Mismo puente que circuito
  (`freeBodyContext.svelte.ts`).
- Inspector: sin selección, el Largo de la barra; con una carga o un
  apoyo seleccionado, Nombre, Magnitud o Momento, Posición y Ángulo
  (solo fuerza y rodillo).
- Nombres automáticos: F1, F2… para fuerzas; M1… para pares; A, B, C…
  para apoyos.
- Dibujo: cargas en el color del texto, reacciones en el acento con
  trazo discontinuo, fuera del símbolo del apoyo y sobre su línea de
  acción. Debajo, una línea de texto por apoyo ("A: Ax = … · Ay = …") y
  el residuo. Distinguir dato de resultado nunca depende solo del color.
- Accesibilidad: cada elemento es un botón enfocable con Tab y
  `aria-pressed`. Las reacciones o el diagnóstico se anuncian en una
  región `role="status"`. Al redibujar, el foco vuelve al mismo
  elemento (encontrado por la prueba de teclado: sin esto, Tab saltaba
  al principio del documento).

## Pruebas

- `statics.rs`: 14 pruebas con resultados analíticos conocidos
  (simplemente apoyada 7.5/2.5 kN, voladizo M = 15 kN·m, empotramiento
  derecho, fuerza inclinada, par independiente de su posición, rodillo
  a 45°, voladizo con saliente, superposición con residuo, magnitud
  negativa, mecanismo, hiperestático, apoyos impropios, entradas
  inválidas, sin cargas, mensajes).
- `linalg.rs`: 4 pruebas. `units.rs` y `expression.rs`: una cada una.
- `solve_free_bodies` en src-tauri: 5 pruebas.
- `freebody.spec.ts`: 5 pruebas E2E (resolución y dibujo, Inspector,
  pestaña contextual con diagnóstico, teclado, axe).
- Inspección visual de capturas en Chromium.

## Segunda porción: cargas distribuidas y diagramas V/M

### Modelo

- Nuevo `kind: "distributed"`. `positionExpr` es el inicio del tramo y
  `endPositionExpr` el fin. `valueExpr` es la intensidad inicial (N/m) y
  lleva el nombre (`q1 := 2 kN/m`). `endValueExpr` es la final; vacía
  significa uniforme y no se manda. El ángulo es su dirección (270° por
  defecto). Una intensidad negativa invierte el sentido.
- Al agregarla desde la cinta cubre toda la barra (de `0 m` al largo
  actual) con `1 kN/m`.
- Documentos de la primera porción siguen abriendo igual: los campos
  nuevos son opcionales.

### Núcleo

- `LoadKind::Distributed`. La resultante y su momento respecto del
  origen se calculan exactos para una intensidad lineal:
  `∫w dx = (w1 + w2)(b − a)/2` y
  `∫x·w dx = (b − a)[w1(2a + b) + w2(a + 2b)]/6`.
- Diagnóstico nuevo `EmptySpan` si el fin no está después del inicio.
  Unidad esperada: N/m.
- `BeamDiagram`: se mira el tramo a la izquierda del corte. `V` es la
  suma de fuerzas transversales hacia arriba; `M` es positivo con la
  concavidad hacia arriba. Así `dV/dx = q` y `dM/dx = V`. Las
  componentes axiales no entran.
- Cálculo exacto por tramos entre puntos notables (extremos, cargas,
  apoyos, bordes de distribuidas): `V` es de grado ≤ 2 y `M` de grado
  ≤ 3. Las fuerzas puntuales hacen saltar `V`; los pares y el momento
  de un empotramiento hacen saltar `M`. En cada salto hay dos puntos
  con el mismo `x`.
- Los extremos son exactos: se agregan los puntos donde `V = 0` (extremo
  de `M`) y donde `q = 0` (extremo de `V`) dentro de cada tramo. Hay 16
  muestras intermedias por tramo cargado, solo para dibujar.
- Valores que son cero salvo el error de coma flotante (relativo 1e-9
  al mayor del diagrama) se muestran como cero.
- `units::format_line_load` presenta N/m con prefijo ("kN/m").

### Comando e interfaz

- `solve_free_bodies` acepta `endValueId`/`endPositionId` y devuelve
  `diagram` (puntos en SI para dibujar, y extremos ya presentados con su
  posición en m) y `endValue` de cada distribuida.
- Botón "Distribuida" en Cargas. El Inspector muestra Intensidad
  inicial, Intensidad final (vacía = igual a la inicial), Inicio, Fin y
  Ángulo.
- La distribuida se dibuja como flechas de largo proporcional a la
  intensidad, unidas por la línea de sus colas. Su rótulo va sobre el
  comienzo del tramo ("q1 = 1 → 3 kN/m"), porque el centro suele tener
  una fuerza puntual.
- Debajo de los resultados, los diagramas V y M alineados en x con la
  barra, positivo hacia arriba, con área tenue y el valor de cada
  extremo junto a la curva. En texto: "Vmáx = … (x = …)" y "Mmáx/Mmín"
  solo si existen (sin momento negativo no se dice "Mmín = 0"). También
  se anuncian en la región en vivo. El alto del lienzo crece con su
  contenido.

### Pruebas

- `statics.rs`: 9 pruebas nuevas contra resultados analíticos. Viga
  simplemente apoyada con carga uniforme (Mmáx = wL²/8 al centro);
  triangular (Mmáx = wL²/(9√3) en L/√3); trapezoidal parcial contra su
  resultante; voladizo (M = −PL en el empotramiento); salto de M por un
  par; los diagramas cierran en cero en el extremo derecho; una
  distribuida axial no flexiona; diagnósticos; raíces cuadráticas.
- `units.rs`: una prueba de `format_line_load`.
- `solve_free_bodies`: 2 pruebas nuevas (uniforme con diagramas, fin
  faltante).
- `freebody.spec.ts`: 2 pruebas E2E nuevas.
- Inspección visual con el resultado real del núcleo para una viga de
  4 m con F = 10 kN al centro y q de 1 a 3 kN/m. R_A = 8.333 kN,
  R_B = 9.667 kN y Mmáx = 14 kN·m en x = 2 m, verificados a mano.

## Pendiente

- Validación nativa en Windows (WebView2) con el núcleo real.
- Prueba de guardar y reabrir un documento con un cuerpo libre.
- Puntos fuera del eje de la barra (cuerpos 2D generales).
- Diagrama de fuerza axial N(x).
- Valor de V o M en un x elegido por el usuario.
- Reacciones como variables del documento, para usarlas en cálculos.
- Que un cálculo ordinario muestre un momento en N·m y no en J.
- Estructuras hiperestáticas (requieren rigidez, no solo equilibrio).
