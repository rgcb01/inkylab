//! Análisis nodal modificado (MNA) — décima-quinta porción de M13
//! (ADR-0014 §Décima-quinta porción). Resuelve las topologías que los
//! solvers serie (`solve_series`, `solve_series_ac`,
//! `solve_series_dc_steady_state`) diagnostican como fuera de alcance:
//! ramas en paralelo y más de una fuente.
//!
//! Formulación (estándar, p. ej. Ho/Ruehli/Brennan 1975): incógnitas =
//! tensiones de nodo (un nodo de referencia, tensión 0) + una corriente
//! por cada elemento de "rama" (fuente de tensión, o pieza pasiva de
//! impedancia nula: resistencia de 0 Ω, inductor en DC o con `L = 0`).
//! Toda otra pieza pasiva aporta su admitancia `Y = 1/Z`. El sistema
//! complejo resultante se resuelve con eliminación gaussiana con pivoteo
//! parcial y equilibrado de filas — un método directo (sin iteraciones,
//! por lo tanto sin criterio de convergencia), determinista, cuyo estado
//! final se verifica explícitamente: pivote nulo (matriz singular) o
//! residuo relativo mayor que `RESIDUAL_TOLERANCE` son
//! `CircuitError::Indeterminate`, nunca un número mostrado como si fuera
//! confiable (scientific-computing).
//!
//! Este solver lineal es deliberadamente mínimo y privado: la
//! infraestructura general de sistemas de ecuaciones es M15, que podrá
//! reemplazarlo sin cambiar el contrato de `solve_nodal`.
//!
//! Convenciones de signo (documentadas en ADR-0014):
//! - Fuente (DC o AC): el terminal `a` es el polo + (la placa larga del
//!   símbolo DC); su corriente es la que ENTREGA al circuito saliendo por
//!   `a`. En DC puede ser negativa: la fuente está absorbiendo energía.
//! - Pieza pasiva en DC: magnitud de corriente y de caída (en un pasivo
//!   la corriente siempre va del potencial mayor al menor; mismo formato
//!   que muestran los solvers serie).
//! - Pieza pasiva en AC: fasor de la corriente de `a` a `b` y de la caída
//!   `V_a − V_b`, relativo a la fase de referencia (0°) de las fuentes.
//! - AC: todas las fuentes AC tienen fase 0° (el producto no tiene campo
//!   de fase todavía) y deben compartir la misma frecuencia; mezclar
//!   fuentes DC y AC necesitaría superposición — diagnóstico explícito.

use super::{
    AcComponentSolution, CircuitError, Complex, ComponentKind, ComponentSolution, PhasorQuantity,
    SeriesComponent, SeriesWire, Terminal2, TerminalSide, UnionFind,
};
use crate::units::Quantity;
use std::collections::{HashMap, HashSet};

/// Residuo relativo máximo aceptado `‖A·x − b‖∞ / (‖A‖∞·‖x‖∞ + ‖b‖∞)`.
/// Para circuitos bien planteados la eliminación gaussiana con pivoteo
/// parcial da residuos del orden de `n·ε ≈ 1e-15`; seis órdenes de margen
/// sin aceptar nunca un sistema numéricamente sin sentido.
const RESIDUAL_TOLERANCE: f64 = 1e-9;

/// Pivote mínimo, relativo a 1 tras equilibrar cada fila por su entrada
/// de mayor magnitud. Un sistema singular de verdad (dos fuentes en
/// paralelo, un nodo aislado por capacitores en DC) da pivotes de orden
/// `ε` por redondeo, no exactamente cero.
const PIVOT_TOLERANCE: f64 = 1e-13;

/// Resultado de un circuito DC resuelto por análisis nodal — una entrada
/// por componente, en el mismo orden de entrada. A diferencia de
/// `CircuitSolution` no hay "corriente del lazo": con ramas en paralelo
/// cada componente tiene la suya.
#[derive(Debug, Clone, PartialEq)]
pub struct NodalDcSolution {
    pub components: Vec<(String, ComponentSolution)>,
}

/// Mismo rol que `NodalDcSolution`, en el dominio de la frecuencia.
#[derive(Debug, Clone, PartialEq)]
pub struct NodalAcSolution {
    pub components: Vec<(String, AcComponentSolution)>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum NodalSolution {
    Dc(NodalDcSolution),
    Ac(NodalAcSolution),
}

impl Complex {
    fn sub(&self, other: Complex) -> Complex {
        Complex::new(self.re - other.re, self.im - other.im)
    }

    fn scale(&self, k: f64) -> Complex {
        Complex::new(self.re * k, self.im * k)
    }

