//! Estática de un cuerpo rígido en el plano — M14, primera porción
//! (ADR-0015: "cuerpo libre primero", decisión del usuario).
//!
//! Modelo de esta porción: el cuerpo es una barra recta de largo `L` sobre
//! el eje x, con el origen en su extremo izquierdo. Cada carga y cada apoyo
//! se ubican por su distancia `x` desde ese extremo (`0 ≤ x ≤ L`). Las
//! fuerzas pueden tener cualquier dirección en el plano; los pares son
//! perpendiculares al plano. Puntos fuera del eje (`y ≠ 0`) y cargas
//! distribuidas quedan para porciones siguientes.
//!
//! Convenciones (las de cualquier texto de estática): x a la derecha, y
//! hacia arriba, ángulos en grados medidos desde +x en sentido
//! antihorario, momentos positivos en sentido antihorario. Una reacción
//! se reporta con signo respecto de esos ejes: negativa significa que
//! actúa en sentido contrario al eje.
//!
//! Método: las tres ecuaciones de equilibrio `ΣFx = 0`, `ΣFy = 0`,
//! `ΣM_O = 0` (momentos respecto del extremo izquierdo) son lineales en
//! las reacciones desconocidas. Con exactamente tres incógnitas se
//! resuelven con `linalg::solve_dense`. Con menos el cuerpo es un
//! mecanismo; con más, hiperestático (estáticamente indeterminado); con
//! tres pero sistema singular, la vinculación es impropia (reacciones
//! concurrentes o paralelas). Ninguno de esos casos produce un número.

use crate::expression::Lang;
use crate::linalg::{solve_dense, Singular};
use crate::units::{unit, Dim, Quantity};

/// Una magnitud ya evaluada por `sheet::evaluate_sheet`, o el mensaje
/// (ya localizado por el llamador) si su definición falló.
pub type Evaluated = Result<Quantity, String>;

#[derive(Debug, Clone)]
pub enum LoadKind {
    /// Fuerza de magnitud `magnitude` (N) en la dirección `angle_deg`. Una
    /// magnitud negativa invierte el sentido (convención habitual: "F =
    /// −2 kN" a 90° es lo mismo que 2 kN a 270°).
    Force {
        magnitude: Evaluated,
        angle_deg: f64,
    },
    /// Par (N·m), positivo antihorario.
    Couple { moment: Evaluated },
}

