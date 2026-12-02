# Resolución de circuito serie (ley de Ohm) — M13, segunda porción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans
> to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** Cuando el esquemático de M13 (ADR-0014) forma una sola malla serie
cerrada (exactamente una fuente, uno o más resistores, cada terminal
conectado por exactamente un cable), calcular la corriente real del lazo y
la caída de tensión de cada resistencia con el motor de unidades ya
existente — y, si no lo es (abierto, corto, más de una fuente, rama
paralela, valor con unidad incompatible), mostrar un diagnóstico claro en
vez de un número silenciosamente incorrecto.

**Architecture:** Nuevo módulo puro `engineering_core::circuit` (análisis de
topología + ley de Ohm, sin E/S) + un nuevo comando Tauri por lotes
`solve_circuits` (mismo patrón que `evaluate_plots`: re-evalúa
`evaluate_sheet` una vez y lo comparte entre todos los circuitos del
documento) + un nuevo plugin de ProseMirror `circuitSolvePlugin` en
`CircuitExtension.ts` (mismo patrón que `plotPlugin`) que junta topología y
valores, invoca el comando con debounce y guarda el resultado en un nuevo
store `circuitSolutions.svelte.ts` (mismo patrón que `plotResults.svelte.ts`).
Sin cambio de esquema de archivo (la topología ya vive en `components`,
nada nuevo que persistir).

**Tech Stack:** Rust (`engineering-core`, `app/src-tauri`), TypeScript/Svelte
5, Tiptap/ProseMirror, Playwright.

**Spec:** `docs/adr/0014-electrical-circuits.md` (en particular §Pendiente:
"ley de Ohm para el caso serie trivial") y
`docs/superpowers/plans/2026-12-01-electrical-circuits.md` (porción
anterior, mismo modelo de datos).

## Global Constraints

- Ninguna lógica de resolución eléctrica (Ohm, topología serie/paralela) se
  escribe en TypeScript — vive entera en `engineering_core::circuit`
  (CLAUDE.md, `scientific-computing`).
- El valor de un componente sigue evaluándose por `evaluate_sheet`; el
  nuevo comando NO reimplementa el parser de unidades, solo usa
  `Quantity`/`Dim` ya existentes (`units.rs`) para la aritmética de Ohm
  (`V / R`, `I * R`) y para exigir la dimensión correcta (Ω para una
  resistencia, V para una fuente).
- Ningún caso límite (circuito abierto, corto, más de una fuente, sin
  fuente, rama paralela, unidad incompatible, valor del propio componente
  con error) produce `NaN`/`Infinity` ni un número silenciosamente
  incorrecto: cada uno es un diagnóstico explícito y localizado (ES/EN,
  mismo patrón que `SheetError::message`).
- Un circuito con cero cables (recién insertado) NO se manda a resolver:
  no hay "intento" de lazo todavía, así que no debe aparecer ningún
  diagnóstico en el estado inicial (nada de "botones falsos"/avisos
  prematuros, CLAUDE.md). Esta decisión vive en el lado cliente
  (`circuitSolvePlugin`), nunca en `solve_series` (que es total: siempre
  intenta resolver lo que recibe).
- Mismo criterio de "nunca una referencia obsoleta" ya usado por
  `WireShape`/`ConnectorShape`: la topología que ve el solver se recalcula
  completa en cada evaluación, nunca se cachea parcialmente.
- Serie únicamente en esta porción (ADR-0014 §Pendiente): una rama con más
  de dos componentes tocando el mismo nodo eléctrico es un diagnóstico
  ("no soportado"), no un intento de resolverla. Análisis nodal general
  queda fuera (depende de la infraestructura de sistemas de ecuaciones de
  M15).
- Sin cambio de esquema de archivo ni de `FILE_SCHEMA_VERSION`.

## Review Focus

- Dos componentes conectados en el ORDEN correcto pero con un cable que une
  dos terminales DEL MISMO componente (cortocircuitando ese componente
  consigo mismo) — debe diagnosticarse como corto, no calcular con un nodo
  de grado anómalo sin avisar.
- Un documento con DOS bloques `circuit` distintos, cada uno con su propia
  malla serie válida — deben resolverse de forma independiente (nunca
  mezclar la topología de un circuito con la de otro al construir el lote).
