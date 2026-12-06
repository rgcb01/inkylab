//! Resolución de circuito eléctrico — caso serie trivial (M13, segunda
//! porción, ADR-0014 §Pendiente: "ley de Ohm para el caso serie trivial").
//!
//! Entrada pura: componentes (con su magnitud ya resuelta por
//! `sheet::evaluate_sheet`, o el mensaje de error si su propia definición
//! falló) y cables que conectan terminales por referencia — exactamente el
//! mismo modelo de `CircuitExtension.ts` (`ResistorShape`/`SourceShape`/
//! `WireShape`), nunca coordenadas. Sin resolución nodal general: una
//! topología que no sea una única malla serie con exactamente una fuente
//! es un diagnóstico, no un intento de cálculo (queda para cuando exista
//! la infraestructura de sistemas de ecuaciones de M15).

use crate::units::Quantity;
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ComponentKind {
    Resistor,
    Source,
    /// Sexta porción, ADR-0014 §Pendiente: el tipo ya existe para que el
    /// esquemático lo dibuje y cablee, pero `solve_series` lo rechaza
    /// explícitamente (`CircuitError::Capacitor`) — un lazo con capacitor
    /// no es la malla puramente resistiva que esta función resuelve, y
    /// tratarlo como una resistencia de valor en faradios daría un número
    /// con unidad incorrecta sin ningún aviso (scientific-computing).
    Capacitor,
    /// Séptima porción — mismo motivo que `Capacitor`:
    /// `CircuitError::Inductor` explícito, nunca un Ohm calculado con un
    /// valor en henrios.
    Inductor,
    /// Octava porción — mismo motivo: `solve_series` asume una magnitud
    /// DC escalar; una fuente AC necesita amplitud/frecuencia/fase, fuera
    /// de alcance de esta función.
    AcSource,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum TerminalSide {
    A,
    B,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Terminal2 {
    pub component_id: String,
    pub terminal: TerminalSide,
}

/// Un componente con su magnitud ya resuelta — `Err` cuando la propia
/// definición del componente (`evaluate_sheet`) falló; el mensaje ya viene
/// localizado por el llamador, `circuit.rs` no conoce `sheet::SheetError`.
#[derive(Debug, Clone)]
pub struct SeriesComponent {
    pub id: String,
    pub kind: ComponentKind,
    pub value: Result<Quantity, String>,
    /// Nombre para mostrar en un diagnóstico (`R1`, `V1`...) — nunca el
    /// `id` interno (un UUID), que no significa nada para quien lee el
    /// mensaje. Revisión final: un diagnóstico que muestra el UUID es
    /// tan inútil como uno que no dice nada.
    pub label: String,
}

#[derive(Debug, Clone)]
pub struct SeriesWire {
    pub from: Terminal2,
    pub to: Terminal2,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ComponentSolution {
    pub current: Quantity,
    pub voltage_drop: Option<Quantity>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct CircuitSolution {
    pub current: Quantity,
    pub components: Vec<(String, ComponentSolution)>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum CircuitError {
    /// Algún terminal no cierra el lazo (grado 0/1), o el circuito son dos
    /// o más mallas desconectadas entre sí.
    Open,
    /// Resistencia total nula, o un cable puentea un componente consigo
    /// mismo.
    Short,
    MultipleSources,
    NoSource,
    /// Un nodo eléctrico toca más de dos terminales: rama paralela, fuera
    /// de alcance de esta porción.
    Parallel,
    /// La propia definición del componente (`label`) falló; `1` es el
    /// mensaje ya localizado (sin el nombre todavía — `message()` lo
    /// antepone una sola vez).
    InvalidComponent(String, String),
    /// El valor del componente (`label`) no tiene la dimensión esperada
    /// para su tipo; `1` es la unidad que sí se esperaba ("Ω" o "V") —
    /// mostrar la dimensión real en unidades base (`kg·m²/(s³·A²)`) no le
    /// dice nada a quien no conoce el sistema SI (revisión final).
    IncompatibleUnit(String, &'static str),
    /// Una resistencia con magnitud negativa (`label`) — sin sentido
    /// físico para un componente pasivo; nunca se calcula en silencio.
    NegativeResistance(String),
    /// El resultado (corriente o caída) desbordó a infinito — valores de
    /// entrada válidos mas tan extremos que la división/multiplicación ya
    /// no es representable en `f64`.
    Overflow,
    /// El componente no tiene ninguna definición de valor en el
    /// documento (caso borde: el cliente manda su topología antes de que
    /// exista el bloque de valor correspondiente). Mensaje bare, sin
    /// nombre — quien construye el `SeriesComponent::value` a partir de
    /// esto antepone el nombre una sola vez, igual que `InvalidComponent`.
    UndefinedComponent,
    /// Un capacitor participa en el lazo (sexta porción, ADR-0014
    /// §Pendiente) — diagnóstico explícito, nunca un número de Ohm
    /// silenciosamente incorrecto; se revisa ANTES que cualquier otro
    /// chequeo de topología, porque "no soportado" es más específico que
    /// "circuito abierto" aunque el lazo también esté incompleto.
    Capacitor,
    /// Un inductor participa en el lazo (séptima porción) — mismo motivo
    /// y mismo orden de chequeo que `Capacitor`.
    Inductor,
    /// Una fuente AC participa en el lazo (octava porción) — mismo
    /// motivo y mismo orden de chequeo que `Capacitor`/`Inductor`.
    AcSource,
}

impl CircuitError {
    pub fn message(&self, lang: crate::expression::Lang) -> String {
        use crate::expression::Lang;
        match (lang, self) {
            (Lang::Es, CircuitError::Open) => "Circuito abierto: algún terminal no está conectado".into(),
            (Lang::En, CircuitError::Open) => "Open circuit: some terminal is not connected".into(),
            (Lang::Es, CircuitError::Short) => "Cortocircuito".into(),
            (Lang::En, CircuitError::Short) => "Short circuit".into(),
            (Lang::Es, CircuitError::MultipleSources) => {
                "No soportado todavía: más de una fuente".into()
            }
            (Lang::En, CircuitError::MultipleSources) => {
                "Not supported yet: more than one source".into()
            }
            (Lang::Es, CircuitError::NoSource) => "Sin fuente: no hay corriente que calcular".into(),
            (Lang::En, CircuitError::NoSource) => "No source: no current to compute".into(),
            (Lang::Es, CircuitError::Parallel) => {
                "No soportado todavía: rama en paralelo".into()
            }
            (Lang::En, CircuitError::Parallel) => "Not supported yet: parallel branch".into(),
            (Lang::Es, CircuitError::InvalidComponent(label, msg)) => format!("«{label}»: {msg}"),
            (Lang::En, CircuitError::InvalidComponent(label, msg)) => format!("'{label}': {msg}"),
            (Lang::Es, CircuitError::IncompatibleUnit(label, expected)) => {
                format!("«{label}» debe estar en {expected}")
            }
            (Lang::En, CircuitError::IncompatibleUnit(label, expected)) => {
                format!("'{label}' must be in {expected}")
            }
            (Lang::Es, CircuitError::NegativeResistance(label)) => {
                format!("«{label}» no puede ser negativa")
            }
            (Lang::En, CircuitError::NegativeResistance(label)) => {
                format!("'{label}' cannot be negative")
            }
            (Lang::Es, CircuitError::Overflow) => {
                "El resultado es demasiado grande para representarse".into()
            }
            (Lang::En, CircuitError::Overflow) => {
                "The result is too large to represent".into()
            }
            (Lang::Es, CircuitError::UndefinedComponent) => "no definido".into(),
            (Lang::En, CircuitError::UndefinedComponent) => "not defined".into(),
            (Lang::Es, CircuitError::Capacitor) => "No soportado todavía: capacitor".into(),
            (Lang::En, CircuitError::Capacitor) => "Not supported yet: capacitor".into(),
            (Lang::Es, CircuitError::Inductor) => "No soportado todavía: inductor".into(),
            (Lang::En, CircuitError::Inductor) => "Not supported yet: inductor".into(),
            (Lang::Es, CircuitError::AcSource) => "No soportado todavía: fuente AC".into(),
            (Lang::En, CircuitError::AcSource) => "Not supported yet: AC source".into(),
        }
    }
}

/// Une dos claves de terminal en el mismo nodo eléctrico (union-find con
/// compresión de camino) — pocos nodos por circuito, no hace falta una
/// crate externa.
struct UnionFind {
    parent: HashMap<Terminal2, Terminal2>,
}

impl UnionFind {
    fn new(keys: impl Iterator<Item = Terminal2>) -> Self {
        let parent = keys.map(|k| (k.clone(), k)).collect();
        Self { parent }
    }

    fn find(&mut self, key: &Terminal2) -> Terminal2 {
        let parent = self.parent.get(key).cloned().unwrap_or_else(|| key.clone());
        if &parent == key {
            return parent;
        }
        let root = self.find(&parent);
        self.parent.insert(key.clone(), root.clone());
        root
    }

    fn union(&mut self, a: &Terminal2, b: &Terminal2) {
        let ra = self.find(a);
        let rb = self.find(b);
        if ra != rb {
            self.parent.insert(ra, rb);
        }
    }
}

/// Resuelve un circuito que sea una única malla serie con exactamente una
/// fuente — ver el comentario de cada paso para el porqué. Cualquier otra
/// topología (abierta, en corto, con rama paralela, sin fuente o con más
/// de una) es un diagnóstico explícito, nunca un número silenciosamente
/// incorrecto (`scientific-computing`).
pub fn solve_series(
    components: &[SeriesComponent],
    wires: &[SeriesWire],
) -> Result<CircuitSolution, CircuitError> {
    // Revisado antes que cualquier otro chequeo (ver doc de
    // `CircuitError::Capacitor`): el resto de esta función asume una
    // malla puramente resistiva.
    if components.iter().any(|c| c.kind == ComponentKind::Capacitor) {
        return Err(CircuitError::Capacitor);
    }
    if components.iter().any(|c| c.kind == ComponentKind::Inductor) {
        return Err(CircuitError::Inductor);
    }
    if components.iter().any(|c| c.kind == ComponentKind::AcSource) {
        return Err(CircuitError::AcSource);
    }
    let sources = components
        .iter()
        .filter(|c| c.kind == ComponentKind::Source)
        .count();
    if sources == 0 {
        return Err(CircuitError::NoSource);
    }
    if sources > 1 {
        return Err(CircuitError::MultipleSources);
    }

    let ohm_dim = crate::units::unit("Ω").expect("Ω registrada").dim;
    let volt_dim = crate::units::unit("V").expect("V registrada").dim;
    for c in components {
        match &c.value {
            Err(msg) => return Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
            Ok(q) => {
                let expected = match c.kind {
                    ComponentKind::Resistor => ohm_dim,
                    ComponentKind::Source => volt_dim,
                    // Ya se descartó arriba: ningún `Capacitor`/`Inductor`
                    // llega vivo hasta aquí.
                    ComponentKind::Capacitor => unreachable!("capacitor ya descartado arriba"),
                    ComponentKind::Inductor => unreachable!("inductor ya descartado arriba"),
                    ComponentKind::AcSource => unreachable!("fuente AC ya descartada arriba"),
                };
                if q.dim != expected {
                    let expected_symbol = match c.kind {
                        ComponentKind::Resistor => "Ω",
                        ComponentKind::Source => "V",
                        ComponentKind::Capacitor => unreachable!("capacitor ya descartado arriba"),
                        ComponentKind::Inductor => unreachable!("inductor ya descartado arriba"),
                        ComponentKind::AcSource => unreachable!("fuente AC ya descartada arriba"),
                    };
                    return Err(CircuitError::IncompatibleUnit(c.label.clone(), expected_symbol));
                }
                // Una resistencia pasiva nunca es negativa — sin sentido
                // físico, y calcularla igual produciría una corriente con
                // el signo volteado sin ningún aviso (revisión final).
                if c.kind == ComponentKind::Resistor && q.value < 0.0 {
                    return Err(CircuitError::NegativeResistance(c.label.clone()));
                }
            }
        }
    }

    // Cada componente aporta dos claves de terminal; cada cable une las
    // claves de sus dos extremos. El resultado agrupa terminales en
    // "nodos eléctricos" — el mismo concepto que un nodo de circuito real
    // (un punto a un mismo potencial, sin importar cuántos cables lo
    // formen).
    let all_terminals = components.iter().flat_map(|c| {
        [
            Terminal2 { component_id: c.id.clone(), terminal: TerminalSide::A },
            Terminal2 { component_id: c.id.clone(), terminal: TerminalSide::B },
        ]
    });
    let mut uf = UnionFind::new(all_terminals);
    for w in wires {
        uf.union(&w.from, &w.to);
    }

    // Un cable (directo o a través de otros) que una las DOS terminales de
    // un mismo componente lo puentea: cortocircuito, sin importar el resto
    // de la topología.
    for c in components {
        let a = Terminal2 { component_id: c.id.clone(), terminal: TerminalSide::A };
        let b = Terminal2 { component_id: c.id.clone(), terminal: TerminalSide::B };
        if uf.find(&a) == uf.find(&b) {
            return Err(CircuitError::Short);
        }
    }

    // Grado de un nodo = cuántas terminales caen en él. Una única malla
    // serie que pasa por TODOS los componentes tiene, en cada nodo,
    // exactamente dos terminales (la de salida de un componente y la de
    // entrada del siguiente) — ni menos (terminal suelta: circuito
    // abierto) ni más (tres o más componentes al mismo nodo: rama
    // paralela, fuera de alcance).
    let mut degree: HashMap<Terminal2, usize> = HashMap::new();
    for c in components {
        for side in [TerminalSide::A, TerminalSide::B] {
            let key = Terminal2 { component_id: c.id.clone(), terminal: side };
            let root = uf.find(&key);
            *degree.entry(root).or_insert(0) += 1;
        }
    }
    if degree.values().any(|&d| d > 2) {
        return Err(CircuitError::Parallel);
    }
    if degree.values().any(|&d| d < 2) {
        return Err(CircuitError::Open);
    }

    // Grado 2 en todo nodo basta para que CADA malla conexa sea un ciclo
    // simple, pero no para que sea UNA sola: dos lazos serie separados
    // dentro del mismo bloque pasan igual el chequeo de grado. Camina el
    // grafo (nodos = raíces, aristas = componentes) desde cualquier
    // componente y confirma que touches a todos — si no, son mallas
    // desconectadas entre sí, tan "abierto" como un terminal suelto.
    let mut visited: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut stack = vec![components[0].id.clone()];
    let by_node: HashMap<Terminal2, Vec<String>> = {
        let mut map: HashMap<Terminal2, Vec<String>> = HashMap::new();
        for c in components {
            for side in [TerminalSide::A, TerminalSide::B] {
                let key = Terminal2 { component_id: c.id.clone(), terminal: side };
                let root = uf.find(&key);
                map.entry(root).or_default().push(c.id.clone());
            }
        }
        map
    };
    while let Some(id) = stack.pop() {
        if !visited.insert(id.clone()) {
            continue;
        }
        for side in [TerminalSide::A, TerminalSide::B] {
            let key = Terminal2 { component_id: id.clone(), terminal: side };
            let root = uf.find(&key);
            for neighbor in by_node.get(&root).into_iter().flatten() {
                if !visited.contains(neighbor) {
                    stack.push(neighbor.clone());
                }
            }
        }
    }
    if visited.len() != components.len() {
        return Err(CircuitError::Open);
    }

    let r_total: f64 = components
        .iter()
        .filter(|c| c.kind == ComponentKind::Resistor)
        .map(|c| c.value.as_ref().expect("ya validado Ok arriba").value)
        .sum();
    if r_total == 0.0 {
        return Err(CircuitError::Short);
    }
    let source = components
        .iter()
        .find(|c| c.kind == ComponentKind::Source)
        .expect("ya se validó que hay exactamente una fuente");
    let source_value = source.value.as_ref().expect("ya validado Ok arriba");

    let current = Quantity {
        value: source_value.value / r_total,
        dim: source_value
            .dim
            .per(ohm_dim)
            .expect("V/Ω siempre da una dimensión válida"),
    };
    // Entradas finitas (cada una ya lo es: expression.rs rechaza un
    // componente no finito por su cuenta) pueden combinarse en un
    // resultado que ya no lo es (valores extremos de verdad, no un bug de
    // cálculo) — un diagnóstico, nunca Infinity mostrado como si fuera un
    // número real (scientific-computing).
    if !current.value.is_finite() {
        return Err(CircuitError::Overflow);
    }

    let mut solved = Vec::with_capacity(components.len());
    for c in components {
        let voltage_drop = match c.kind {
            ComponentKind::Resistor => {
                let r = c.value.as_ref().expect("ya validado Ok arriba");
                let drop = Quantity {
                    value: current.value * r.value,
                    dim: current
                        .dim
                        .times(r.dim)
                        .expect("A·Ω siempre da una dimensión válida"),
                };
                if !drop.value.is_finite() {
                    return Err(CircuitError::Overflow);
                }
                Some(drop)
            }
            ComponentKind::Source => None,
            ComponentKind::Capacitor => unreachable!("capacitor ya descartado arriba"),
            ComponentKind::Inductor => unreachable!("inductor ya descartado arriba"),
            ComponentKind::AcSource => unreachable!("fuente AC ya descartada arriba"),
        };
        solved.push((c.id.clone(), ComponentSolution { current, voltage_drop }));
    }

    Ok(CircuitSolution { current, components: solved })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::units::unit;

    fn q(value: f64, symbol: &str) -> Quantity {
        Quantity { value, dim: unit(symbol).unwrap().dim }
    }
    fn comp(id: &str, kind: ComponentKind, value: Quantity) -> SeriesComponent {
        SeriesComponent { id: id.into(), kind, value: Ok(value), label: id.into() }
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
        let r1 = sol.components.iter().find(|(id, _)| id == "r1").unwrap();
        assert!((r1.1.voltage_drop.unwrap().value - 5.0).abs() < 1e-9);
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
        let r1 = sol.components.iter().find(|(id, _)| id == "r1").unwrap();
        let r2 = sol.components.iter().find(|(id, _)| id == "r2").unwrap();
        assert!((r1.1.voltage_drop.unwrap().value - 3.0).abs() < 1e-9);
        assert!((r2.1.voltage_drop.unwrap().value - 6.0).abs() < 1e-9);
    }

    #[test]
    fn dangling_terminal_is_open_circuit() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![wire("r1", TerminalSide::B, "v1", TerminalSide::A)];
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::Open));
    }

    #[test]
    fn wire_shorting_a_component_to_itself_is_short_circuit() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::A, "r1", TerminalSide::B),
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::Short));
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
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::Short));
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
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::MultipleSources));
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
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::NoSource));
    }

    #[test]
    fn branching_node_with_three_terminals_is_parallel_error() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("r2", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::A, "v1", TerminalSide::A),
            wire("r2", TerminalSide::A, "v1", TerminalSide::A),
            wire("r1", TerminalSide::B, "v1", TerminalSide::B),
            wire("r2", TerminalSide::B, "v1", TerminalSide::B),
        ];
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::Parallel));
    }

    #[test]
    fn resistor_value_with_incompatible_unit_is_diagnosed() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(5.0, "V")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        match solve_series(&components, &wires) {
            Err(CircuitError::IncompatibleUnit(id, _)) => assert_eq!(id, "r1"),
            other => panic!("se esperaba IncompatibleUnit, se obtuvo {other:?}"),
        }
    }

    #[test]
    fn component_with_its_own_evaluation_error_is_invalid_component() {
        let components = vec![
            SeriesComponent {
                id: "r1".into(),
                kind: ComponentKind::Resistor,
                value: Err("nombre no definido".into()),
                label: "r1".into(),
            },
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        match solve_series(&components, &wires) {
            Err(CircuitError::InvalidComponent(id, msg)) => {
                assert_eq!(id, "r1");
                assert_eq!(msg, "nombre no definido");
            }
            other => panic!("se esperaba InvalidComponent, se obtuvo {other:?}"),
        }
    }

    #[test]
    fn two_disconnected_series_loops_in_one_block_is_open_circuit() {
        // r1+v1 forman un lazo serie válido por sí solos; r2+r3 forman
        // OTRO lazo cerrado (grado 2 en todo nodo, igual que cualquier
        // malla serie) pero sin fuente y sin ningún cable que lo conecte
        // al primero — grado-2-en-todo-nodo no basta para "una sola
        // malla", hace falta además la caminata de conectividad.
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
            comp("r2", ComponentKind::Resistor, q(500.0, "Ω")),
            comp("r3", ComponentKind::Resistor, q(500.0, "Ω")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
            wire("r2", TerminalSide::A, "r3", TerminalSide::A),
            wire("r2", TerminalSide::B, "r3", TerminalSide::B),
        ];
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::Open));
    }

    #[test]
    fn negative_resistance_is_diagnosed_not_computed_with_a_flipped_sign() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(-1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        match solve_series(&components, &wires) {
            Err(CircuitError::NegativeResistance(label)) => assert_eq!(label, "r1"),
            other => panic!("se esperaba NegativeResistance, se obtuvo {other:?}"),
        }
    }

    #[test]
    fn overflowing_current_is_diagnosed_instead_of_shown_as_infinity() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1e-200, "Ω")),
            comp("v1", ComponentKind::Source, q(1e200, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::Overflow));
    }

    #[test]
    fn a_capacitor_in_the_loop_is_an_explicit_diagnostic_not_a_wrong_ohm_result() {
        let components = vec![
            comp("c1", ComponentKind::Capacitor, q(10e-6, "F")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("c1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "c1", TerminalSide::A),
        ];
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::Capacitor));
    }

    #[test]
    fn an_inductor_in_the_loop_is_an_explicit_diagnostic_not_a_wrong_ohm_result() {
        let components = vec![
            comp("l1", ComponentKind::Inductor, q(10e-3, "H")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "l1", TerminalSide::A),
        ];
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::Inductor));
    }

    #[test]
    fn an_ac_source_in_the_loop_is_an_explicit_diagnostic_not_treated_as_dc() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::AcSource, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert_eq!(solve_series(&components, &wires), Err(CircuitError::AcSource));
    }

    /// Tierra/referencia (M13, décima porción, ADR-0014 §Diseño): una sola
    /// terminal, sin magnitud — nunca un `SeriesComponent` (documentSheet.ts
    /// no la incluye en `components`), pero su cable SÍ llega hasta acá en
    /// `wires` si el esquemático la conectó a un nodo real. Pin de este
    /// invariante al nivel más bajo: un cable cuyo extremo referencia un
    /// `component_id` ausente de `components` (ni UnionFind ni el chequeo de
    /// grado lo tratan como "circuito abierto") no debe cambiar NADA del
    /// resultado frente al mismo lazo sin ese cable de más.
    #[test]
    fn a_wire_to_a_component_outside_the_list_never_changes_the_solution() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let base_wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let baseline = solve_series(&components, &base_wires).expect("circuito serie válido");

        let mut with_ground = base_wires.clone();
        with_ground.push(wire("r1", TerminalSide::B, "gnd1", TerminalSide::A));
        let with_ground_sol =
            solve_series(&components, &with_ground).expect("la tierra no abre el circuito");

        assert_eq!(baseline, with_ground_sol);
    }
}