    fn is_finite(&self) -> bool {
        self.re.is_finite() && self.im.is_finite()
    }
}

/// Resuelve `a · x = b` (denso, complejo). `Err(())` si la matriz es
/// singular o el residuo final no pasa `RESIDUAL_TOLERANCE`.
fn solve_dense(a: &[Vec<Complex>], b: &[Complex]) -> Result<Vec<Complex>, ()> {
    let n = b.len();
    if n == 0 {
        return Ok(Vec::new());
    }
    // Equilibrado de filas: cada ecuación (KCL de un nodo, o restricción
    // de una fuente) queda con su mayor coeficiente en magnitud 1, para
    // que el umbral de pivote no dependa de si los valores son de mΩ o de
    // MΩ.
    let mut m: Vec<Vec<Complex>> = a.to_vec();
    let mut rhs: Vec<Complex> = b.to_vec();
    for i in 0..n {
        let row_max = m[i].iter().map(Complex::magnitude).fold(0.0, f64::max);
        if row_max == 0.0 {
            return Err(());
        }
        let k = 1.0 / row_max;
        for v in m[i].iter_mut() {
            *v = v.scale(k);
        }
        rhs[i] = rhs[i].scale(k);
    }

    for col in 0..n {
        let (pivot_row, pivot_mag) =
            (col..n)
                .map(|r| (r, m[r][col].magnitude()))
                .fold(
                    (col, -1.0),
                    |best, cur| if cur.1 > best.1 { cur } else { best },
                );
        if pivot_mag.is_nan() || pivot_mag <= PIVOT_TOLERANCE {
            return Err(());
        }
        m.swap(col, pivot_row);
        rhs.swap(col, pivot_row);
        let pivot_row_values = m[col].clone();
        let pivot = pivot_row_values[col];
        for r in (col + 1)..n {
            if m[r][col].magnitude() == 0.0 {
                continue;
            }
            let factor = m[r][col].div(pivot);
            for (cell, &p) in m[r][col..].iter_mut().zip(&pivot_row_values[col..]) {
                *cell = cell.sub(factor.mul(p));
            }
            let delta = factor.mul(rhs[col]);
            rhs[r] = rhs[r].sub(delta);
        }
    }

    let mut x = vec![Complex::new(0.0, 0.0); n];
    for i in (0..n).rev() {
        let mut acc = rhs[i];
        for j in (i + 1)..n {
            acc = acc.sub(m[i][j].mul(x[j]));
        }
        x[i] = acc.div(m[i][i]);
        if !x[i].is_finite() {
            return Err(());
        }
    }

    // Verificación cruzada contra el sistema ORIGINAL (sin equilibrar):
    // nunca se confía en el resultado de la eliminación sin medirlo.
    let norm = |v: &[Complex]| v.iter().map(Complex::magnitude).fold(0.0, f64::max);
    let a_norm = a
        .iter()
        .map(|row| row.iter().map(Complex::magnitude).sum::<f64>())
        .fold(0.0, f64::max);
    let mut residual = 0.0_f64;
    for i in 0..n {
        let mut acc = Complex::new(0.0, 0.0);
        for j in 0..n {
            acc = acc.add(a[i][j].mul(x[j]));
        }
        residual = residual.max(acc.sub(b[i]).magnitude());
    }
    let scale = a_norm * norm(&x) + norm(b);
    if scale > 0.0 && residual / scale > RESIDUAL_TOLERANCE {
        return Err(());
    }
    Ok(x)
}

/// Cómo entra una pieza al sistema MNA.
#[derive(Debug, Clone, Copy)]
enum Stamp {
    /// Admitancia `Y` entre sus dos nodos.
    Admittance(Complex),
    /// Rama con corriente propia como incógnita y restricción
    /// `V_a − V_b = e` (fuente, o pasivo de impedancia nula con `e = 0`).
    Branch(Complex),
    /// Circuito abierto (capacitor en DC): no aporta nada; su caída se lee
    /// de las tensiones de nodo.
    Open,
}

fn check_value(
    c: &SeriesComponent,
    expected: crate::units::Dim,
    symbol: &'static str,
) -> Result<f64, CircuitError> {
    match &c.value {
        Err(msg) => Err(CircuitError::InvalidComponent(c.label.clone(), msg.clone())),
        Ok(q) if q.dim != expected => Err(CircuitError::IncompatibleUnit(c.label.clone(), symbol)),
        Ok(q) => Ok(q.value),
    }
}

/// Resuelve un circuito de topología general (ramas en paralelo, varias
/// fuentes) por análisis nodal modificado. Mismo contrato de entrada que
/// los solvers serie. Ver el doc del módulo para el método y las
/// convenciones de signo.
///
/// Precondiciones de topología, iguales a las de los solvers serie para
/// que un esquemático incompleto nunca dé un número: toda terminal
/// conectada (`Open` si no), todo el circuito una sola pieza conexa
/// (`Open`), ningún componente puenteado por un cable (`Short`).
pub fn solve_nodal(
    components: &[SeriesComponent],
    wires: &[SeriesWire],
) -> Result<NodalSolution, CircuitError> {
    let dc_sources = components
        .iter()
        .filter(|c| c.kind == ComponentKind::Source)
        .count();
    let ac_sources: Vec<&SeriesComponent> = components
        .iter()
        .filter(|c| c.kind == ComponentKind::AcSource)
        .collect();
    if dc_sources == 0 && ac_sources.is_empty() {
        return Err(CircuitError::NoSource);
    }
    if dc_sources > 0 && !ac_sources.is_empty() {
        return Err(CircuitError::MixedSourceTypes);
    }
    let is_ac = !ac_sources.is_empty();

    let ohm_dim = crate::units::unit("Ω").expect("Ω registrada").dim;
    let volt_dim = crate::units::unit("V").expect("V registrada").dim;
    let farad_dim = crate::units::unit("F").expect("F registrada").dim;
    let henry_dim = crate::units::unit("H").expect("H registrada").dim;
    let hz_dim = crate::units::unit("Hz").expect("Hz registrada").dim;
    let amp_dim = volt_dim
        .per(ohm_dim)
        .expect("V/Ω siempre da una dimensión válida");

    // Frecuencia común de todas las fuentes AC.
    let mut omega: Option<f64> = None;
    if is_ac {
        let mut frequency: Option<f64> = None;
        for s in &ac_sources {
            let f = match s.frequency.as_ref() {
                None => return Err(CircuitError::UndefinedComponent),
                Some(Err(msg)) => {
                    return Err(CircuitError::InvalidComponent(s.label.clone(), msg.clone()))
                }
                Some(Ok(q)) => {
                    if q.dim != hz_dim {
                        return Err(CircuitError::IncompatibleUnit(s.label.clone(), "Hz"));
                    }
                    if q.value <= 0.0 {
                        return Err(CircuitError::NonPositiveFrequency(s.label.clone()));
                    }
                    q.value
                }
            };
            match frequency {
                None => frequency = Some(f),
                // Igualdad con tolerancia relativa explícita: dos campos
                // "60 Hz" evaluados por el mismo motor dan el mismo `f64`,
                // pero "1/(2π·…)" contra un literal puede diferir en el
                // último bit sin que el usuario haya pedido dos
                // frecuencias distintas.
                Some(prev) if ((prev - f).abs() / prev.max(f)) > 1e-12 => {
                    return Err(CircuitError::MixedFrequencies)
                }
                Some(_) => {}
            }
        }
        omega = frequency.map(|f| 2.0 * std::f64::consts::PI * f);
    }

    // Valor de cada pieza y su forma de entrar al sistema.
    let mut stamps: Vec<Stamp> = Vec::with_capacity(components.len());
    for c in components {
        let stamp = match c.kind {
            ComponentKind::Source => {
                Stamp::Branch(Complex::new(check_value(c, volt_dim, "V")?, 0.0))
            }
            ComponentKind::AcSource => {
                Stamp::Branch(Complex::from_polar(check_value(c, volt_dim, "V")?, 0.0))
            }
            ComponentKind::Resistor => {
                let r = check_value(c, ohm_dim, "Ω")?;
                if r < 0.0 {
                    return Err(CircuitError::NegativeResistance(c.label.clone()));
                }
                if r == 0.0 {
                    Stamp::Branch(Complex::new(0.0, 0.0))
                } else {
                    Stamp::Admittance(Complex::new(1.0 / r, 0.0))
                }
            }
            ComponentKind::Inductor => {
                let l = check_value(c, henry_dim, "H")?;
                if l < 0.0 {
                    return Err(CircuitError::NegativeInductance(c.label.clone()));
                }
                match omega {
                    // DC en estado estable, o `L = 0`: cable ideal.
                    None => Stamp::Branch(Complex::new(0.0, 0.0)),
                    Some(_) if l == 0.0 => Stamp::Branch(Complex::new(0.0, 0.0)),
                    // Y = 1/(jωL) = −j/(ωL)
                    Some(w) => Stamp::Admittance(Complex::new(0.0, -1.0 / (w * l))),
                }
            }
            ComponentKind::Capacitor => {
                let cap = check_value(c, farad_dim, "F")?;
                if cap <= 0.0 {
                    return Err(CircuitError::NonPositiveCapacitance(c.label.clone()));
                }
                match omega {
                    // DC en estado estable: bloquea por completo.
                    None => Stamp::Open,
                    // Y = jωC
                    Some(w) => Stamp::Admittance(Complex::new(0.0, w * cap)),
                }
            }
        };
        stamps.push(stamp);
    }

    // Nodos eléctricos (mismo union-find que los solvers serie).
    let key = |id: &str, side: TerminalSide| Terminal2 {
        component_id: id.to_string(),
        terminal: side,
    };
    let mut uf = UnionFind::new(
        components
            .iter()
            .flat_map(|c| [key(&c.id, TerminalSide::A), key(&c.id, TerminalSide::B)]),
    );
    for w in wires {
        uf.union(&w.from, &w.to);
    }
    let mut node_of: Vec<(usize, usize)> = Vec::with_capacity(components.len());
    let mut index: HashMap<Terminal2, usize> = HashMap::new();
    let mut degree: Vec<usize> = Vec::new();
    for c in components {
        let mut pair = [0usize; 2];
        for (slot, side) in [TerminalSide::A, TerminalSide::B].into_iter().enumerate() {
            let root = uf.find(&key(&c.id, side));
            let next = index.len();
            let n = *index.entry(root).or_insert(next);
            if n == degree.len() {
                degree.push(0);
            }
            degree[n] += 1;
            pair[slot] = n;
        }
        if pair[0] == pair[1] {
            return Err(CircuitError::Short);
        }
        node_of.push((pair[0], pair[1]));
    }
    if degree.iter().any(|&d| d < 2) {
        return Err(CircuitError::Open);
    }
    // Conexidad: un recorrido desde el nodo 0 debe alcanzar todos.
    let node_count = degree.len();
    let mut adjacency: Vec<Vec<usize>> = vec![Vec::new(); node_count];
    for &(a, b) in &node_of {
        adjacency[a].push(b);
        adjacency[b].push(a);
    }
    let mut seen: HashSet<usize> = HashSet::new();
    let mut stack = vec![0usize];
    while let Some(n) = stack.pop() {
        if seen.insert(n) {
            stack.extend(adjacency[n].iter().copied().filter(|m| !seen.contains(m)));
        }
    }
    if seen.len() != node_count {
        return Err(CircuitError::Open);
    }

    // Sistema MNA. Nodo de referencia: el terminal `b` de la primera
    // fuente (cualquiera serviría: solo se muestran diferencias de
    // tensión, nunca potenciales absolutos).
    let first_source = components
        .iter()
        .position(|c| matches!(c.kind, ComponentKind::Source | ComponentKind::AcSource))
        .expect("ya se validó que hay al menos una fuente");
    let reference = node_of[first_source].1;
    let voltage_index = |n: usize| -> Option<usize> {
        match n.cmp(&reference) {
            std::cmp::Ordering::Less => Some(n),
            std::cmp::Ordering::Equal => None,
            std::cmp::Ordering::Greater => Some(n - 1),
        }
    };
    let voltage_unknowns = node_count - 1;
    let mut branch_index: Vec<Option<usize>> = vec![None; components.len()];
    let mut branches = 0usize;
    for (i, s) in stamps.iter().enumerate() {
        if matches!(s, Stamp::Branch(_)) {
            branch_index[i] = Some(voltage_unknowns + branches);
            branches += 1;
        }
    }
    let size = voltage_unknowns + branches;
    let zero = Complex::new(0.0, 0.0);
    let one = Complex::new(1.0, 0.0);
    let mut a = vec![vec![zero; size]; size];
    let mut rhs = vec![zero; size];
    for (i, s) in stamps.iter().enumerate() {
        let (na, nb) = node_of[i];
        let (va, vb) = (voltage_index(na), voltage_index(nb));
        match *s {
            Stamp::Admittance(y) => {
                if let Some(p) = va {
                    a[p][p] = a[p][p].add(y);
                }
                if let Some(q) = vb {
                    a[q][q] = a[q][q].add(y);
                }
                if let (Some(p), Some(q)) = (va, vb) {
                    a[p][q] = a[p][q].sub(y);
                    a[q][p] = a[q][p].sub(y);
                }
            }
            Stamp::Branch(e) => {
                let k = branch_index[i].expect("rama indexada arriba");
                // Corriente de rama `i_k`, de `a` hacia `b` por dentro de
                // la pieza: sale de `a` (KCL +1), entra a `b` (−1).
                if let Some(p) = va {
                    a[p][k] = a[p][k].add(one);
                    a[k][p] = a[k][p].add(one);
                }
                if let Some(q) = vb {
                    a[q][k] = a[q][k].sub(one);
                    a[k][q] = a[k][q].sub(one);
                }
                rhs[k] = e;
            }
            Stamp::Open => {}
        }
    }

    let x = solve_dense(&a, &rhs).map_err(|()| CircuitError::Indeterminate)?;
    let potential = |n: usize| voltage_index(n).map(|i| x[i]).unwrap_or(zero);

    // Corriente de `a` a `b` por dentro de cada pieza, y caída `V_a − V_b`.
    let mut per_component: Vec<(Complex, Complex)> = Vec::with_capacity(components.len());
    for (i, s) in stamps.iter().enumerate() {
        let (na, nb) = node_of[i];
        let drop = potential(na).sub(potential(nb));
        let current = match *s {
            Stamp::Admittance(y) => y.mul(drop),
            Stamp::Branch(_) => x[branch_index[i].expect("rama indexada arriba")],
            Stamp::Open => zero,
        };
        if !current.is_finite() || !drop.is_finite() {
            return Err(CircuitError::Overflow);
        }
        per_component.push((current, drop));
    }

    let is_source = |k: ComponentKind| matches!(k, ComponentKind::Source | ComponentKind::AcSource);
    if is_ac {
        let phasor = |z: Complex, dim| PhasorQuantity {
            magnitude: z.magnitude(),
            phase_deg: z.phase().to_degrees(),
            dim,
        };
        let solved = components
            .iter()
            .zip(per_component)
            .map(|(c, (current, drop))| {
                let sol = if is_source(c.kind) {
                    // Entregada por `a`: opuesta a la de rama.
                    AcComponentSolution {
                        current: phasor(current.scale(-1.0), amp_dim),
                        voltage_drop: None,
                    }
                } else {
                    AcComponentSolution {
                        current: phasor(current, amp_dim),
                        voltage_drop: Some(phasor(drop, volt_dim)),
                    }
                };
                (c.id.clone(), sol)
            })
            .collect();
        Ok(NodalSolution::Ac(NodalAcSolution { components: solved }))
    } else {
        // DC: parte imaginaria idénticamente nula (todo coeficiente es
        // real), se descarta sin pérdida.
        let solved = components
            .iter()
            .zip(per_component)
            .map(|(c, (current, drop))| {
                let sol = if is_source(c.kind) {
                    ComponentSolution {
                        current: Quantity {
                            value: -current.re,
                            dim: amp_dim,
                        },
                        voltage_drop: None,
                    }
                } else {
                    ComponentSolution {
                        current: Quantity {
                            value: current.re.abs(),
                            dim: amp_dim,
                        },
                        voltage_drop: Some(Quantity {
                            value: drop.re.abs(),
                            dim: volt_dim,
                        }),
                    }
                };
                (c.id.clone(), sol)
            })
            .collect();
        Ok(NodalSolution::Dc(NodalDcSolution { components: solved }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::units::unit;
    use ComponentKind::*;
    use TerminalSide::{A, B};

    fn q(value: f64, symbol: &str) -> Quantity {
        Quantity {
            value,
            dim: unit(symbol).unwrap().dim,
        }
    }
    fn comp(id: &str, kind: ComponentKind, value: f64) -> SeriesComponent {
        let symbol = match kind {
            Resistor => "Ω",
            Source | AcSource => "V",
            Capacitor => "F",
            Inductor => "H",
        };
        SeriesComponent {
            id: id.into(),
            kind,
            value: Ok(q(value, symbol)),
            label: id.into(),
            frequency: None,
        }
    }
    fn ac(id: &str, amplitude: f64, freq: f64) -> SeriesComponent {
        SeriesComponent {
            frequency: Some(Ok(q(freq, "Hz"))),
            ..comp(id, AcSource, amplitude)
        }
    }
    fn wire(f: &str, ft: TerminalSide, t: &str, tt: TerminalSide) -> SeriesWire {
        SeriesWire {
            from: Terminal2 {
                component_id: f.into(),
                terminal: ft,
            },
            to: Terminal2 {
                component_id: t.into(),
                terminal: tt,
            },
        }
    }
    fn dc(sol: &NodalSolution) -> &NodalDcSolution {
        match sol {
            NodalSolution::Dc(s) => s,
            NodalSolution::Ac(_) => panic!("se esperaba DC"),
        }
    }
    fn acs(sol: &NodalSolution) -> &NodalAcSolution {
        match sol {
            NodalSolution::Ac(s) => s,
            NodalSolution::Dc(_) => panic!("se esperaba AC"),
        }
    }
    fn get<'a>(s: &'a NodalDcSolution, id: &str) -> &'a ComponentSolution {
        &s.components.iter().find(|(i, _)| i == id).unwrap().1
    }
    fn get_ac<'a>(s: &'a NodalAcSolution, id: &str) -> &'a AcComponentSolution {
        &s.components.iter().find(|(i, _)| i == id).unwrap().1
    }
    fn close(actual: f64, expected: f64) {
        let tol = 1e-9 * expected.abs().max(1e-12);
        assert!((actual - expected).abs() <= tol, "{actual} ≠ {expected}");
    }