- Añadir una SEGUNDA resistencia en serie (botón "Agregar resistencia" ya
  existente) a un lazo ya cerrado y recablear — la corriente y las dos
  caídas deben reflejar `R_total = R1 + R2`, no solo la primera resistencia
  encontrada.
- Cambiar el valor de un componente a una unidad incompatible (p. ej. una
  resistencia con `"5 V"`) en un lazo que ya estaba cerrado y resolviendo
  — debe pasar a diagnóstico de inmediato, no quedarse mostrando el último
  resultado válido ("obsoleto" en silencio).
- Borrar el cable que cierra el lazo de un circuito ya resuelto — el
  diagnóstico de "abierto" debe aparecer (o, si el circuito vuelve a tener
  cero cables, debe desaparecer todo rastro del resultado anterior, nunca
  quedarse mostrando una corriente ya inválida).

---

## Task 1: Núcleo — `engineering_core::circuit::solve_series`

**Files:**
- Create: `crates/engineering-core/src/circuit.rs`
- Modify: `crates/engineering-core/src/lib.rs:14-19` (añadir `pub mod circuit;`)
- Test: pruebas `#[cfg(test)]` dentro del propio `circuit.rs` (mismo
  patrón que `units.rs`/`plot.rs`)

**Interfaces:**
- Consumes: `engineering_core::units::{Quantity, Dim, unit}` (ya existen:
  `unit("Ω")`, `unit("V")`, `unit("A")` devuelven su `Dim`; `Quantity{value, dim}`
  con `dim.per`/`dim.times` para dividir/multiplicar magnitudes — ver
  `units.rs:29-58,113-127`).
- Produces (lo que consume el comando Tauri de la Tarea 2):
  ```rust
  pub enum ComponentKind { Resistor, Source }
  pub enum TerminalSide { A, B }
  pub struct Terminal2 { pub component_id: String, pub terminal: TerminalSide }
  pub struct SeriesComponent { pub id: String, pub kind: ComponentKind, pub value: Result<Quantity, String> }
  pub struct SeriesWire { pub from: Terminal2, pub to: Terminal2 }
  pub struct ComponentSolution { pub id: String, pub current: Quantity, pub voltage_drop: Option<Quantity> }
  pub struct CircuitSolution { pub current: Quantity, pub components: Vec<ComponentSolution> }
  pub enum CircuitError {
      Open, Short, MultipleSources, NoSource, Parallel,
      InvalidComponent(String /* id */, String /* mensaje ya localizado, viene de SeriesComponent::value */),
      IncompatibleUnit(String /* id */, String /* dimensión real, Dim::to_string() */),
  }
  impl CircuitError { pub fn message(&self, lang: crate::expression::Lang) -> String }
  pub fn solve_series(components: &[SeriesComponent], wires: &[SeriesWire]) -> Result<CircuitSolution, CircuitError>
  ```
  `SeriesComponent::value` ya viene como `Err(mensaje)` cuando la propia
  definición del componente falló (el llamador ya tradujo el
  `SheetError` con `.message(lang)` antes de construir esto) — `circuit.rs`
  nunca importa `sheet::SheetError` ni `Lang` para ese caso, solo para los
  mensajes de sus propias variantes de `CircuitError`.

- [ ] **Step 1: Escribir las pruebas en rojo**