#[derive(Debug, Clone)]
pub struct Load {
    pub id: String,
    /// Nombre para los diagnósticos (`F1`, `M1`…), nunca el id interno.
    pub label: String,
    /// Distancia desde el extremo izquierdo (m).
    pub position: Evaluated,
    pub kind: LoadKind,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum SupportKind {
    /// Articulación: reacción en x y en y.
    Pin,
    /// Rodillo: una sola reacción a lo largo de `angle_deg` (90° = vertical,
    /// el rodillo apoyado sobre una superficie horizontal).
    Roller { angle_deg: f64 },
    /// Empotramiento: reacción en x, en y y un momento.
    Fixed,
}

impl SupportKind {
    fn unknowns(&self) -> usize {
        match self {
            SupportKind::Pin => 2,
            SupportKind::Roller { .. } => 1,
            SupportKind::Fixed => 3,
        }
    }
}

#[derive(Debug, Clone)]
pub struct Support {
    pub id: String,
    pub label: String,
    pub position: Evaluated,
    pub kind: SupportKind,
}

#[derive(Debug, Clone)]
pub struct RigidBar {
    pub length: Evaluated,
    pub loads: Vec<Load>,
    pub supports: Vec<Support>,
}

/// Reacción de un apoyo, en componentes respecto de los ejes. Un rodillo
/// también reporta `normal`: el valor con signo a lo largo de su propia
/// dirección (lo que se dimensiona en la práctica).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Reaction {
    pub fx: Quantity,
    pub fy: Quantity,
    /// Solo un empotramiento.
    pub moment: Option<Quantity>,
    /// Solo un rodillo.
    pub normal: Option<Quantity>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct StaticsSolution {
    pub reactions: Vec<(String, Reaction)>,
    /// Desequilibrio que queda al sumar cargas y reacciones calculadas:
    /// `max(|ΣFx|, |ΣFy|)` y `|ΣM_O|`. Parte del reporte de confiabilidad
    /// (SCIENTIFIC_VALIDATION.md): cero salvo redondeo, nunca escondido.
    pub residual_force: Quantity,
    pub residual_moment: Quantity,
}

#[derive(Debug, Clone, PartialEq)]
pub enum StaticsError {
    /// La definición de un valor (`label`) falló; `1` es su mensaje.
    InvalidValue(String, String),
    /// `label` no tiene la dimensión esperada; `1` es la unidad esperada.
    IncompatibleUnit(String, &'static str),
    NonPositiveLength,
    /// `label` queda fuera de la barra (`x < 0` o `x > L`).
    OutsideBody(String),
    /// Ángulo no finito en `label`.
    InvalidAngle(String),
    /// Menos de tres reacciones desconocidas: el cuerpo puede moverse.
    Mechanism {
        unknowns: usize,
    },
    /// Más de tres reacciones desconocidas: la estática no alcanza.
    Hyperstatic {
        unknowns: usize,
    },
    /// Tres incógnitas pero sistema singular: reacciones concurrentes o
    /// paralelas (p. ej. tres rodillos verticales).
    ImproperSupports,
    /// Un resultado no es representable en `f64`.
    Overflow,
}

impl StaticsError {
    pub fn message(&self, lang: Lang) -> String {
        match (lang, self) {
            (Lang::Es, StaticsError::InvalidValue(l, m)) => format!("«{l}»: {m}"),
            (Lang::En, StaticsError::InvalidValue(l, m)) => format!("'{l}': {m}"),
            (Lang::Es, StaticsError::IncompatibleUnit(l, u)) => format!("«{l}» debe estar en {u}"),
            (Lang::En, StaticsError::IncompatibleUnit(l, u)) => format!("'{l}' must be in {u}"),
            (Lang::Es, StaticsError::NonPositiveLength) => {
                "El largo del cuerpo debe ser mayor que cero".into()
            }
            (Lang::En, StaticsError::NonPositiveLength) => {
                "The body length must be greater than zero".into()
            }
            (Lang::Es, StaticsError::OutsideBody(l)) => format!("«{l}» queda fuera del cuerpo"),
            (Lang::En, StaticsError::OutsideBody(l)) => format!("'{l}' is outside the body"),
            (Lang::Es, StaticsError::InvalidAngle(l)) => format!("«{l}»: ángulo inválido"),
            (Lang::En, StaticsError::InvalidAngle(l)) => format!("'{l}': invalid angle"),
            (Lang::Es, StaticsError::Mechanism { unknowns }) => format!(
                "Mecanismo: {unknowns} reacciones desconocidas para 3 ecuaciones de equilibrio; el cuerpo puede moverse"
            ),
            (Lang::En, StaticsError::Mechanism { unknowns }) => format!(
                "Mechanism: {unknowns} unknown reactions for 3 equilibrium equations; the body can move"
            ),
            (Lang::Es, StaticsError::Hyperstatic { unknowns }) => format!(
                "Hiperestático: {unknowns} reacciones desconocidas para 3 ecuaciones de equilibrio; la estática no alcanza"
            ),
            (Lang::En, StaticsError::Hyperstatic { unknowns }) => format!(
                "Statically indeterminate: {unknowns} unknown reactions for 3 equilibrium equations"
            ),
            (Lang::Es, StaticsError::ImproperSupports) => {
                "Vinculación impropia: las reacciones son concurrentes o paralelas".into()
            }
            (Lang::En, StaticsError::ImproperSupports) => {
                "Improper supports: the reactions are concurrent or parallel".into()
            }
            (Lang::Es, StaticsError::Overflow) => {
                "El resultado es demasiado grande para representarse".into()
            }
            (Lang::En, StaticsError::Overflow) => "The result is too large to represent".into(),
        }
    }
}

fn dim_of(symbol: &str) -> Dim {
    unit(symbol).expect("unidad registrada").dim
}

fn moment_dim() -> Dim {
    dim_of("N")
        .times(dim_of("m"))
        .expect("N·m siempre es una dimensión válida")
}

fn checked(
    value: &Evaluated,
    label: &str,
    dim: Dim,
    symbol: &'static str,
) -> Result<f64, StaticsError> {
    match value {
        Err(msg) => Err(StaticsError::InvalidValue(label.to_string(), msg.clone())),
        Ok(q) if q.dim != dim => Err(StaticsError::IncompatibleUnit(label.to_string(), symbol)),
        Ok(q) => Ok(q.value),
    }
}

fn position_in(value: &Evaluated, label: &str, length: f64) -> Result<f64, StaticsError> {
    let x = checked(value, label, dim_of("m"), "m")?;
    if !(0.0..=length).contains(&x) {
        return Err(StaticsError::OutsideBody(label.to_string()));
    }
    Ok(x)
}

fn direction(angle_deg: f64, label: &str) -> Result<(f64, f64), StaticsError> {
    if !angle_deg.is_finite() {
        return Err(StaticsError::InvalidAngle(label.to_string()));
    }
    let rad = angle_deg.to_radians();
    // Ejes exactos: `cos(90°)` en `f64` da 6e-17, no 0 — una fuerza
    // vertical no debe dejar una componente horizontal de redondeo.
    let snap = |v: f64| if v.abs() < 1e-15 { 0.0 } else { v };
    Ok((snap(rad.cos()), snap(rad.sin())))
}

/// Resuelve las reacciones de `bar`. Ver el doc del módulo.
pub fn solve_rigid_bar(bar: &RigidBar) -> Result<StaticsSolution, StaticsError> {
    let length = match &bar.length {
        Err(msg) => return Err(StaticsError::InvalidValue("L".into(), msg.clone())),
        Ok(q) if q.dim != dim_of("m") => {
            return Err(StaticsError::IncompatibleUnit("L".into(), "m"))
        }
        Ok(q) if q.value.is_nan() || q.value <= 0.0 => return Err(StaticsError::NonPositiveLength),
        Ok(q) => q.value,
    };

    // Cargas: suma de fuerzas y momento respecto del origen.
    let (mut fx, mut fy, mut m) = (0.0_f64, 0.0_f64, 0.0_f64);
    for load in &bar.loads {
        let x = position_in(&load.position, &load.label, length)?;
        match &load.kind {
            LoadKind::Force {
                magnitude,
                angle_deg,
            } => {
                let f = checked(magnitude, &load.label, dim_of("N"), "N")?;
                let (c, s) = direction(*angle_deg, &load.label)?;
                fx += f * c;
                fy += f * s;
                m += x * f * s;
            }
            LoadKind::Couple { moment } => {
                m += checked(moment, &load.label, moment_dim(), "N·m")?;
            }
        }
    }

    // Columnas del sistema: una por reacción desconocida.
    struct Column {
        support: usize,
        coeffs: [f64; 3],
    }
    let mut columns: Vec<Column> = Vec::new();
    let mut positions = Vec::with_capacity(bar.supports.len());
    let mut roller_dirs = Vec::with_capacity(bar.supports.len());
    for (i, s) in bar.supports.iter().enumerate() {
        let x = position_in(&s.position, &s.label, length)?;
        positions.push(x);
        let dir = match s.kind {
            SupportKind::Roller { angle_deg } => Some(direction(angle_deg, &s.label)?),
            _ => None,
        };
        roller_dirs.push(dir);
        match s.kind {
            SupportKind::Pin | SupportKind::Fixed => {
                columns.push(Column {
                    support: i,
                    coeffs: [1.0, 0.0, 0.0],
                });
                columns.push(Column {
                    support: i,
                    coeffs: [0.0, 1.0, x],
                });
                if s.kind == SupportKind::Fixed {
                    columns.push(Column {
                        support: i,
                        coeffs: [0.0, 0.0, 1.0],
                    });
                }
            }
            SupportKind::Roller { .. } => {
                let (c, sn) = dir.expect("dirección del rodillo calculada arriba");
                columns.push(Column {
                    support: i,
                    coeffs: [c, sn, x * sn],
                });
            }
        }
    }
    let unknowns: usize = bar.supports.iter().map(|s| s.kind.unknowns()).sum();
    debug_assert_eq!(unknowns, columns.len());
    if unknowns < 3 {
        return Err(StaticsError::Mechanism { unknowns });
    }
    if unknowns > 3 {
        return Err(StaticsError::Hyperstatic { unknowns });
    }

    let a: Vec<Vec<f64>> = (0..3)
        .map(|row| columns.iter().map(|c| c.coeffs[row]).collect())
        .collect();
    let u = solve_dense(&a, &[-fx, -fy, -m]).map_err(|Singular| StaticsError::ImproperSupports)?;
    if u.iter().any(|v| !v.is_finite()) {
        return Err(StaticsError::Overflow);
    }

    let n_dim = dim_of("N");
    let q = |value: f64, dim: Dim| Quantity { value, dim };
    let mut reactions = Vec::with_capacity(bar.supports.len());
    let (mut sum_fx, mut sum_fy, mut sum_m) = (fx, fy, m);
    for (i, s) in bar.supports.iter().enumerate() {
        let mine: Vec<(usize, &Column)> = columns
            .iter()
            .enumerate()
            .filter(|(_, c)| c.support == i)
            .collect();
        let reaction = match s.kind {
            SupportKind::Pin | SupportKind::Fixed => {
                let rx = u[mine[0].0];
                let ry = u[mine[1].0];
                let rm = (s.kind == SupportKind::Fixed).then(|| u[mine[2].0]);
                sum_fx += rx;
                sum_fy += ry;
                sum_m += positions[i] * ry + rm.unwrap_or(0.0);
                Reaction {
                    fx: q(rx, n_dim),
                    fy: q(ry, n_dim),
                    moment: rm.map(|v| q(v, moment_dim())),
                    normal: None,
                }
            }
            SupportKind::Roller { .. } => {
                let n = u[mine[0].0];
                let (c, sn) = roller_dirs[i].expect("dirección del rodillo calculada arriba");
                sum_fx += n * c;
                sum_fy += n * sn;
                sum_m += positions[i] * n * sn;
                Reaction {
                    fx: q(n * c, n_dim),
                    fy: q(n * sn, n_dim),
                    moment: None,
                    normal: Some(q(n, n_dim)),
                }
            }
        };
        reactions.push((s.id.clone(), reaction));
    }

    Ok(StaticsSolution {
        reactions,
        residual_force: q(sum_fx.abs().max(sum_fy.abs()), n_dim),
        residual_moment: q(sum_m.abs(), moment_dim()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn qty(value: f64, symbol: &str) -> Evaluated {
        let u = unit(symbol).unwrap();
        Ok(Quantity {
            value: value * u.value,
            dim: u.dim,
        })
    }
    fn force(id: &str, kn: f64, angle_deg: f64, x: f64) -> Load {
        Load {
            id: id.into(),
            label: id.into(),
            position: qty(x, "m"),
            kind: LoadKind::Force {
                magnitude: qty(kn, "kN"),
                angle_deg,
            },
        }
    }
    fn couple(id: &str, knm: f64, x: f64) -> Load {
        let nm = Quantity {
            value: knm * 1000.0,
            dim: moment_dim(),
        };
        Load {
            id: id.into(),
            label: id.into(),
            position: qty(x, "m"),
            kind: LoadKind::Couple { moment: Ok(nm) },
        }
    }
    fn support(id: &str, kind: SupportKind, x: f64) -> Support {
        Support {
            id: id.into(),
            label: id.into(),
            position: qty(x, "m"),
            kind,
        }
    }
    fn bar(length: f64, loads: Vec<Load>, supports: Vec<Support>) -> RigidBar {
        RigidBar {
            length: qty(length, "m"),
            loads,
            supports,
        }
    }
    fn reaction<'a>(s: &'a StaticsSolution, id: &str) -> &'a Reaction {
        &s.reactions.iter().find(|(i, _)| i == id).unwrap().1
    }
    fn close(actual: f64, expected: f64) {
        assert!(
            (actual - expected).abs() <= 1e-9 * expected.abs().max(1.0),
            "{actual} ≠ {expected}"
        );
    }
    const VERTICAL: SupportKind = SupportKind::Roller { angle_deg: 90.0 };

    #[test]
    fn simply_supported_bar_with_an_off_centre_point_load() {
        // Libro: A_y = P(L−a)/L, B_y = P·a/L. P = 10 kN, L = 4 m, a = 1 m.
        let b = bar(
            4.0,
            vec![force("P", 10.0, 270.0, 1.0)],
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", VERTICAL, 4.0),
            ],
        );
        let s = solve_rigid_bar(&b).unwrap();
        close(reaction(&s, "A").fy.value, 7500.0);
        close(reaction(&s, "B").fy.value, 2500.0);
        assert_eq!(reaction(&s, "A").fx.value, 0.0);
        close(reaction(&s, "B").normal.unwrap().value, 2500.0);
        assert_eq!(reaction(&s, "B").fx.value, 0.0);
        assert!(s.residual_force.value < 1e-9 && s.residual_moment.value < 1e-9);
    }

    #[test]
    fn cantilever_fixed_at_the_left_end() {
        // M_A = P·a antihorario; A_y = P.
        let b = bar(
            3.0,
            vec![force("P", 5.0, -90.0, 3.0)],
            vec![support("A", SupportKind::Fixed, 0.0)],
        );
        let s = solve_rigid_bar(&b).unwrap();
        close(reaction(&s, "A").fy.value, 5000.0);
        close(reaction(&s, "A").moment.unwrap().value, 15000.0);
        assert_eq!(reaction(&s, "A").moment.unwrap().dim, moment_dim());
    }

    #[test]
    fn cantilever_fixed_at_the_right_end_reverses_the_moment() {
        // Empotrado en x = L, carga en x = 0: M_B = −P·L (horario).
        let b = bar(
            2.0,
            vec![force("P", 4.0, 270.0, 0.0)],
            vec![support("B", SupportKind::Fixed, 2.0)],
        );
        let s = solve_rigid_bar(&b).unwrap();
        close(reaction(&s, "B").fy.value, 4000.0);
        close(reaction(&s, "B").moment.unwrap().value, -8000.0);
    }

    #[test]
    fn inclined_force_is_resolved_into_components() {
        // 10 kN a 30° en el centro de una barra de 4 m: F_x = 8.660 kN,
        // F_y = 5 kN hacia arriba. A_x = −8.660, A_y = B_y = −2.5 kN.
        let b = bar(
            4.0,
            vec![force("F", 10.0, 30.0, 2.0)],
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", VERTICAL, 4.0),
            ],
        );
        let s = solve_rigid_bar(&b).unwrap();
        close(
            reaction(&s, "A").fx.value,
            -10000.0 * 30f64.to_radians().cos(),
        );
        close(reaction(&s, "A").fy.value, -2500.0);
        close(reaction(&s, "B").fy.value, -2500.0);
    }