    /// Fuente `v1` con `a` (+) en el nodo "top" y `b` en "gnd"; cada
    /// pasivo listado va de "top" a "gnd" (en paralelo con la fuente).
    fn parallel_across_source(
        v: f64,
        passives: &[(&str, ComponentKind, f64)],
    ) -> (Vec<SeriesComponent>, Vec<SeriesWire>) {
        let mut components = vec![comp("v1", Source, v)];
        let mut wires = Vec::new();
        for (id, kind, value) in passives {
            components.push(comp(id, *kind, *value));
            wires.push(wire("v1", A, id, A));
            wires.push(wire("v1", B, id, B));
        }
        (components, wires)
    }

    #[test]
    fn two_resistors_in_parallel_split_current_by_conductance() {
        // 10 V sobre 1 kΩ ‖ 2 kΩ: 10 mA + 5 mA = 15 mA entregados.
        let (components, wires) =
            parallel_across_source(10.0, &[("r1", Resistor, 1000.0), ("r2", Resistor, 2000.0)]);
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        close(get(s, "r1").current.value, 0.010);
        close(get(s, "r2").current.value, 0.005);
        close(get(s, "v1").current.value, 0.015);
        close(get(s, "r1").voltage_drop.unwrap().value, 10.0);
        close(get(s, "r2").voltage_drop.unwrap().value, 10.0);
        assert_eq!(get(s, "v1").voltage_drop, None);
    }