```rust
#[cfg(test)]
mod tests {
    use super::*;
    use crate::units::unit;

    fn q(value: f64, symbol: &str) -> Quantity {
        Quantity { value, dim: unit(symbol).unwrap().dim }
    }
    fn comp(id: &str, kind: ComponentKind, value: Quantity) -> SeriesComponent {
        SeriesComponent { id: id.into(), kind, value: Ok(value) }
    }
    fn wire(from_id: &str, from_t: TerminalSide, to_id: &str, to_t: TerminalSide) -> SeriesWire {
        SeriesWire {
            from: Terminal2 { component_id: from_id.into(), terminal: from_t },
            to: Terminal2 { component_id: to_id.into(), terminal: to_t },
        }
    }

    #[test]
    fn series_loop_computes_current_by_ohms_law() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let sol = solve_series(&components, &wires).expect("circuito serie válido");
        assert!((sol.current.value - 0.005).abs() < 1e-9); // I = 5V / 1kΩ
        let r1 = sol.components.iter().find(|c| c.id == "r1").unwrap();
        assert!((r1.voltage_drop.unwrap().value - 5.0).abs() < 1e-9);
    }

    #[test]
    fn two_resistors_in_series_sum_resistance() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("r2", ComponentKind::Resistor, q(2000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(9.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "r2", TerminalSide::A),
            wire("r2", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let sol = solve_series(&components, &wires).unwrap();
        assert!((sol.current.value - 0.003).abs() < 1e-9); // 9V / 3kΩ
        let r1 = sol.components.iter().find(|c| c.id == "r1").unwrap();
        let r2 = sol.components.iter().find(|c| c.id == "r2").unwrap();
        assert!((r1.voltage_drop.unwrap().value - 3.0).abs() < 1e-9);
        assert!((r2.voltage_drop.unwrap().value - 6.0).abs() < 1e-9);
    }

    #[test]
    fn dangling_terminal_is_open_circuit() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![wire("r1", TerminalSide::B, "v1", TerminalSide::A)]; // falta cerrar el lazo
        assert!(matches!(solve_series(&components, &wires), Err(CircuitError::Open)));
    }

    #[test]
    fn wire_shorting_a_component_to_itself_is_short_circuit() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::A, "r1", TerminalSide::B), // r1 puenteada a sí misma
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert!(matches!(solve_series(&components, &wires), Err(CircuitError::Short)));
    }

    #[test]
    fn zero_resistance_total_is_short_circuit() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(0.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert!(matches!(solve_series(&components, &wires), Err(CircuitError::Short)));
    }

    #[test]
    fn two_sources_is_multiple_sources_error() {
        let components = vec![
            comp("v1", ComponentKind::Source, q(5.0, "V")),
            comp("v2", ComponentKind::Source, q(3.0, "V")),
        ];
        let wires = vec![
            wire("v1", TerminalSide::B, "v2", TerminalSide::A),
            wire("v2", TerminalSide::B, "v1", TerminalSide::A),
        ];
        assert!(matches!(solve_series(&components, &wires), Err(CircuitError::MultipleSources)));
    }

    #[test]
    fn no_source_is_no_source_error() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("r2", ComponentKind::Resistor, q(500.0, "Ω")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "r2", TerminalSide::A),
            wire("r2", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert!(matches!(solve_series(&components, &wires), Err(CircuitError::NoSource)));
    }

    #[test]
    fn branching_node_with_three_terminals_is_parallel_error() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("r2", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        // r1.a, r2.a y v1.a los tres en el mismo nodo: rama paralela real.
        let wires = vec![
            wire("r1", TerminalSide::A, "v1", TerminalSide::A),
            wire("r2", TerminalSide::A, "v1", TerminalSide::A),
            wire("r1", TerminalSide::B, "v1", TerminalSide::B),
            wire("r2", TerminalSide::B, "v1", TerminalSide::B),
        ];
        assert!(matches!(solve_series(&components, &wires), Err(CircuitError::Parallel)));
    }

    #[test]
    fn resistor_value_with_incompatible_unit_is_diagnosed() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(5.0, "V")), // unidad de tensión, no de resistencia
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert!(matches!(
            solve_series(&components, &wires),
            Err(CircuitError::IncompatibleUnit(id, _)) if id == "r1"
        ));
    }

    #[test]
    fn component_with_its_own_evaluation_error_is_invalid_component() {
        let components = vec![
            SeriesComponent { id: "r1".into(), kind: ComponentKind::Resistor, value: Err("nombre no definido".into()) },
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert!(matches!(
            solve_series(&components, &wires),
            Err(CircuitError::InvalidComponent(id, msg)) if id == "r1" && msg == "nombre no definido"
        ));
    }
}
```

- [ ] **Step 2: Ejecutar y confirmar que fallan**

Run: `cargo test -p engineering-core circuit:: 2>&1 | tail -40`
Expected: no compila (`circuit` no existe todavía) — error de módulo no
encontrado, no un fallo de aserción.

