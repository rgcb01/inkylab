//! Resolución de circuito eléctrico — caso serie trivial (M13, segunda
//! porción, ADR-0014 §Pendiente: "ley de Ohm para el caso serie trivial").
//!
//! Entrada pura: componentes (con su magnitud ya resuelta por
//! `sheet::evaluate_sheet`, o el mensaje de error si su propia definición
//! falló) y cables que conectan terminales por referencia — exactamente el
//! mismo modelo de `CircuitExtension.ts` (`ResistorShape`/`SourceShape`/
//! `WireShape`), nunca coordenadas. Los solvers serie de este archivo no
//! hacen resolución nodal: una
//! topología que no sea una única malla serie con exactamente una fuente
//! es un diagnóstico de estos solvers serie; el llamador lo resuelve
//! entonces con `solve_nodal` (submódulo `nodal`, décima-quinta porción:
//! análisis nodal modificado para ramas en paralelo y varias fuentes).

use crate::units::Quantity;
use std::collections::HashMap;

mod nodal;
pub use nodal::{solve_nodal, NodalAcSolution, NodalDcSolution, NodalSolution};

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
    /// Solo `Some` para `ComponentKind::AcSource` (décima-segunda porción,
    /// ADR-0014 §Pendiente "resolución real de capacitor/inductor/fuente
    /// AC"): la frecuencia es un segundo valor propio de la fuente AC,
    /// nunca inferido ni compartido con `value` (la amplitud) — mismo
    /// principio que cualquier otra magnitud física, su propia unidad
    /// explícita (Hz), nunca una convención implícita. `None` para
    /// cualquier otro `kind`, incluida la fuente DC.
    pub frequency: Option<Result<Quantity, String>>,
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
    /// motivo y mismo orden de chequeo que `Capacitor`/`Inductor`, pero
    /// solo cuando se llega a esto por `solve_series` (DC): `solve_series_ac`
    /// (décima-segunda porción) es la función que SÍ la resuelve.
    AcSource,
    /// La frecuencia de la fuente AC (`label`) es cero o negativa —
    /// décima-segunda porción: sin esto, un capacitor en el lazo dividiría
    /// por `ω·C` con `ω = 2π·f = 0`, produciendo `Infinity` en silencio
    /// (scientific-computing). Frecuencia nula tampoco tiene sentido como
    /// "fuente AC" (un valor constante no es alterna).
    NonPositiveFrequency(String),
    /// Una capacitancia (`label`) es cero o negativa — mismo motivo que
    /// `NonPositiveFrequency`: `1/(ω·C)` con `C = 0` también es división
    /// por cero, y una capacitancia negativa no tiene sentido físico para
    /// un componente pasivo (igual que `NegativeResistance`).
    NonPositiveCapacitance(String),
    /// Una inductancia (`label`) es negativa — sin sentido físico para un
    /// componente pasivo; a diferencia del capacitor, `L = 0` no rompe
    /// ningún cálculo (reactancia cero, el inductor se comporta como un
    /// cable ideal), así que solo se rechaza el signo, no el cero.
    NegativeInductance(String),
    /// Dos o más capacitores en el mismo lazo DC en estado estable
    /// (décima-tercera porción, `solve_series_dc_steady_state`) —
    /// diagnóstico explícito, nunca una división de tensión calculada
    /// sin que el producto lo pida todavía: con uno solo, KVL ya
    /// determina su caída sin ninguna capacitancia (toda la tensión de
    /// la fuente, corriente nula); con 2+, la tensión se repartiría
    /// según cada capacitancia (misma física que la impedancia de
    /// `solve_series_ac`), fuera de alcance mientras el Ejemplo A de
    /// PRODUCT_VISION.md (circuito RC) solo pide uno.
    MultipleCapacitors,
    /// Décima-quinta porción (`solve_nodal`): fuentes DC y AC en el mismo
    /// circuito — resolverlo pide superposición (un análisis por fuente),
    /// fuera de alcance; nunca una suma de magnitudes de dominios
    /// distintos.
    MixedSourceTypes,
    /// Décima-quinta porción: dos fuentes AC con frecuencias distintas —
    /// mismo motivo que `MixedSourceTypes` (un fasor solo tiene sentido a
    /// una frecuencia).
    MixedFrequencies,
    /// Décima-quinta porción: el sistema nodal es singular o el residuo
    /// de la solución no pasa la tolerancia — fuentes de tensión en
    /// conflicto (o en paralelo), un nodo aislado por capacitores en DC,
    /// o valores tan extremos que el resultado no sería confiable.
    Indeterminate,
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
            (Lang::Es, CircuitError::NonPositiveFrequency(label)) => {
                format!("«{label}»: la frecuencia debe ser mayor que cero")
            }
            (Lang::En, CircuitError::NonPositiveFrequency(label)) => {
                format!("'{label}': frequency must be greater than zero")
            }
            (Lang::Es, CircuitError::NonPositiveCapacitance(label)) => {
                format!("«{label}»: la capacitancia debe ser mayor que cero")
            }
            (Lang::En, CircuitError::NonPositiveCapacitance(label)) => {
                format!("'{label}': capacitance must be greater than zero")
            }
            (Lang::Es, CircuitError::NegativeInductance(label)) => {
                format!("«{label}» no puede ser negativa")
            }
            (Lang::En, CircuitError::NegativeInductance(label)) => {
                format!("'{label}' cannot be negative")
            }
            (Lang::Es, CircuitError::MultipleCapacitors) => {
                "No soportado todavía: más de un capacitor en el mismo lazo".into()
            }
            (Lang::En, CircuitError::MultipleCapacitors) => {
                "Not supported yet: more than one capacitor in the same loop".into()
            }
            (Lang::Es, CircuitError::MixedSourceTypes) => {
                "No soportado todavía: fuentes DC y AC en el mismo circuito".into()
            }
            (Lang::En, CircuitError::MixedSourceTypes) => {
                "Not supported yet: DC and AC sources in the same circuit".into()
            }
            (Lang::Es, CircuitError::MixedFrequencies) => {
                "No soportado todavía: fuentes AC con frecuencias distintas".into()
            }
            (Lang::En, CircuitError::MixedFrequencies) => {
                "Not supported yet: AC sources with different frequencies".into()
            }
            (Lang::Es, CircuitError::Indeterminate) => {
                "Circuito indeterminado: fuentes de tensión en conflicto o en paralelo, o un nodo sin camino de corriente".into()
            }
            (Lang::En, CircuitError::Indeterminate) => {
                "Indeterminate circuit: conflicting or parallel voltage sources, or a node with no current path".into()
            }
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