    #[test]
    fn loaded_voltage_divider() {
        // 12 V — R1 1 kΩ — nodo m — (R2 2 kΩ ‖ R3 2 kΩ = 1 kΩ) — retorno.
        // V_m = 6 V; I_R1 = 6 mA; I_R2 = I_R3 = 3 mA.
        let components = vec![
            comp("v1", Source, 12.0),
            comp("r1", Resistor, 1000.0),
            comp("r2", Resistor, 2000.0),
            comp("r3", Resistor, 2000.0),
        ];
        let wires = vec![
            wire("v1", A, "r1", A),
            wire("r1", B, "r2", A),
            wire("r1", B, "r3", A),
            wire("r2", B, "v1", B),
            wire("r3", B, "v1", B),
        ];
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        close(get(s, "r1").current.value, 0.006);
        close(get(s, "r2").current.value, 0.003);
        close(get(s, "r3").current.value, 0.003);
        close(get(s, "r1").voltage_drop.unwrap().value, 6.0);
        close(get(s, "r2").voltage_drop.unwrap().value, 6.0);
        close(get(s, "v1").current.value, 0.006);
    }

    #[test]
    fn two_sources_superpose_and_one_can_absorb() {
        // V1 = 10 V — R1 — m — R2 — V2 = 2 V, R3 de m a tierra; 1 kΩ cada
        // una. Nodal en m: (10−Vm) + (2−Vm) = Vm → Vm = 4 V.
        // I_R1 = 6 mA, I_R2 = 2 mA (de m hacia V2), I_R3 = 4 mA.
        // V1 entrega 6 mA; V2 entrega −2 mA (absorbe).
        let components = vec![
            comp("v1", Source, 10.0),
            comp("v2", Source, 2.0),
            comp("r1", Resistor, 1000.0),
            comp("r2", Resistor, 1000.0),
            comp("r3", Resistor, 1000.0),
        ];
        let wires = vec![
            wire("v1", A, "r1", A),
            wire("r1", B, "r3", A),
            wire("r3", A, "r2", A),
            wire("r2", B, "v2", A),
            wire("v2", B, "r3", B),
            wire("r3", B, "v1", B),
        ];
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        close(get(s, "r1").current.value, 0.006);
        close(get(s, "r2").current.value, 0.002);
        close(get(s, "r3").current.value, 0.004);
        close(get(s, "r3").voltage_drop.unwrap().value, 4.0);
        close(get(s, "v1").current.value, 0.006);
        close(get(s, "v2").current.value, -0.002);
    }