- [ ] **Step 3: Implementar `circuit.rs`**

Algoritmo de `solve_series`:
1. Contar fuentes (`kind == Source`): 0 → `Err(NoSource)`; más de 1 →
   `Err(MultipleSources)`.
2. Por cada componente: si `value` es `Err(msg)` → `Err(InvalidComponent(id, msg))`.
   Si es `Ok(q)`, comparar `q.dim` contra `unit("Ω").dim` (resistencia) o
   `unit("V").dim` (fuente); si no coincide → `Err(IncompatibleUnit(id, q.dim.to_string()))`.
3. Construir un mapa de "nodo eléctrico" por terminal: cada componente
   aporta dos claves `(component_id, terminal)`; cada cable une las dos
   claves de sus extremos. Usar un union-find simple (`HashMap<(String,TerminalSide), (String,TerminalSide)>`
   como padre, con compresión de camino) — sin crate nueva, son pocos
   nodos.
4. Si las dos claves de ALGÚN componente terminan en la misma raíz →
   `Err(Short)` (puenteado a sí mismo).
5. Agrupar por raíz: el grado de un nodo es cuántas claves de terminal
   caen en él. Si algún nodo tiene grado ≠ 2 → `Err(Open)` (grado 0/1) o
   `Err(Parallel)` (grado > 2).
6. Recorrer el grafo (nodos = raíces, aristas = componentes) desde
   cualquier nodo; si no se visitan TODOS los componentes exactamente una
   vez volviendo al origen → `Err(Open)` (mallas desconectadas entre sí).
7. `r_total = Σ value.value` de los resistores (ya en Ω SI). Si
   `r_total == 0.0` → `Err(Short)`.
8. `current = Quantity { value: fuente.value.value / r_total, dim: fuente.dim.per(Ω.dim) }`.
9. Por cada resistor: `voltage_drop = Quantity { value: current.value * r.value, dim: ... }`.
   Por la fuente: `voltage_drop: None`.

Un comentario breve en el código explicando POR QUÉ el grado-2-en-todo-nodo
más conectividad total basta para reconocer "una sola malla serie" (no es
obvio a primera vista).

- [ ] **Step 4: Ejecutar y confirmar que pasan**

Run: `cargo test -p engineering-core circuit:: 2>&1 | tail -40`
Expected: 10/10 pruebas de este módulo en verde.

- [ ] **Step 5: Commit**

```bash
git add crates/engineering-core/src/circuit.rs crates/engineering-core/src/lib.rs
git commit -m "feat(M13): núcleo de resolución de circuito serie (ley de Ohm)"
```

---

## Task 2: Comando Tauri `solve_circuits`

**Files:**
- Modify: `app/src-tauri/src/lib.rs` (DTOs + comando, junto a
  `evaluate_plots`; registrar en `tauri::generate_handler!` ~línea 695-702)

**Interfaces:**
- Consumes: `engineering_core::circuit::{solve_series, SeriesComponent, SeriesWire, ComponentKind, Terminal2, TerminalSide, CircuitError}`
  (Tarea 1); `engineering_core::sheet::{SheetBlock, evaluate_sheet}` y
  `engineering_core::units::format` (ya existen, mismo uso que
  `evaluate_sheet`/`evaluate_plots` en este archivo).
