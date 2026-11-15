# ADR-0005: Evaluador de expresiones aritméticas (M08, primera porción)

## Estado

Aceptado (M08, primera porción).

## Contexto

M08 ("motor de expresiones científicas") requiere, al final, variables,
evaluación, unidades y análisis dimensional. `CLAUDE.md`/ADR-0001 exigen que
toda la lógica científica/de negocio viva en el core de Rust
(`crates/engineering-core`), nunca duplicada en TypeScript. Esta porción
acota el alcance a lo mínimo verificable: evaluar una expresión aritmética
real (`+ - * /`, paréntesis, menos unario sobre números decimales), sin
variables ni unidades todavía.

Dos caminos para el evaluador en Rust:

1. Un crate externo de evaluación de expresiones por string (p. ej.
   `evalexpr`, `meval`).
2. Un parser recursivo-descendente propio, acotado al subconjunto de esta
   porción.

## Decisión

Parser recursivo-descendente propio
(`crates/engineering-core/src/expression.rs`), sin dependencias externas.

## Por qué

- El resto de M08 (variables, unidades, análisis dimensional) necesita un
  AST propio que el evaluador pueda extender — resolver identificadores
  contra una tabla de símbolos, propagar unidades por cada operación,
  diferenciar errores de "incompatibilidad de unidades" de errores
  sintácticos. Un evaluador de string genérico (`evalexpr`/`meval`) resuelve
  solo el caso de hoy (números puros) y no da ese punto de extensión sin
  reemplazarlo por completo más adelante.
- El subconjunto de esta porción (aritmética con paréntesis y unario) es
  deliberadamente pequeño: un parser recursivo-descendente para esto es
  ~200 líneas, totalmente cubiertas por pruebas, sin superficie de
  dependencia externa que auditar (alineado con "sin funcionalidad
  decorativa" y con mantener el core auditable).
- Mensajes de error en español, pensados para mostrarse directo al usuario
  como diagnóstico (`EvalError` con `Display`), en vez de heredar los
  mensajes de error (en inglés, orientados a desarrolladores) de un crate
  externo.

## Consecuencias

- `evaluate(input: &str) -> Result<f64, EvalError>` es la única API pública
  de este módulo por ahora. Variables, unidades y análisis dimensional
  (resto de M08) se construyen extendiendo este mismo AST/parser, no
  reemplazándolo.
- Expuesto a la UI vía el comando real de Tauri `evaluate_expression`
  (`app/src-tauri/src/lib.rs`) — nunca reimplementado en TypeScript. Fuera
  de la app de escritorio (navegador plano/Playwright) no hay comando IPC
  real al que llamar; `evaluateExpression.ts` devuelve un error visible en
  vez de simular la evaluación en JS (mismo patrón que `persistence.ts`
  para comandos exclusivos de Tauri).
- Sin exponente (`^`), sin funciones (`sin`, `sqrt`, ...), sin variables,
  sin unidades — alcance explícitamente fuera de esta porción, ver
  `docs/PROJECT_STATUS.md`.
- Cada bloque de cálculo (`CalculationExtension.ts`) es independiente: no
  referencia a otros bloques ni variables externas. El grafo de
  dependencias entre bloques (recómputo cuando cambia algo de lo que
  depende) es M09, documentos reactivos — no esta porción.