    #[test]
    fn series_sources_add_or_subtract_by_polarity() {
        // Aditivas: V1(5) + V2(3) en serie con 1 kΩ → 8 mA.
        let components = vec![
            comp("v1", Source, 5.0),
            comp("v2", Source, 3.0),
            comp("r", Resistor, 1000.0),
        ];
        let aiding = vec![
            wire("v1", A, "v2", B),
            wire("v2", A, "r", A),
            wire("r", B, "v1", B),
        ];
        let s = solve_nodal(&components, &aiding).unwrap();
        close(get(dc(&s), "r").current.value, 0.008);
        // Opuestas (v2 invertida): 5 − 3 = 2 V → 2 mA; v2 absorbe.
        let opposing = vec![
            wire("v1", A, "v2", A),
            wire("v2", B, "r", A),
            wire("r", B, "v1", B),
        ];
        let s = solve_nodal(&components, &opposing).unwrap();
        close(get(dc(&s), "r").current.value, 0.002);
        close(get(dc(&s), "v1").current.value, 0.002);
        close(get(dc(&s), "v2").current.value, -0.002);
    }

    #[test]
    fn balanced_wheatstone_bridge_carries_no_current_in_the_middle() {
        // Puente con R1/R2 = R3/R4: la del medio (r5) lleva 0 exacto.
        let components = vec![
            comp("v1", Source, 10.0),
            comp("r1", Resistor, 1000.0),
            comp("r2", Resistor, 2000.0),
            comp("r3", Resistor, 500.0),
            comp("r4", Resistor, 1000.0),
            comp("r5", Resistor, 4700.0),
        ];
        let wires = vec![
            wire("v1", A, "r1", A),
            wire("v1", A, "r3", A),
            wire("r1", B, "r2", A),
            wire("r3", B, "r4", A),
            wire("r2", B, "v1", B),
            wire("r4", B, "v1", B),
            wire("r1", B, "r5", A),
            wire("r5", B, "r3", B),
        ];
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        assert!(get(s, "r5").current.value < 1e-15);
        // Rama izquierda 10 V / 3 kΩ, derecha 10 V / 1.5 kΩ.
        close(get(s, "r1").current.value, 10.0 / 3000.0);
        close(get(s, "r3").current.value, 10.0 / 1500.0);
        close(get(s, "v1").current.value, 10.0 / 3000.0 + 10.0 / 1500.0);
    }