- Produces (lo que consume `circuitSolvePlugin` en la Tarea 3):
  ```rust
  #[derive(serde::Deserialize)] #[serde(rename_all = "camelCase")]
  struct CircuitComponentDto { id: String, kind: String /* "resistor" | "source" */, value_id: String }
  #[derive(serde::Deserialize)] #[serde(rename_all = "camelCase")]
  struct TerminalRefDto { component_id: String, terminal: String /* "a" | "b" */ }
  #[derive(serde::Deserialize)] #[serde(rename_all = "camelCase")]
  struct CircuitWireDto { from: TerminalRefDto, to: TerminalRefDto }
  #[derive(serde::Deserialize)] #[serde(rename_all = "camelCase")]
  struct CircuitRequestDto { id: String, components: Vec<CircuitComponentDto>, wires: Vec<CircuitWireDto> }

  #[derive(serde::Serialize)] #[serde(rename_all = "camelCase")]
  struct ComponentSolutionDto { id: String, current: f64, current_display: f64, current_unit: String, voltage_drop: Option<f64>, voltage_drop_display: Option<f64>, voltage_drop_unit: Option<String> }
  #[derive(serde::Serialize)] #[serde(rename_all = "camelCase")]
  struct CircuitResultDto { id: String, current: Option<f64>, current_display: Option<f64>, current_unit: Option<String>, components: Vec<ComponentSolutionDto>, error: Option<String> }

  #[tauri::command]
  fn solve_circuits(blocks: Vec<SheetBlockDto>, circuits: Vec<CircuitRequestDto>, locale: Option<String>) -> Vec<CircuitResultDto>
  ```
  `value_id` es exactamente la cadena que produce
  `documentSheet.ts::circuitComponentId` del lado cliente (Tarea 3) — el
  comando SOLO hace `by_id.get(&value_id)` sobre los resultados de
  `evaluate_sheet(&blocks)`, nunca reconstruye esa cadena él mismo (una
  sola fuente de verdad para el formato del id, del lado que ya la
  calculaba desde la porción anterior).

- [ ] **Step 1: Escribir la prueba en rojo**

`#[tauri::command]` deja la función invocable directamente como
cualquier función de Rust, sin pasar por IPC — mismo hallazgo ya
documentado junto a `parse_math_latex_tests` en este archivo (una
revisión final anterior encontró, como hallazgo real, que la ADR decía
"probado de punta a punta" sin que existiera esta prueba directa). Añadir
un módulo `#[cfg(test)] mod solve_circuits_tests` que llama
`solve_circuits(...)` directamente con DTOs construidos a mano (sin JSON,
estilo `parse_math_latex_tests`):

```rust
#[cfg(test)]
mod solve_circuits_tests {
    use super::*;

    fn block(id: &str, source: &str) -> SheetBlockDto {
        SheetBlockDto { id: id.into(), source: source.into(), latex: false, scope: 0, page: 0, visibility: "public".into(), chapter_title: None, refs: Default::default() }
    }
    fn term(component_id: &str, terminal: &str) -> TerminalRefDto {
        TerminalRefDto { component_id: component_id.into(), terminal: terminal.into() }
    }

    #[test]
    fn a_closed_series_loop_reports_current_and_drop() {
        let blocks = vec![block("circuit:c1:r1", "R1 := 1 kΩ"), block("circuit:c1:v1", "V1 := 5 V")];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                CircuitComponentDto { id: "r1".into(), kind: "resistor".into(), value_id: "circuit:c1:r1".into() },
                CircuitComponentDto { id: "v1".into(), kind: "source".into(), value_id: "circuit:c1:v1".into() },
            ],
            wires: vec![
                CircuitWireDto { from: term("r1", "b"), to: term("v1", "a") },
                CircuitWireDto { from: term("v1", "b"), to: term("r1", "a") },
            ],
        }];
        let got = solve_circuits(blocks, circuits, None);
        assert_eq!(got.len(), 1);
        assert_eq!(got[0].error, None);
        assert!((got[0].current.unwrap() - 0.005).abs() < 1e-9);
        let r1 = got[0].components.iter().find(|c| c.id == "r1").unwrap();
        assert!((r1.voltage_drop.unwrap() - 5.0).abs() < 1e-9);
    }

    #[test]
    fn an_open_loop_reports_a_localized_diagnostic_not_a_number() {
        let blocks = vec![block("circuit:c1:r1", "R1 := 1 kΩ"), block("circuit:c1:v1", "V1 := 5 V")];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                CircuitComponentDto { id: "r1".into(), kind: "resistor".into(), value_id: "circuit:c1:r1".into() },
                CircuitComponentDto { id: "v1".into(), kind: "source".into(), value_id: "circuit:c1:v1".into() },
            ],
            wires: vec![CircuitWireDto { from: term("r1", "b"), to: term("v1", "a") }],
        }];
        let got = solve_circuits(blocks, circuits, None);
        assert_eq!(got[0].current, None);
        assert!(got[0].components.is_empty());
        assert!(got[0].error.is_some());
    }
}
```