    #[test]
    fn a_couple_gives_the_same_reactions_wherever_it_is_applied() {
        // C = 12 kN·m antihorario en barra de 4 m: B_y = −3, A_y = +3 kN.
        for x in [0.0, 1.3, 4.0] {
            let b = bar(
                4.0,
                vec![couple("C", 12.0, x)],
                vec![
                    support("A", SupportKind::Pin, 0.0),
                    support("B", VERTICAL, 4.0),
                ],
            );
            let s = solve_rigid_bar(&b).unwrap();
            close(reaction(&s, "A").fy.value, 3000.0);
            close(reaction(&s, "B").fy.value, -3000.0);
        }
    }

    #[test]
    fn inclined_roller_reacts_along_its_own_direction() {
        // Rodillo a 45° en x = 4, 10 kN hacia abajo en x = 2:
        // ΣM_A: 4·N·sin45 = 20 → N = 7.071 kN; B_x = B_y = 5 kN; A_x = −5.
        let b = bar(
            4.0,
            vec![force("P", 10.0, 270.0, 2.0)],
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", SupportKind::Roller { angle_deg: 45.0 }, 4.0),
            ],
        );
        let s = solve_rigid_bar(&b).unwrap();
        close(
            reaction(&s, "B").normal.unwrap().value,
            5000.0 * 2f64.sqrt(),
        );
        close(reaction(&s, "B").fx.value, 5000.0);
        close(reaction(&s, "B").fy.value, 5000.0);
        close(reaction(&s, "A").fx.value, -5000.0);
        close(reaction(&s, "A").fy.value, 5000.0);
    }