    #[test]
    fn kirchhoff_current_law_holds_at_every_node_of_a_ladder() {
        // Escalera de 6 peldaños, valores no "redondos": la suma de
        // corrientes entregadas por la fuente debe igualar la del primer
        // resistor serie, y la caída total serie+último peldaño = 24 V.
        let mut components = vec![comp("v1", Source, 24.0)];
        let mut wires = Vec::new();
        let mut prev = ("v1".to_string(), A);
        for k in 0..6 {
            let series = format!("s{k}");
            let shunt = format!("p{k}");
            components.push(comp(&series, Resistor, 330.0 + 17.0 * k as f64));
            components.push(comp(&shunt, Resistor, 4700.0 - 123.0 * k as f64));
            wires.push(wire(&prev.0, prev.1, &series, A));
            wires.push(wire(&series, B, &shunt, A));
            wires.push(wire(&shunt, B, "v1", B));
            prev = (series, B);
        }
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        close(get(s, "v1").current.value, get(s, "s0").current.value);
        for k in 0..5 {
            // KCL en el nodo tras s_k: I(s_k) = I(p_k) + I(s_{k+1}).
            let lhs = get(s, &format!("s{k}")).current.value;
            let rhs = get(s, &format!("p{k}")).current.value
                + get(s, &format!("s{}", k + 1)).current.value;
            close(lhs, rhs);
        }
        // KCL en el último nodo: todo lo que entra por s5 baja por p5.
        close(get(s, "s5").current.value, get(s, "p5").current.value);
        // KVL: caídas serie + último peldaño = tensión de la fuente.
        let kvl: f64 = (0..6)
            .map(|k| get(s, &format!("s{k}")).voltage_drop.unwrap().value)
            .sum::<f64>()
            + get(s, "p5").voltage_drop.unwrap().value;
        close(kvl, 24.0);
    }

    #[test]
    fn single_loop_agrees_with_the_series_solver() {
        // Verificación cruzada entre dos métodos independientes.
        let components = vec![
            comp("r1", Resistor, 1000.0),
            comp("r2", Resistor, 2200.0),
            comp("v1", Source, 9.0),
        ];
        let wires = vec![
            wire("r1", B, "r2", A),
            wire("r2", B, "v1", B),
            wire("v1", A, "r1", A),
        ];
        let series = super::super::solve_series(&components, &wires).unwrap();
        let nodal = solve_nodal(&components, &wires).unwrap();
        for (id, s) in &series.components {
            let n = get(dc(&nodal), id);
            close(n.current.value, s.current.value);
            if let Some(v) = s.voltage_drop {
                close(n.voltage_drop.unwrap().value, v.value);
            }
        }
    }

    #[test]
    fn dc_inductor_in_parallel_shorts_its_neighbour() {
        // 10 V — R1 1 kΩ — (L ‖ R2): L es cable ideal, R2 queda en 0 V.
        let components = vec![
            comp("v1", Source, 10.0),
            comp("r1", Resistor, 1000.0),
            comp("l1", Inductor, 0.01),
            comp("r2", Resistor, 1000.0),
        ];
        let wires = vec![
            wire("v1", A, "r1", A),
            wire("r1", B, "l1", A),
            wire("r1", B, "r2", A),
            wire("l1", B, "v1", B),
            wire("r2", B, "v1", B),
        ];
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        close(get(s, "r1").current.value, 0.010);
        close(get(s, "l1").current.value, 0.010);
        assert!(get(s, "r2").current.value < 1e-15);
        assert!(get(s, "r2").voltage_drop.unwrap().value < 1e-12);
        assert!(get(s, "l1").voltage_drop.unwrap().value < 1e-12);
    }