Run: `cargo test -p app solve_circuits_tests 2>&1 | tail -40`
Expected: no compila todavía (los tipos/la función no existen) — error de
compilación, no de aserción.

- [ ] **Step 2: Implementar el comando y registrarlo**

Dentro de `solve_circuits`: convierte `blocks` a `SheetBlock` (copiar
exactamente la misma conversión que ya hace `evaluate_sheet`/`evaluate_plots`
en este archivo, sin extraer una función compartida nueva — son 15 líneas
ya duplicadas dos veces en este archivo, una tercera copia sigue el
patrón existente). Llama `evaluate_sheet(&sheet_blocks)` una vez,
indexa por `id` en un `HashMap<&str, &BlockResult>`. Por cada
`CircuitRequestDto`: construye `Vec<SeriesComponent>` buscando
`by_id.get(c.value_id.as_str())` — si falta, `value: Err("no definido")`
(mensaje fijo, caso borde que no debería pasar en uso normal: el
cliente siempre manda primero el bloque y luego lo referencia). Si
`BlockResult.value` es `Err(e)`, `value: Err(e.message(lang))`. Convierte
`wires` (mapear `"a"/"b"` a `TerminalSide::A/B` con un `match`, cualquier
otro valor es `TerminalSide::A` por defecto — el cliente nunca manda otra
cosa). Llama `solve_series`; en `Ok(sol)` arma el DTO usando
`units::format` para `current_display`/`current_unit` (y lo mismo por cada
`voltage_drop`); en `Err(e)` arma `CircuitResultDto` con `error: Some(e.message(lang))`
y `components: vec![]`. Añadir `solve_circuits` a la lista de
`tauri::generate_handler!`.

- [ ] **Step 3: Confirmar que pasa**

Run: `cargo test -p app solve_circuits_tests 2>&1 | tail -40`
Expected: 2/2 en verde.

- [ ] **Step 4: Commit**

```bash
git add app/src-tauri/src/lib.rs
git commit -m "feat(M13): comando Tauri solve_circuits"
```

---

## Task 3: Plumbing de frontend — topología, store y render

**Files:**
- Modify: `app/src/lib/shell/documentSheet.ts` (nuevo tipo
  `CircuitRequest` + rama `circuit` ampliada; `collectDocumentSheet` gana
  un tercer campo `circuits` en su retorno)
- Create: `app/src/lib/shell/circuitSolutions.svelte.ts` (store, mismo
  patrón que `plotResults.svelte.ts`)
- Modify: `app/src/lib/shell/CircuitExtension.ts` (`circuitSolvePlugin`,
  registro en `addProseMirrorPlugins`, render de corriente/caída/diagnóstico)
- Modify: `app/src/lib/shell/DocumentEditor.svelte` (CSS
  `.circuit-diagnostic`, `.circuit-drop`, `.circuit-current`)
- Test: `app/tests/e2e/circuit.spec.ts` (nuevos casos)

**Interfaces:**
- Consumes: `CircuitComponentDto`/`CircuitResultDto` de la Tarea 2 (mismos
  nombres de campo, `camelCase`, tal como los deserializa Tauri);
  `calculationResults.get(editor, circuitComponentId(...))` (ya existe,
  porción anterior) para saber si cada componente tiene un valor válido
  ANTES de mandar la petición (evita mandar a resolver un componente cuyo
  propio valor todavía está vacío/sin evaluar).
- Produces:
  ```ts
  export type CircuitRequest = {
    id: string;
    components: { id: string; kind: "resistor" | "source"; valueId: string }[];
    wires: { from: { componentId: string; terminal: Terminal }; to: { componentId: string; terminal: Terminal } }[];
  };
  // collectDocumentSheet ahora devuelve { calc, plots, circuits: CircuitRequest[] }

  // circuitSolutions.svelte.ts
  export type FormattedQuantity = { value: number; displayValue: number; unit: string };
  export type CircuitComponentSolution = { id: string; current: FormattedQuantity; voltageDrop?: FormattedQuantity };
  export type CircuitSolution = { id: string; current?: FormattedQuantity; components: CircuitComponentSolution[]; error: string | null };
  export const circuitSolutions: {
    get version(): number;
    get(editor: object, id: string): CircuitSolution | undefined;
    set(editor: object, results: CircuitSolution[]): void;
    subscribe(editor: object, fn: () => void): () => void;
  };
  ```