/// Fasor en coordenadas rectangulares (décima-segunda porción, ADR-0014
/// §Pendiente "resolución real de capacitor/inductor/fuente AC"): la
/// impedancia de un inductor/capacitor y la corriente resultante son
/// cantidades complejas, no un `f64` con signo — sin esto, un lazo con
/// reactancia pura no tendría ángulo de fase que calcular, solo una
/// magnitud sin sentido físico completo. Sin crate externa, igual que
/// `UnionFind` arriba: dos `f64` y un puñado de operaciones bastan.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Complex {
    re: f64,
    im: f64,
}

impl Complex {
    fn new(re: f64, im: f64) -> Self {
        Self { re, im }
    }

    /// `magnitude` a fase `phase_rad` (radianes) respecto al eje real — la
    /// fuente AC siempre se construye con `phase_rad = 0.0`: es la
    /// referencia de fase del lazo, nunca un valor que el usuario fije
    /// (un solo fasor de referencia no tiene fase "propia" que importe,
    /// solo las fases relativas a él).
    fn from_polar(magnitude: f64, phase_rad: f64) -> Self {
        Self::new(magnitude * phase_rad.cos(), magnitude * phase_rad.sin())
    }

    fn magnitude(&self) -> f64 {
        self.re.hypot(self.im)
    }

    /// Ángulo respecto al eje real, en radianes (`to_degrees()` en el
    /// llamador: toda la aritmética interna es en radianes, mostrar en
    /// grados es una decisión de presentación, no de cálculo).
    fn phase(&self) -> f64 {
        self.im.atan2(self.re)
    }

    fn add(&self, other: Complex) -> Complex {
        Complex::new(self.re + other.re, self.im + other.im)
    }

    fn mul(&self, other: Complex) -> Complex {
        Complex::new(
            self.re * other.re - self.im * other.im,
            self.re * other.im + self.im * other.re,
        )
    }

    /// `self / other` — división compleja por el conjugado, igual que a
    /// mano: `(a+bi)/(c+di) = (a+bi)(c-di) / (c²+d²)`.
    fn div(&self, other: Complex) -> Complex {
        let denom = other.re * other.re + other.im * other.im;
        Complex::new(
            (self.re * other.re + self.im * other.im) / denom,
            (self.im * other.re - self.re * other.im) / denom,
        )
    }
}