    #[test]
    fn dc_capacitor_in_parallel_is_open_and_holds_the_node_voltage() {
        // 10 V — R1 1 kΩ — (C ‖ R2 1 kΩ): C abierto, divisor 5 V.
        let components = vec![
            comp("v1", Source, 10.0),
            comp("r1", Resistor, 1000.0),
            comp("c1", Capacitor, 1e-6),
            comp("r2", Resistor, 1000.0),
        ];
        let wires = vec![
            wire("v1", A, "r1", A),
            wire("r1", B, "c1", A),
            wire("r1", B, "r2", A),
            wire("c1", B, "v1", B),
            wire("r2", B, "v1", B),
        ];
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        close(get(s, "r1").current.value, 0.005);
        assert_eq!(get(s, "c1").current.value, 0.0);
        close(get(s, "c1").voltage_drop.unwrap().value, 5.0);
    }

    #[test]
    fn ac_parallel_rc_has_quadrature_branch_currents() {
        // 10 V ∠0°, ω = 1000 rad/s, R = 1 kΩ, C = 1 µF → X_C = 1 kΩ.
        // I_R = 10 mA ∠0°, I_C = 10 mA ∠90°, total 10√2 mA ∠45°.
        let f = 1000.0 / (2.0 * std::f64::consts::PI);
        let components = vec![
            ac("v1", 10.0, f),
            comp("r1", Resistor, 1000.0),
            comp("c1", Capacitor, 1e-6),
        ];
        let wires = vec![
            wire("v1", A, "r1", A),
            wire("v1", A, "c1", A),
            wire("v1", B, "r1", B),
            wire("v1", B, "c1", B),
        ];
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = acs(&sol);
        close(get_ac(s, "r1").current.magnitude, 0.010);
        assert!(get_ac(s, "r1").current.phase_deg.abs() < 1e-9);
        close(get_ac(s, "c1").current.magnitude, 0.010);
        close(get_ac(s, "c1").current.phase_deg, 90.0);
        close(get_ac(s, "v1").current.magnitude, 0.010 * 2f64.sqrt());
        close(get_ac(s, "v1").current.phase_deg, 45.0);
        close(get_ac(s, "c1").voltage_drop.unwrap().magnitude, 10.0);
    }

    #[test]
    fn ac_parallel_lc_at_resonance_draws_no_source_current() {
        // Tanque LC ideal en resonancia: admitancias opuestas, la fuente
        // no entrega corriente (y cada rama lleva V/X).
        let (l, c): (f64, f64) = (0.1, 1e-6);
        let f = 1.0 / (2.0 * std::f64::consts::PI * (l * c).sqrt());
        let components = vec![
            ac("v1", 5.0, f),
            comp("l1", Inductor, l),
            comp("c1", Capacitor, c),
            comp("r1", Resistor, 100.0),
        ];
        // r1 en serie con el tanque para que el circuito tenga una malla.
        let wires = vec![
            wire("v1", A, "r1", A),
            wire("r1", B, "l1", A),
            wire("r1", B, "c1", A),
            wire("l1", B, "v1", B),
            wire("c1", B, "v1", B),
        ];
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = acs(&sol);
        assert!(get_ac(s, "v1").current.magnitude < 1e-12);
        let x = (l / c).sqrt();
        close(get_ac(s, "l1").current.magnitude, 5.0 / x);
        close(get_ac(s, "c1").current.magnitude, 5.0 / x);
    }

    #[test]
    fn conflicting_parallel_voltage_sources_are_indeterminate() {
        let components = vec![
            comp("v1", Source, 5.0),
            comp("v2", Source, 3.0),
            comp("r", Resistor, 1000.0),
        ];
        let wires = vec![
            wire("v1", A, "v2", A),
            wire("v1", B, "v2", B),
            wire("v1", A, "r", A),
            wire("v1", B, "r", B),
        ];
        assert_eq!(
            solve_nodal(&components, &wires),
            Err(CircuitError::Indeterminate)
        );
        // Iguales en paralelo: la tensión está determinada pero el reparto
        // de corriente entre ellas no — tampoco un número inventado.
        let equal = vec![
            comp("v1", Source, 5.0),
            comp("v2", Source, 5.0),
            comp("r", Resistor, 1000.0),
        ];
        assert_eq!(
            solve_nodal(&equal, &wires),
            Err(CircuitError::Indeterminate)
        );
    }

    #[test]
    fn dc_node_isolated_by_capacitors_is_indeterminate() {
        // Dos capacitores en serie en DC: el nodo entre ellos flota.
        let components = vec![
            comp("v1", Source, 5.0),
            comp("c1", Capacitor, 1e-6),
            comp("c2", Capacitor, 2e-6),
            comp("r1", Resistor, 1000.0),
        ];
        let wires = vec![
            wire("v1", A, "c1", A),
            wire("c1", B, "c2", A),
            wire("c2", B, "v1", B),
            wire("v1", A, "r1", A),
            wire("r1", B, "v1", B),
        ];
        assert_eq!(
            solve_nodal(&components, &wires),
            Err(CircuitError::Indeterminate)
        );
    }

    #[test]
    fn mixing_dc_and_ac_sources_is_diagnosed() {
        let components = vec![
            comp("v1", Source, 5.0),
            ac("v2", 5.0, 50.0),
            comp("r", Resistor, 1000.0),
        ];
        let wires = vec![
            wire("v1", A, "v2", B),
            wire("v2", A, "r", A),
            wire("r", B, "v1", B),
        ];
        assert_eq!(
            solve_nodal(&components, &wires),
            Err(CircuitError::MixedSourceTypes)
        );
    }