- [ ] **Step 1: Escribir la prueba en rojo (E2E)**

Extender `installCircuitSheetMock` (o añadir `installCircuitSolveMock`
junto a ella) en `circuit.spec.ts` para interceptar también
`cmd === "solve_circuits"`: calcula la ley de Ohm en JS plano dentro del
mock (serie simple: suma de resistencias en Ω desde `results`, divide la
tensión de la fuente) SOLO para confirmar que la petición que arma el
cliente (componentes+cables+`valueId`) es la correcta — igual criterio que
el resto del archivo ("prueba el cableado del lado cliente, nunca el
álgebra real", ya cubierta en Rust por la Tarea 1). Nuevas pruebas:

```ts
test("un lazo serie cerrado muestra la corriente y la caída de tensión", async ({ page }) => {
  // instala el mock, inserta circuito, conecta los DOS cables que cierran el lazo
  // (R1.b–V1.a y V1.b–R1.a), espera el render y afirma:
  //   - el texto "I = 5 mA" (o el valor que corresponda) aparece una vez
  //   - el texto de caída junto a R1 coincide con 5 V
});

test("un lazo abierto (un solo cable) muestra el diagnóstico, no un número", async ({ page }) => {
  // conecta SOLO un cable (R1.b–V1.a), nunca cierra el lazo; afirma que
  // aparece `.circuit-diagnostic` con el mensaje de circuito abierto y que
  // no hay ningún `.circuit-current`/`.circuit-drop` visible
});

test("un circuito recién insertado sin cables no muestra ningún diagnóstico", async ({ page }) => {
  // insertCircuit sin tocar nada más; afirma ausencia de `.circuit-diagnostic`
});

test("agregar una segunda resistencia y recablear refleja R_total en la corriente", async ({ page }) => {
  // clic en "Agregar resistencia", conecta las CUATRO terminales en serie
  // (R1.b–R2.a, R2.b–V1.a, V1.b–R1.a), afirma la corriente con R1+R2
});
```

Run: `npx playwright test circuit.spec.ts -g "lazo serie|diagnóstico|recién insertado|segunda resistencia"`
Expected: FAIL — ni `circuitSolutions`, ni el render de
corriente/caída/diagnóstico existen todavía.

- [ ] **Step 2: `documentSheet.ts` — `CircuitRequest`**

Añadir el tipo `CircuitRequest` (arriba). Dentro de la rama
`node.type.name === "circuit"` ya existente, además de empujar a `calc`
por cada componente nombrado, construir un `CircuitRequest` con TODOS los
componentes (con o sin nombre — un componente sin nombre simplemente no
puede resolverse, pero sigue contando para la topología/diagnóstico de
"componente inválido" si corresponde) y todos los `wire` del array
`components` original. `collectDocumentSheet` devuelve
`{ calc, plots, circuits }`.

- [ ] **Step 3: `circuitSolutions.svelte.ts`**

Copiar literalmente la forma de `plotResults.svelte.ts` (store +
`WeakMap` + `listeners` + `version`), cambiando el tipo del valor
guardado a `CircuitSolution`.

- [ ] **Step 4: `CircuitExtension.ts` — `circuitSolvePlugin`**

Mismo patrón que `plotPlugin` (debounce 150 ms, `lastSent`/`seq` para
descartar respuestas tardías). En cada corrida: `collectDocumentSheet`
da `{ calc, circuits }`; filtra `circuits.filter(c => c.wires.length > 0)`
— los que quedan fuera se limpian del store (`circuitSolutions.set` con
el resto, igual que `plotResults` ya hace con "legacy"/"sources"). Si la
lista filtrada es no vacía y estamos en Tauri, invoca
`invoke("solve_circuits", { blocks: calc, circuits: filtered, locale: i18n.locale })`;
si no, cada circuito filtrado recibe
`{ id, error: m.math.evaluationDesktopOnly, components: [] }` (mismo
criterio que `evaluateSheet`/`evaluatePlots` fuera de Tauri). Suscribir
también `circuitSolutions.subscribe(editor, renderShapes)` en el
NodeView (junto al `calculationResults.subscribe` ya existente),
desuscribir en `destroy()`.

En `renderShapes()`:
- Si `circuitSolutions.get(editor, node.attrs.id)?.error`: dibujar un
  único `<text class="circuit-diagnostic">` (posición fija, esquina
  superior del `viewBox`) con ese mensaje (ya localizado por Rust, se
  muestra tal cual — mismo criterio que el error de un cálculo).
- Si tiene `current` (sin error): una línea adicional bajo la etiqueta de
  valor de la FUENTE, `I = <formatResult-like>` (reusar o adaptar
  `formatResult`/`renderValueLabel` para un `FormattedQuantity` en vez de
  un `CalcResult`).
- Por cada resistor con una entrada en `components` que tenga
  `voltageDrop`: una línea adicional bajo su etiqueta de valor existente,
  `V = <formatted>`.
- Sin resultado para este circuito (filtrado por tener 0 cables): no
  dibujar nada nuevo — exactamente el comportamiento de hoy.

- [ ] **Step 5: CSS**

En `DocumentEditor.svelte`, junto a `.circuit-value`/`.circuit-value-error`
ya existentes: `.circuit-current`/`.circuit-drop` (mismo estilo que
`.circuit-value`, quizás un tono secundario para distinguir "valor
definido" de "resultado calculado") y `.circuit-diagnostic` (mismo
tratamiento visual que `.circuit-value-error`).

- [ ] **Step 6: Ejecutar y confirmar que pasan**

Run: `npx playwright test circuit.spec.ts 2>&1 | tail -60`
Expected: todas las pruebas de `circuit.spec.ts` (viejas + nuevas) en
verde.

Run: `npm run build 2>&1 | tail -40` (o el comando de `lint`/`svelte-check`
que ya usa el proyecto)
Expected: sin errores de tipos nuevos.

- [ ] **Step 7: Commit**

```bash
git add app/src/lib/shell/documentSheet.ts app/src/lib/shell/circuitSolutions.svelte.ts app/src/lib/shell/CircuitExtension.ts app/src/lib/shell/DocumentEditor.svelte app/tests/e2e/circuit.spec.ts
git commit -m "feat(M13): resolución de circuito serie en el esquemático (ley de Ohm)"
```

---

## Task 4: Verificación nativa y cierre de la porción

**Files:**
- Modify: `app/scripts/native-circuit-check.mjs` (nuevo bloque: cerrar el
  lazo con el SEGUNDO cable, confirmar "I = ..." y la caída de R1 contra
  el núcleo REAL — no el mock de Playwright)
- Modify: `docs/adr/0014-electrical-circuits.md` (nueva sección de esta
  porción + `## Verificado`/`## Pendiente` actualizados)
- Modify: `docs/PROJECT_STATUS.md`, `docs/ROADMAP.md`, `CHANGELOG.md`

- [ ] **Step 1: Extender el script nativo**

Tras el bloque ya existente que conecta R1.b–V1.a, añadir el SEGUNDO
cable (V1.b–R1.a) que cierra el lazo; esperar el render; leer el texto de
`.circuit-current`/`.circuit-drop` (o el texto completo del bloque) y
guardarlo en `out.seriesSolved`. Capturar
`docs/screenshots/circuit-native-solved.png`.

- [ ] **Step 2: Ejecutar contra el binario de release**

Run (desde `app/`): `npm run build` luego `npx tauri build --no-bundle`,
luego `node scripts/native-circuit-check.mjs "<ruta de screenshots>"`
Expected: `out.seriesSolved` coincide con `5 V / 1 kΩ = 5 mA` calculado a
mano (y la caída de R1 muestra `5 V`, toda la tensión de la fuente en una
sola resistencia).

- [ ] **Step 3: Commit**

```bash
git add app/scripts/native-circuit-check.mjs docs/screenshots/circuit-native-solved.png
git commit -m "test(M13): verificación nativa de la resolución de circuito serie"
```

(La actualización de ADR-0014/PROJECT_STATUS.md/ROADMAP.md/CHANGELOG.md y
el push final se hacen después de la revisión final y su eventual pase de
correcciones, mismo orden que la porción anterior — no son parte de este
Step 3.)
