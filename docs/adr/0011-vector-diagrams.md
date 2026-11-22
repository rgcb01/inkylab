# ADR-0011: Diagramas vectoriales — SVG propio y modelo de objetos semántico

## Estado

Aceptada la arquitectura (2026-11-22). Sin implementar todavía: este ADR fija
las dos decisiones de fondo antes de escribir la primera línea de M12, para
no tener que re-discutirlas en cada porción (mismo motivo que ADR-0010 para
M11). La primera porción real (ver "Primera porción propuesta") queda para
el siguiente paso de trabajo.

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
- Snapping (grilla, otros objetos, ángulos notables) es cálculo geométrico
  real (distancias, proyecciones, intersecciones) — mismo criterio: en
  cuanto exista, va a Rust, no a una función de utilidad en TypeScript.
- Un diagrama nuevo tipo de nodo es aditivo (como `plot` lo fue para el
  esquema 7): un archivo sin ninguno simplemente no tiene diagramas, sin
  subir `FILE_SCHEMA_VERSION` por el solo hecho de añadir el tipo de nodo.

## Primera porción propuesta (siguiente paso de trabajo, no hecha todavía)

Forma más simple posible, deliberadamente sin nada de lo anterior todavía
(mismo criterio "el caso más simple primero" de M11): insertar un
rectángulo y una línea, seleccionables, con arrastre en vivo (vista previa
en TypeScript/SVG) y entrada numérica exacta de posición/tamaño (no solo
arrastre), integrado con el undo/redo del documento (transacciones de
ProseMirror, como cualquier otro atributo de nodo). Sin snapping, sin
conectores, sin restricciones, sin cotas con unidad — cada uno, cuando
llegue, es la porción que de verdad necesita tocar `engineering-core` por
primera vez.

## Pendiente (fuera de este ADR, alcance completo de M12)

- Snapping real (grilla, otros objetos, ángulos notables).
- Conectores entre objetos (conectado-a) que se actualizan al mover uno.
- Restricciones explícitas (paralelo-a, perpendicular-a, restringido-por).
- Cotas y ángulos con valor real (`Quantity`, con unidad) en vez de
  geometría pura.
- Integración con el inspector de propiedades.
- Serialización estable a través de versiones de esquema (cuando el
  modelo de objetos deje de ser solo geometría).