    #[test]
    fn ac_sources_at_different_frequencies_are_diagnosed() {
        let components = vec![
            ac("v1", 5.0, 50.0),
            ac("v2", 5.0, 60.0),
            comp("r", Resistor, 1000.0),
        ];
        let wires = vec![
            wire("v1", A, "v2", B),
            wire("v2", A, "r", A),
            wire("r", B, "v1", B),
        ];
        assert_eq!(
            solve_nodal(&components, &wires),
            Err(CircuitError::MixedFrequencies)
        );
        // Misma frecuencia: se resuelve (5 + 5 V en serie / 1 kΩ).
        let same = vec![
            ac("v1", 5.0, 50.0),
            ac("v2", 5.0, 50.0),
            comp("r", Resistor, 1000.0),
        ];
        let sol = solve_nodal(&same, &wires).unwrap();
        close(get_ac(acs(&sol), "r").current.magnitude, 0.010);
    }

    #[test]
    fn topology_preconditions_match_the_series_solvers() {
        // Terminal suelta → abierto, aun con una rama paralela válida.
        let (mut components, mut wires) =
            parallel_across_source(10.0, &[("r1", Resistor, 1000.0), ("r2", Resistor, 1000.0)]);
        components.push(comp("r3", Resistor, 1000.0));
        wires.push(wire("r3", A, "v1", A));
        assert_eq!(solve_nodal(&components, &wires), Err(CircuitError::Open));
        // Dos piezas desconectadas → abierto.
        let (mut components, mut wires) =
            parallel_across_source(10.0, &[("r1", Resistor, 1000.0), ("r2", Resistor, 1000.0)]);
        components.push(comp("ra", Resistor, 1000.0));
        components.push(comp("rb", Resistor, 1000.0));
        wires.push(wire("ra", A, "rb", A));
        wires.push(wire("ra", B, "rb", B));
        assert_eq!(solve_nodal(&components, &wires), Err(CircuitError::Open));
        // Componente puenteado → corto.
        let (components, mut wires) =
            parallel_across_source(10.0, &[("r1", Resistor, 1000.0), ("r2", Resistor, 1000.0)]);
        wires.push(wire("r1", A, "r1", B));
        assert_eq!(solve_nodal(&components, &wires), Err(CircuitError::Short));
        // Sin fuente.
        let components = vec![
            comp("r1", Resistor, 1.0),
            comp("r2", Resistor, 1.0),
            comp("r3", Resistor, 1.0),
        ];
        assert_eq!(solve_nodal(&components, &[]), Err(CircuitError::NoSource));
    }

    #[test]
    fn invalid_values_are_diagnosed_before_solving() {
        let (mut components, wires) =
            parallel_across_source(10.0, &[("r1", Resistor, 1000.0), ("r2", Resistor, 1000.0)]);
        components[1].value = Ok(q(-5.0, "Ω"));
        assert_eq!(
            solve_nodal(&components, &wires),
            Err(CircuitError::NegativeResistance("r1".into()))
        );
        components[1].value = Ok(q(5.0, "V"));
        assert_eq!(
            solve_nodal(&components, &wires),
            Err(CircuitError::IncompatibleUnit("r1".into(), "Ω"))
        );
    }

    #[test]
    fn zero_ohm_resistor_in_parallel_is_an_ideal_wire_not_a_division_by_zero() {
        // 10 V — R1 1 kΩ — (R0 0 Ω ‖ R2 1 kΩ): R0 lleva todo, R2 nada.
        let components = vec![
            comp("v1", Source, 10.0),
            comp("r1", Resistor, 1000.0),
            comp("r0", Resistor, 0.0),
            comp("r2", Resistor, 1000.0),
        ];
        let wires = vec![
            wire("v1", A, "r1", A),
            wire("r1", B, "r0", A),
            wire("r1", B, "r2", A),
            wire("r0", B, "v1", B),
            wire("r2", B, "v1", B),
        ];
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        close(get(s, "r0").current.value, 0.010);
        assert!(get(s, "r2").current.value < 1e-15);
    }

    #[test]
    fn source_shorted_by_a_zero_ohm_branch_is_indeterminate() {
        // Una fuente con un 0 Ω en paralelo: KVL imposible (5 V = 0 V).
        let (components, wires) =
            parallel_across_source(5.0, &[("r0", Resistor, 0.0), ("r1", Resistor, 1000.0)]);
        assert_eq!(
            solve_nodal(&components, &wires),
            Err(CircuitError::Indeterminate)
        );
    }

    #[test]
    fn wide_value_ranges_still_solve_accurately() {
        // 1 mΩ ‖ 10 MΩ sobre 1 V: diez órdenes de magnitud entre ramas.
        let (components, wires) =
            parallel_across_source(1.0, &[("r1", Resistor, 1e-3), ("r2", Resistor, 1e7)]);
        let sol = solve_nodal(&components, &wires).unwrap();
        let s = dc(&sol);
        close(get(s, "r1").current.value, 1000.0);
        close(get(s, "r2").current.value, 1e-7);
    }

    #[test]
    fn dense_solver_rejects_a_singular_matrix() {
        let one = Complex::new(1.0, 0.0);
        let two = Complex::new(2.0, 0.0);
        assert!(solve_dense(&[vec![one, two], vec![two, two.scale(2.0)]], &[one, one]).is_err());
        let x = solve_dense(&[vec![two, one], vec![one, two.scale(1.5)]], &[one, two]).unwrap();
        // 2x + y = 1, x + 3y = 2 → x = 1/5, y = 3/5
        close(x[0].re, 0.2);
        close(x[1].re, 0.6);
    }
}