/// Fasor con unidad física — mismo rol que `Quantity`, pero para una
/// magnitud de corriente alterna: nunca un `Quantity` con un campo de fase
/// agregado encima, para que un código que todavía espera un escalar real
/// (`format()`, `solve_series`) no pueda tratar un fasor como si lo fuera
/// por error de tipos.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct PhasorQuantity {
    pub magnitude: f64,
    pub phase_deg: f64,
    pub dim: crate::units::Dim,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct AcComponentSolution {
    pub current: PhasorQuantity,
    /// Solo una pieza pasiva (resistencia, capacitor, inductor) tiene
    /// caída de tensión propia; `None` para la fuente AC, igual que
    /// `ComponentSolution::voltage_drop` para la fuente DC.
    pub voltage_drop: Option<PhasorQuantity>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct AcCircuitSolution {
    pub current: PhasorQuantity,
    pub components: Vec<(String, AcComponentSolution)>,
}

/// Valida que `components`/`wires` formen una única malla serie que pasa
/// por TODOS los componentes — extraído de `solve_series` (refactor puro,
/// mismo comportamiento) para que `solve_series_ac` (décima-segunda
/// porción) reutilice exactamente la misma validación de topología: la
/// forma de la malla (abierta, en corto, con rama paralela, mallas
/// desconectadas) no depende de si sus componentes son resistivos o
/// reactivos, solo de cómo están cableados.
fn validate_single_loop_topology(
    components: &[SeriesComponent],
    wires: &[SeriesWire],
) -> Result<(), CircuitError> {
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
    Ok(())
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

    validate_single_loop_topology(components, wires)?;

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

/// Resuelve un lazo serie cuya ÚNICA fuente es una fuente AC (décima-
/// segunda porción, ADR-0014 §Pendiente) — análisis fasorial en el dominio
/// de la frecuencia: impedancia compleja por pieza (`Z_R = R`, `Z_L =
/// jωL`, `Z_C = -j/(ωC)`), suma en serie (el orden de las piezas no
/// importa: KVL en un lazo serie es una suma, no depende del camino,
/// igual que `r_total` en `solve_series`), corriente `I = V/Z_total` con
/// la fuente como referencia de fase (0°). Precondición del llamador
/// (`solve_circuits` en el lado Tauri): se invoca esta función en vez de
/// `solve_series` cuando CUALQUIER componente del lazo es `AcSource` —
/// `solve_series` sigue intacta para el caso puramente resistivo/DC y
/// sigue devolviendo su diagnóstico "no soportado" cuando hay
/// capacitor/inductor pero NINGUNA fuente AC (esa mezcla, DC con
/// reactancia, no es análisis fasorial — fuera de alcance igual que
/// antes).
pub fn solve_series_ac(
    components: &[SeriesComponent],
    wires: &[SeriesWire],
) -> Result<AcCircuitSolution, CircuitError> {
    let sources = components
        .iter()
        .filter(|c| matches!(c.kind, ComponentKind::Source | ComponentKind::AcSource))
        .count();
    if sources == 0 {
        return Err(CircuitError::NoSource);
    }
    if sources > 1 {
        return Err(CircuitError::MultipleSources);
    }
    // Precondición documentada arriba: si la única fuente no es AC, nada
    // acá tiene una frecuencia de la que partir — `NoSource` desde el
    // punto de vista de esta función (nunca llamada así por el
    // dispatcher real).
    let ac_source = components
        .iter()
        .find(|c| c.kind == ComponentKind::AcSource)
        .ok_or(CircuitError::NoSource)?;

    let ohm_dim = crate::units::unit("Ω").expect("Ω registrada").dim;
    let volt_dim = crate::units::unit("V").expect("V registrada").dim;
    let farad_dim = crate::units::unit("F").expect("F registrada").dim;
    let henry_dim = crate::units::unit("H").expect("H registrada").dim;
    let hz_dim = crate::units::unit("Hz").expect("Hz registrada").dim;

    let amplitude = match &ac_source.value {
        Err(msg) => return Err(CircuitError::InvalidComponent(ac_source.label.clone(), msg.clone())),
        Ok(q) => {
            if q.dim != volt_dim {
                return Err(CircuitError::IncompatibleUnit(ac_source.label.clone(), "V"));
            }
            q.value
        }
    };
    let frequency = match ac_source.frequency.as_ref() {
        None => return Err(CircuitError::UndefinedComponent),
        Some(Err(msg)) => return Err(CircuitError::InvalidComponent(ac_source.label.clone(), msg.clone())),
        Some(Ok(q)) => {
            if q.dim != hz_dim {
                return Err(CircuitError::IncompatibleUnit(ac_source.label.clone(), "Hz"));
            }
            if q.value <= 0.0 {
                return Err(CircuitError::NonPositiveFrequency(ac_source.label.clone()));
            }
            q.value
        }
    };
    let omega = 2.0 * std::f64::consts::PI * frequency;

    // Validación de cada pieza pasiva (unidad + signo), ANTES de la
    // topología — mismo orden que `solve_series`.
    for c in components {
        match c.kind {
            ComponentKind::Resistor => match &c.value {
                Err(msg) => return Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
                Ok(q) => {
                    if q.dim != ohm_dim {
                        return Err(CircuitError::IncompatibleUnit(c.label.clone(), "Ω"));
                    }
                    if q.value < 0.0 {
                        return Err(CircuitError::NegativeResistance(c.label.clone()));
                    }
                }
            },
            ComponentKind::Inductor => match &c.value {
                Err(msg) => return Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
                Ok(q) => {
                    if q.dim != henry_dim {
                        return Err(CircuitError::IncompatibleUnit(c.label.clone(), "H"));
                    }
                    if q.value < 0.0 {
                        return Err(CircuitError::NegativeInductance(c.label.clone()));
                    }
                }
            },
            ComponentKind::Capacitor => match &c.value {
                Err(msg) => return Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
                Ok(q) => {
                    if q.dim != farad_dim {
                        return Err(CircuitError::IncompatibleUnit(c.label.clone(), "F"));
                    }
                    if q.value <= 0.0 {
                        return Err(CircuitError::NonPositiveCapacitance(c.label.clone()));
                    }
                }
            },
            ComponentKind::Source | ComponentKind::AcSource => {}
        }
    }

    validate_single_loop_topology(components, wires)?;

    let mut z_total = Complex::new(0.0, 0.0);
    for c in components {
        let z = match c.kind {
            ComponentKind::Resistor => {
                Complex::new(c.value.as_ref().expect("ya validado Ok arriba").value, 0.0)
            }
            ComponentKind::Inductor => {
                let l = c.value.as_ref().expect("ya validado Ok arriba").value;
                Complex::new(0.0, omega * l)
            }
            ComponentKind::Capacitor => {
                let cap = c.value.as_ref().expect("ya validado Ok arriba").value;
                Complex::new(0.0, -1.0 / (omega * cap))
            }
            ComponentKind::Source | ComponentKind::AcSource => Complex::new(0.0, 0.0),
        };
        z_total = z_total.add(z);
    }
    // Mismo motivo que `r_total == 0.0` en `solve_series`, generalizado a
    // magnitud compleja: un lazo cuya impedancia total es (0 + 0j) — p.
    // ej. un puente de cables sin ninguna pieza pasiva, o una resonancia
    // serie exacta L-C sin resistencia — es un cortocircuito, nunca una
    // corriente infinita calculada en silencio.
    if z_total.magnitude() == 0.0 {
        return Err(CircuitError::Short);
    }

    let v = Complex::from_polar(amplitude, 0.0);
    let current = v.div(z_total);
    if !current.re.is_finite() || !current.im.is_finite() {
        return Err(CircuitError::Overflow);
    }
    let current_dim = volt_dim.per(ohm_dim).expect("V/Ω siempre da una dimensión válida");
    let current_phasor = PhasorQuantity {
        magnitude: current.magnitude(),
        phase_deg: current.phase().to_degrees(),
        dim: current_dim,
    };

    let mut solved = Vec::with_capacity(components.len());
    for c in components {
        let drop_z = match c.kind {
            ComponentKind::Resistor => {
                Some(Complex::new(c.value.as_ref().expect("ya validado Ok arriba").value, 0.0))
            }
            ComponentKind::Inductor => {
                let l = c.value.as_ref().expect("ya validado Ok arriba").value;
                Some(Complex::new(0.0, omega * l))
            }
            ComponentKind::Capacitor => {
                let cap = c.value.as_ref().expect("ya validado Ok arriba").value;
                Some(Complex::new(0.0, -1.0 / (omega * cap)))
            }
            ComponentKind::Source | ComponentKind::AcSource => None,
        };
        let voltage_drop = match drop_z {
            None => None,
            Some(z) => {
                let drop = current.mul(z);
                if !drop.re.is_finite() || !drop.im.is_finite() {
                    return Err(CircuitError::Overflow);
                }
                Some(PhasorQuantity {
                    magnitude: drop.magnitude(),
                    phase_deg: drop.phase().to_degrees(),
                    dim: volt_dim,
                })
            }
        };
        solved.push((c.id.clone(), AcComponentSolution { current: current_phasor, voltage_drop }));
    }

    Ok(AcCircuitSolution { current: current_phasor, components: solved })
}

/// Resuelve un lazo serie DC (ninguna fuente AC) cuando hay capacitor y/o
/// inductor presentes — estado estable (`t→∞`, ADR-0014 §Pendiente
/// "resolución de estado estable DC con capacitor/inductor presente").
/// El inductor se comporta como un cable ideal (0 Ω, corriente plena,
/// caída 0 V — `L = 0` sigue siendo válido, igual criterio que
/// `solve_series_ac`). El capacitor bloquea DC por completo (circuito
/// abierto): si hay uno en el lazo, la corriente es 0 exacto en TODO el
/// lazo, cada resistor/inductor cae 0 V, y por KVL (sin ninguna otra
/// caída) toda la tensión de la fuente cae en el capacitor — sin que su
/// capacitancia entre en la cuenta. Acotado deliberadamente a NUNCA más
/// de un capacitor en el mismo lazo (`CircuitError::MultipleCapacitors`):
/// con 2+, la tensión se repartiría según cada capacitancia (misma
/// física que la impedancia de `solve_series_ac`), fuera de alcance
/// mientras el único caso de referencia del producto (PRODUCT_VISION.md,
/// Ejemplo A — circuito RC) solo pide uno. Precondición del llamador
/// (`solve_circuits`): se invoca esta función en vez de `solve_series`
/// cuando hay capacitor o inductor pero NINGUNA fuente AC —
/// `solve_series` sigue intacta para el caso puramente resistivo, y
/// `solve_series_ac` para cuando SÍ hay una fuente AC.
pub fn solve_series_dc_steady_state(
    components: &[SeriesComponent],
    wires: &[SeriesWire],
) -> Result<CircuitSolution, CircuitError> {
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
    let capacitor_count = components
        .iter()
        .filter(|c| c.kind == ComponentKind::Capacitor)
        .count();
    if capacitor_count > 1 {
        return Err(CircuitError::MultipleCapacitors);
    }

    let ohm_dim = crate::units::unit("Ω").expect("Ω registrada").dim;
    let volt_dim = crate::units::unit("V").expect("V registrada").dim;
    let farad_dim = crate::units::unit("F").expect("F registrada").dim;
    let henry_dim = crate::units::unit("H").expect("H registrada").dim;

    for c in components {
        match c.kind {
            ComponentKind::Resistor => match &c.value {
                Err(msg) => return Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
                Ok(q) => {
                    if q.dim != ohm_dim {
                        return Err(CircuitError::IncompatibleUnit(c.label.clone(), "Ω"));
                    }
                    if q.value < 0.0 {
                        return Err(CircuitError::NegativeResistance(c.label.clone()));
                    }
                }
            },
            ComponentKind::Inductor => match &c.value {
                Err(msg) => return Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
                Ok(q) => {
                    if q.dim != henry_dim {
                        return Err(CircuitError::IncompatibleUnit(c.label.clone(), "H"));
                    }
                    if q.value < 0.0 {
                        return Err(CircuitError::NegativeInductance(c.label.clone()));
                    }
                }
            },
            ComponentKind::Capacitor => match &c.value {
                Err(msg) => return Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
                Ok(q) => {
                    if q.dim != farad_dim {
                        return Err(CircuitError::IncompatibleUnit(c.label.clone(), "F"));
                    }
                    if q.value <= 0.0 {
                        return Err(CircuitError::NonPositiveCapacitance(c.label.clone()));
                    }
                }
            },
            ComponentKind::Source => match &c.value {
                Err(msg) => return Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
                Ok(q) => {
                    if q.dim != volt_dim {
                        return Err(CircuitError::IncompatibleUnit(c.label.clone(), "V"));
                    }
                }
            },
            ComponentKind::AcSource => unreachable!("fuente AC ya descartada arriba"),
        }
    }

    validate_single_loop_topology(components, wires)?;

    let has_capacitor = capacitor_count == 1;
    let source = components
        .iter()
        .find(|c| c.kind == ComponentKind::Source)
        .expect("ya se validó que hay exactamente una fuente");
    let source_value = source.value.as_ref().expect("ya validado Ok arriba").value;
    let current_dim = volt_dim.per(ohm_dim).expect("V/Ω siempre da una dimensión válida");

    let current = if has_capacitor {
        // El capacitor bloquea DC por sí solo en estado estable — nunca
        // un cortocircuito aunque el resto del lazo tenga resistencia
        // total nula (a diferencia de la rama sin capacitor, abajo).
        Quantity { value: 0.0, dim: current_dim }
    } else {
        let r_total: f64 = components
            .iter()
            .filter(|c| c.kind == ComponentKind::Resistor)
            .map(|c| c.value.as_ref().expect("ya validado Ok arriba").value)
            .sum();
        if r_total == 0.0 {
            return Err(CircuitError::Short);
        }
        let value = source_value / r_total;
        if !value.is_finite() {
            return Err(CircuitError::Overflow);
        }
        Quantity { value, dim: current_dim }
    };

    let mut solved = Vec::with_capacity(components.len());
    for c in components {
        let voltage_drop = match c.kind {
            ComponentKind::Resistor => {
                let r = c.value.as_ref().expect("ya validado Ok arriba");
                let drop = Quantity {
                    value: current.value * r.value,
                    dim: current.dim.times(r.dim).expect("A·Ω siempre da una dimensión válida"),
                };
                if !drop.value.is_finite() {
                    return Err(CircuitError::Overflow);
                }
                Some(drop)
            }
            // Cable ideal en estado estable: 0 V exacto, nunca `I * L`
            // (dimensionalmente inválido fuera del dominio de la
            // frecuencia — eso es lo que calcula `solve_series_ac`).
            ComponentKind::Inductor => Some(Quantity { value: 0.0, dim: volt_dim }),
            // KVL con corriente nula: toda la tensión de la fuente cae
            // acá, sin que la capacitancia entre en la cuenta (alcance
            // deliberado: a lo sumo un capacitor, ver doc de la función).
            ComponentKind::Capacitor => Some(Quantity { value: source_value, dim: volt_dim }),
            ComponentKind::Source => None,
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
        SeriesComponent { id: id.into(), kind, value: Ok(value), label: id.into(), frequency: None }
    }
    fn ac_source(id: &str, amplitude_v: f64, freq_hz: f64) -> SeriesComponent {
        SeriesComponent {
            id: id.into(),
            kind: ComponentKind::AcSource,
            value: Ok(q(amplitude_v, "V")),
            label: id.into(),
            frequency: Some(Ok(q(freq_hz, "Hz"))),
        }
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
                frequency: None,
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

    /// Décima-segunda porción, ADR-0014 §Pendiente "resolución real de
    /// capacitor/inductor/fuente AC": un lazo puramente resistivo con
    /// fuente AC debe dar la MISMA magnitud que la ley de Ohm de
    /// `solve_series` (un resistor no tiene parte imaginaria), con fase
    /// 0° — la fuente AC es la referencia de fase del lazo.
    #[test]
    fn ac_source_with_resistor_only_matches_ohms_law_at_zero_phase() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            ac_source("v1", 5.0, 60.0),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let sol = solve_series_ac(&components, &wires).expect("lazo resistivo AC válido");
        assert!((sol.current.magnitude - 0.005).abs() < 1e-9);
        assert!(sol.current.phase_deg.abs() < 1e-9);
        let r1 = sol.components.iter().find(|(id, _)| id == "r1").unwrap();
        let drop = r1.1.voltage_drop.expect("una resistencia sí tiene caída");
        assert!((drop.magnitude - 5.0).abs() < 1e-9);
        assert!(drop.phase_deg.abs() < 1e-9);
    }

    /// "ELI": en un inductor puro, la corriente ATRASA a la tensión 90° —
    /// magnitud independiente de la fórmula de reactancia estándar
    /// `X_L = ωL`, calculada acá por separado (no reusando el código bajo
    /// prueba) para que el test verifique la física, no se reimplemente a
    /// sí mismo.
    #[test]
    fn ac_source_with_inductor_only_current_lags_voltage_by_90_degrees() {
        let freq = 60.0;
        let inductance = 10e-3;
        let amplitude = 12.0;
        let omega = 2.0 * std::f64::consts::PI * freq;
        let expected_magnitude = amplitude / (omega * inductance);

        let components = vec![
            comp("l1", ComponentKind::Inductor, q(inductance, "H")),
            ac_source("v1", amplitude, freq),
        ];
        let wires = vec![
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "l1", TerminalSide::A),
        ];
        let sol = solve_series_ac(&components, &wires).expect("lazo inductivo AC válido");
        assert!((sol.current.magnitude - expected_magnitude).abs() < 1e-9);
        assert!((sol.current.phase_deg - (-90.0)).abs() < 1e-9);
    }

    /// "ICE": en un capacitor puro, la corriente ADELANTA a la tensión
    /// 90° — misma independencia de fórmula que el test del inductor.
    #[test]
    fn ac_source_with_capacitor_only_current_leads_voltage_by_90_degrees() {
        let freq = 60.0;
        let capacitance = 100e-6;
        let amplitude = 12.0;
        let omega = 2.0 * std::f64::consts::PI * freq;
        let expected_magnitude = amplitude * omega * capacitance;

        let components = vec![
            comp("c1", ComponentKind::Capacitor, q(capacitance, "F")),
            ac_source("v1", amplitude, freq),
        ];
        let wires = vec![
            wire("c1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "c1", TerminalSide::A),
        ];
        let sol = solve_series_ac(&components, &wires).expect("lazo capacitivo AC válido");
        assert!((sol.current.magnitude - expected_magnitude).abs() < 1e-9);
        assert!((sol.current.phase_deg - 90.0).abs() < 1e-9);
    }

    /// Triángulo 3-4-5 clásico: R=30Ω, X_L=40Ω → |Z|=50Ω — el ángulo de
    /// Z se calcula acá con `atan2` directo sobre (R, X_L), independiente
    /// del `Complex` interno de `solve_series_ac`.
    #[test]
    fn resistor_and_inductor_in_series_combine_as_a_right_triangle_impedance() {
        let freq = 50.0;
        let omega = 2.0 * std::f64::consts::PI * freq;
        let resistance = 30.0;
        let inductance = 40.0 / omega; // ωL = 40 Ω exactos
        let amplitude = 100.0;

        let components = vec![
            comp("r1", ComponentKind::Resistor, q(resistance, "Ω")),
            comp("l1", ComponentKind::Inductor, q(inductance, "H")),
            ac_source("v1", amplitude, freq),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "l1", TerminalSide::A),
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let sol = solve_series_ac(&components, &wires).expect("lazo RL válido");
        let expected_impedance = resistance.hypot(40.0);
        assert!((sol.current.magnitude - amplitude / expected_impedance).abs() < 1e-9);
        let expected_phase = -(40.0_f64).atan2(resistance).to_degrees();
        assert!((sol.current.phase_deg - expected_phase).abs() < 1e-9);
    }

    #[test]
    fn zero_or_negative_frequency_is_diagnosed_not_divided_by_zero() {
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        for bad_freq in [0.0, -60.0] {
            let components = vec![
                comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
                ac_source("v1", 5.0, bad_freq),
            ];
            match solve_series_ac(&components, &wires) {
                Err(CircuitError::NonPositiveFrequency(label)) => assert_eq!(label, "v1"),
                other => panic!("se esperaba NonPositiveFrequency, se obtuvo {other:?}"),
            }
        }
    }

    #[test]
    fn zero_or_negative_capacitance_is_diagnosed_not_divided_by_zero() {
        let wires = vec![
            wire("c1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "c1", TerminalSide::A),
        ];
        for bad_c in [0.0, -10e-6] {
            let components = vec![
                comp("c1", ComponentKind::Capacitor, q(bad_c, "F")),
                ac_source("v1", 5.0, 60.0),
            ];
            match solve_series_ac(&components, &wires) {
                Err(CircuitError::NonPositiveCapacitance(label)) => assert_eq!(label, "c1"),
                other => panic!("se esperaba NonPositiveCapacitance, se obtuvo {other:?}"),
            }
        }
    }

    #[test]
    fn negative_inductance_is_diagnosed_but_zero_is_a_valid_ideal_wire() {
        let components_negative = vec![
            comp("l1", ComponentKind::Inductor, q(-10e-3, "H")),
            ac_source("v1", 5.0, 60.0),
        ];
        let wires = vec![
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "l1", TerminalSide::A),
        ];
        match solve_series_ac(&components_negative, &wires) {
            Err(CircuitError::NegativeInductance(label)) => assert_eq!(label, "l1"),
            other => panic!("se esperaba NegativeInductance, se obtuvo {other:?}"),
        }

        // L=0 por sí solo (sin ninguna otra pieza pasiva) da impedancia
        // total (0+0j) — cortocircuito legítimo, no el caso que este test
        // quiere aislar. Con una resistencia en el lazo, L=0 debe pasar
        // sin error: reactancia cero, el inductor se comporta como cable.
        let components_zero = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("l1", ComponentKind::Inductor, q(0.0, "H")),
            ac_source("v1", 5.0, 60.0),
        ];
        let wires_with_r = vec![
            wire("r1", TerminalSide::B, "l1", TerminalSide::A),
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let sol = solve_series_ac(&components_zero, &wires_with_r)
            .expect("L=0 es un cable ideal, no un error");
        assert!((sol.current.magnitude - 0.005).abs() < 1e-9);
        assert!(sol.current.phase_deg.abs() < 1e-9);
    }

    #[test]
    fn ac_source_and_dc_source_together_is_multiple_sources() {
        let components = vec![
            ac_source("v1", 5.0, 60.0),
            comp("v2", ComponentKind::Source, q(3.0, "V")),
        ];
        let wires = vec![
            wire("v1", TerminalSide::B, "v2", TerminalSide::A),
            wire("v2", TerminalSide::B, "v1", TerminalSide::A),
        ];
        assert_eq!(solve_series_ac(&components, &wires), Err(CircuitError::MultipleSources));
    }

    #[test]
    fn zero_total_impedance_in_an_ac_loop_is_short_circuit() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(0.0, "Ω")),
            ac_source("v1", 5.0, 60.0),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert_eq!(solve_series_ac(&components, &wires), Err(CircuitError::Short));
    }

    #[test]
    fn dangling_terminal_in_an_ac_loop_is_open_circuit() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            ac_source("v1", 5.0, 60.0),
        ];
        let wires = vec![wire("r1", TerminalSide::B, "v1", TerminalSide::A)];
        assert_eq!(solve_series_ac(&components, &wires), Err(CircuitError::Open));
    }

    #[test]
    fn ac_source_frequency_with_incompatible_unit_is_diagnosed() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            SeriesComponent {
                id: "v1".into(),
                kind: ComponentKind::AcSource,
                value: Ok(q(5.0, "V")),
                label: "v1".into(),
                frequency: Some(Ok(q(60.0, "V"))),
            },
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        match solve_series_ac(&components, &wires) {
            Err(CircuitError::IncompatibleUnit(label, "Hz")) => assert_eq!(label, "v1"),
            other => panic!("se esperaba IncompatibleUnit(_, \"Hz\"), se obtuvo {other:?}"),
        }
    }

    #[test]
    fn a_wire_to_a_component_outside_the_list_never_changes_the_ac_solution() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            ac_source("v1", 5.0, 60.0),
        ];
        let base_wires = vec![
            wire("r1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let baseline = solve_series_ac(&components, &base_wires).expect("lazo AC válido");

        let mut with_ground = base_wires.clone();
        with_ground.push(wire("r1", TerminalSide::B, "gnd1", TerminalSide::A));
        let with_ground_sol =
            solve_series_ac(&components, &with_ground).expect("la tierra no abre el circuito");

        assert_eq!(baseline, with_ground_sol);
    }

    // Décima-tercera porción, ADR-0014 §Pendiente: "resolución de estado
    // estable DC con capacitor/inductor presente (sin ninguna fuente AC)".

    #[test]
    fn inductor_in_a_dc_loop_behaves_as_an_ideal_wire_in_steady_state() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("l1", ComponentKind::Inductor, q(10e-3, "H")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "l1", TerminalSide::A),
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let solution = solve_series_dc_steady_state(&components, &wires).expect("lazo válido");
        assert_eq!(solution.current.value, 0.005);
        let solved: HashMap<_, _> = solution.components.into_iter().collect();
        assert_eq!(solved["r1"].voltage_drop.unwrap().value, 5.0);
        assert_eq!(solved["l1"].voltage_drop.unwrap().value, 0.0);
    }

    #[test]
    fn zero_inductance_is_still_a_valid_ideal_wire_in_steady_state() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("l1", ComponentKind::Inductor, q(0.0, "H")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "l1", TerminalSide::A),
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert!(solve_series_dc_steady_state(&components, &wires).is_ok());
    }

    #[test]
    fn negative_inductance_is_diagnosed_in_dc_steady_state_too() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("l1", ComponentKind::Inductor, q(-10e-3, "H")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "l1", TerminalSide::A),
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        match solve_series_dc_steady_state(&components, &wires) {
            Err(CircuitError::NegativeInductance(label)) => assert_eq!(label, "l1"),
            other => panic!("se esperaba NegativeInductance, se obtuvo {other:?}"),
        }
    }

    #[test]
    fn only_an_inductor_with_no_resistor_in_a_dc_loop_is_short_circuit() {
        let components = vec![
            comp("l1", ComponentKind::Inductor, q(10e-3, "H")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "l1", TerminalSide::A),
        ];
        assert_eq!(
            solve_series_dc_steady_state(&components, &wires),
            Err(CircuitError::Short),
        );
    }

    #[test]
    fn a_capacitor_in_a_dc_loop_blocks_current_in_steady_state() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("c1", ComponentKind::Capacitor, q(10e-6, "F")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "c1", TerminalSide::A),
            wire("c1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let solution = solve_series_dc_steady_state(&components, &wires).expect("lazo válido");
        assert_eq!(solution.current.value, 0.0);
        let solved: HashMap<_, _> = solution.components.into_iter().collect();
        assert_eq!(solved["r1"].voltage_drop.unwrap().value, 0.0);
        // KVL con corriente nula: toda la tensión de la fuente cae en el
        // capacitor, sin que su capacitancia entre en la cuenta.
        assert_eq!(solved["c1"].voltage_drop.unwrap().value, 5.0);
    }

    #[test]
    fn a_capacitor_with_no_resistor_in_a_dc_loop_is_never_a_short_circuit() {
        // El capacitor bloquea DC por sí solo en estado estable — a
        // diferencia de `r_total == 0.0` sin capacitor (Short), una
        // resistencia total nula CON un capacitor en el lazo sigue
        // siendo corriente nula, nunca un cortocircuito.
        let components = vec![
            comp("c1", ComponentKind::Capacitor, q(10e-6, "F")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("c1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "c1", TerminalSide::A),
        ];
        let solution = solve_series_dc_steady_state(&components, &wires).expect("lazo válido");
        assert_eq!(solution.current.value, 0.0);
    }

    #[test]
    fn zero_or_negative_capacitance_is_diagnosed_in_dc_steady_state_too() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("c1", ComponentKind::Capacitor, q(0.0, "F")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "c1", TerminalSide::A),
            wire("c1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        match solve_series_dc_steady_state(&components, &wires) {
            Err(CircuitError::NonPositiveCapacitance(label)) => assert_eq!(label, "c1"),
            other => panic!("se esperaba NonPositiveCapacitance, se obtuvo {other:?}"),
        }
    }

    #[test]
    fn two_capacitors_in_the_same_dc_loop_is_diagnosed_not_computed() {
        let components = vec![
            comp("c1", ComponentKind::Capacitor, q(10e-6, "F")),
            comp("c2", ComponentKind::Capacitor, q(10e-6, "F")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let wires = vec![
            wire("c1", TerminalSide::B, "c2", TerminalSide::A),
            wire("c2", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "c1", TerminalSide::A),
        ];
        assert_eq!(
            solve_series_dc_steady_state(&components, &wires),
            Err(CircuitError::MultipleCapacitors),
        );
    }

    #[test]
    fn an_ac_source_in_a_dc_steady_state_loop_is_diagnosed_not_treated_as_dc() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("c1", ComponentKind::Capacitor, q(10e-6, "F")),
            ac_source("v1", 5.0, 60.0),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "c1", TerminalSide::A),
            wire("c1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert_eq!(
            solve_series_dc_steady_state(&components, &wires),
            Err(CircuitError::AcSource),
        );
    }

    #[test]
    fn overflowing_current_in_dc_steady_state_is_diagnosed_instead_of_shown_as_infinity() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1e-200, "Ω")),
            comp("l1", ComponentKind::Inductor, q(10e-3, "H")),
            comp("v1", ComponentKind::Source, q(1e200, "V")),
        ];
        let wires = vec![
            wire("r1", TerminalSide::B, "l1", TerminalSide::A),
            wire("l1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        assert_eq!(
            solve_series_dc_steady_state(&components, &wires),
            Err(CircuitError::Overflow),
        );
    }

    #[test]
    fn a_wire_to_a_component_outside_the_list_never_changes_the_dc_steady_state_solution() {
        let components = vec![
            comp("r1", ComponentKind::Resistor, q(1000.0, "Ω")),
            comp("c1", ComponentKind::Capacitor, q(10e-6, "F")),
            comp("v1", ComponentKind::Source, q(5.0, "V")),
        ];
        let base_wires = vec![
            wire("r1", TerminalSide::B, "c1", TerminalSide::A),
            wire("c1", TerminalSide::B, "v1", TerminalSide::A),
            wire("v1", TerminalSide::B, "r1", TerminalSide::A),
        ];
        let baseline =
            solve_series_dc_steady_state(&components, &base_wires).expect("lazo válido");

        let mut with_ground = base_wires.clone();
        with_ground.push(wire("r1", TerminalSide::B, "gnd1", TerminalSide::A));
        let with_ground_sol = solve_series_dc_steady_state(&components, &with_ground)
            .expect("la tierra no abre el circuito");

        assert_eq!(baseline, with_ground_sol);
    }
}