    #[test]
    fn overhanging_bar_has_a_downward_reaction() {
        // Voladizo con apoyos en 0 y 3, carga en 4 (L = 4): A_y = −P/3.
        let b = bar(
            4.0,
            vec![force("P", 6.0, 270.0, 4.0)],
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", VERTICAL, 3.0),
            ],
        );
        let s = solve_rigid_bar(&b).unwrap();
        close(reaction(&s, "A").fy.value, -2000.0);
        close(reaction(&s, "B").fy.value, 8000.0);
    }

    #[test]
    fn many_loads_leave_no_residual_imbalance() {
        // Verificación cruzada: con valores no redondos, las sumas finales
        // (cargas + reacciones) se anulan, y la superposición de dos
        // casos resueltos por separado da la solución del caso conjunto.
        let loads_a = vec![force("F1", 3.7, 250.0, 0.9), couple("C1", -2.2, 2.4)];
        let loads_b = vec![force("F2", 1.3, 15.0, 3.1), force("F3", 8.25, 300.0, 4.6)];
        let supports = || {
            vec![
                support("A", SupportKind::Pin, 0.4),
                support("B", SupportKind::Roller { angle_deg: 80.0 }, 5.0),
            ]
        };
        let both: Vec<Load> = loads_a.iter().chain(&loads_b).cloned().collect();
        let sa = solve_rigid_bar(&bar(5.0, loads_a, supports())).unwrap();
        let sb = solve_rigid_bar(&bar(5.0, loads_b, supports())).unwrap();
        let sab = solve_rigid_bar(&bar(5.0, both, supports())).unwrap();
        assert!(sab.residual_force.value < 1e-9 && sab.residual_moment.value < 1e-9);
        for id in ["A", "B"] {
            close(
                reaction(&sab, id).fx.value,
                reaction(&sa, id).fx.value + reaction(&sb, id).fx.value,
            );
            close(
                reaction(&sab, id).fy.value,
                reaction(&sa, id).fy.value + reaction(&sb, id).fy.value,
            );
        }
    }

    #[test]
    fn negative_magnitude_flips_the_force() {
        let up = bar(
            4.0,
            vec![force("P", -10.0, 270.0, 1.0)],
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", VERTICAL, 4.0),
            ],
        );
        let s = solve_rigid_bar(&up).unwrap();
        close(reaction(&s, "A").fy.value, -7500.0);
    }

    #[test]
    fn too_few_or_too_many_reactions_are_diagnosed() {
        let p = || vec![force("P", 1.0, 270.0, 1.0)];
        let mech = bar(
            4.0,
            p(),
            vec![support("A", VERTICAL, 0.0), support("B", VERTICAL, 4.0)],
        );
        assert_eq!(
            solve_rigid_bar(&mech),
            Err(StaticsError::Mechanism { unknowns: 2 })
        );
        let none = bar(4.0, p(), vec![]);
        assert_eq!(
            solve_rigid_bar(&none),
            Err(StaticsError::Mechanism { unknowns: 0 })
        );
        let two_pins = bar(
            4.0,
            p(),
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", SupportKind::Pin, 4.0),
            ],
        );
        assert_eq!(
            solve_rigid_bar(&two_pins),
            Err(StaticsError::Hyperstatic { unknowns: 4 })
        );
        let propped = bar(
            4.0,
            p(),
            vec![
                support("A", SupportKind::Fixed, 0.0),
                support("B", VERTICAL, 4.0),
            ],
        );
        assert_eq!(
            solve_rigid_bar(&propped),
            Err(StaticsError::Hyperstatic { unknowns: 4 })
        );
    }

    #[test]
    fn parallel_or_concurrent_reactions_are_improper_supports() {
        let p = || vec![force("P", 1.0, 270.0, 1.0)];
        // Tres rodillos verticales: ninguno resiste fuerza horizontal.
        let parallel = bar(
            4.0,
            p(),
            vec![
                support("A", VERTICAL, 0.0),
                support("B", VERTICAL, 2.0),
                support("C", VERTICAL, 4.0),
            ],
        );
        assert_eq!(
            solve_rigid_bar(&parallel),
            Err(StaticsError::ImproperSupports)
        );
        // Rodillo horizontal: su línea de acción pasa por la articulación,
        // nada resiste el giro alrededor de ella.
        let concurrent = bar(
            4.0,
            p(),
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", SupportKind::Roller { angle_deg: 0.0 }, 4.0),
            ],
        );
        assert_eq!(
            solve_rigid_bar(&concurrent),
            Err(StaticsError::ImproperSupports)
        );
        // Articulación y rodillo vertical en el mismo punto.
        let same_point = bar(
            4.0,
            p(),
            vec![
                support("A", SupportKind::Pin, 2.0),
                support("B", VERTICAL, 2.0),
            ],
        );
        assert_eq!(
            solve_rigid_bar(&same_point),
            Err(StaticsError::ImproperSupports)
        );
    }

    #[test]
    fn invalid_inputs_are_diagnosed_before_solving() {
        let supports = || {
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", VERTICAL, 4.0),
            ]
        };
        let mut wrong_unit = force("P", 1.0, 270.0, 1.0);
        wrong_unit.kind = LoadKind::Force {
            magnitude: qty(1.0, "kΩ"),
            angle_deg: 270.0,
        };
        assert_eq!(
            solve_rigid_bar(&bar(4.0, vec![wrong_unit], supports())),
            Err(StaticsError::IncompatibleUnit("P".into(), "N"))
        );
        let mut wrong_pos = force("P", 1.0, 270.0, 1.0);
        wrong_pos.position = qty(1.0, "s");
        assert_eq!(
            solve_rigid_bar(&bar(4.0, vec![wrong_pos], supports())),
            Err(StaticsError::IncompatibleUnit("P".into(), "m"))
        );
        assert_eq!(
            solve_rigid_bar(&bar(4.0, vec![force("P", 1.0, 270.0, 4.5)], supports())),
            Err(StaticsError::OutsideBody("P".into()))
        );
        assert_eq!(
            solve_rigid_bar(&bar(0.0, vec![], supports())),
            Err(StaticsError::NonPositiveLength)
        );
        assert_eq!(
            solve_rigid_bar(&bar(4.0, vec![force("P", 1.0, f64::NAN, 1.0)], supports())),
            Err(StaticsError::InvalidAngle("P".into()))
        );
        let mut bad = force("P", 1.0, 270.0, 1.0);
        bad.kind = LoadKind::Force {
            magnitude: Err("no definida".into()),
            angle_deg: 270.0,
        };
        assert_eq!(
            solve_rigid_bar(&bar(4.0, vec![bad], supports())),
            Err(StaticsError::InvalidValue("P".into(), "no definida".into()))
        );
        let mut wrong_couple = couple("C", 1.0, 1.0);
        wrong_couple.kind = LoadKind::Couple {
            moment: qty(1.0, "kN"),
        };
        assert_eq!(
            solve_rigid_bar(&bar(4.0, vec![wrong_couple], supports())),
            Err(StaticsError::IncompatibleUnit("C".into(), "N·m"))
        );
    }

    #[test]
    fn unloaded_bar_has_zero_reactions() {
        let b = bar(
            4.0,
            vec![],
            vec![
                support("A", SupportKind::Pin, 0.0),
                support("B", VERTICAL, 4.0),
            ],
        );
        let s = solve_rigid_bar(&b).unwrap();
        for (_, r) in &s.reactions {
            assert_eq!(r.fx.value.abs(), 0.0);
            assert_eq!(r.fy.value.abs(), 0.0);
        }
    }

    #[test]
    fn messages_are_localized() {
        assert_eq!(
            StaticsError::Hyperstatic { unknowns: 4 }.message(Lang::En),
            "Statically indeterminate: 4 unknown reactions for 3 equilibrium equations"
        );
        assert!(StaticsError::ImproperSupports
            .message(Lang::Es)
            .starts_with("Vinculación impropia"));
    }
}

