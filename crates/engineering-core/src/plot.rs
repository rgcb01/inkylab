//! Muestreo de una función para graficarla (M11): evalúa la MISMA expresión
//! del cálculo vivo (`expression.rs`) en muchos puntos de una variable
//! independiente, reusando el mismo parser y evaluador — nunca una copia
//! del álgebra en TypeScript (ADR-0001, CLAUDE.md).
//!
//! **Primera porción**: solo la variable independiente y constantes (`pi`,
//! `e`...); cualquier otro nombre daba "no definida".
//!
//! **Segunda porción** (referenciar variables de otros cálculos, ADR-0010):
//! `sample_function` recibe además un `context` — lo que resolvió
//! `sheet::resolve_plot_context` para los demás nombres que usa la
//! expresión, con la misma regla de alcance (capítulo/página) que un bloque
//! de cálculo. Este módulo sigue sin saber nada de documentos ni de
//! capítulos: solo evalúa con el `context` que le dan, igual que
//! `expression.rs` evalúa con el `lookup` que le pasa `sheet.rs` — así se
//! mantiene la separación de capas (`plot.rs` nunca depende de `sheet.rs`).
//! Un nombre que ni es la variable ni está en `context` sigue dando "no
//! definida" en cada punto (la resolución real ya ocurrió antes, en
//! `resolve_plot_context`; si llega aquí es porque se llamó sin ella, p. ej.
//! en estas pruebas).
//!
//! **Tercera porción** (datasets, ADR-0010): `parse_points` grafica puntos
//! propios (`x, y`) en vez de una función — sin pasar por `expression.rs`,
//! porque un dataset no es álgebra: son solo los números que alguien
//! escribió. Deliberadamente sin poder referenciar un cálculo del documento
//! todavía (sin caso real que lo pida, igual criterio que el resto de
//! ADR-0010 §Pendiente).

use crate::expression::{self, EvalError, Lang};
use crate::units::Quantity;
use std::fmt;

/// Un punto muestreado: su `x` y, si la expresión da un resultado válido
/// ahí, su `y` — o el diagnóstico de por qué no (p. ej. división por cero
/// en un punto concreto del dominio), sin que eso invalide el resto de la
/// curva.
#[derive(Debug, Clone, PartialEq)]
pub struct Sample {
    pub x: f64,
    pub y: Result<f64, EvalError>,
}

/// Nombres que usa `source` (sin constantes), para que el llamador sepa qué
/// resolver contra el documento antes de muestrear (`sheet::resolve_plot_context`).
pub fn variables_of(source: &str) -> Result<Vec<String>, EvalError> {
    Ok(expression::parse(source)?.variables())
}

/// Evalúa `source` en `steps + 1` puntos repartidos uniformemente entre
/// `from` y `to` (incluidos ambos extremos), sustituyendo `variable` por
/// cada `x`; cualquier otro nombre se busca en `context` (constante entre
/// puntos: no cambia con `x`). Un error de la propia expresión (no parsea)
/// se devuelve una sola vez, antes de muestrear nada; un error solo en un
/// punto (fuera de dominio) queda en el `Sample` de ese punto, sin afectar a
/// los demás.
pub fn sample_function(
    source: &str,
    variable: &str,
    from: f64,
    to: f64,
    steps: usize,
    context: &dyn Fn(&str) -> Option<Quantity>,
) -> Result<Vec<Sample>, EvalError> {
    let expr = expression::parse(source)?;
    let steps = steps.max(1);
    let mut out = Vec::with_capacity(steps + 1);
    for i in 0..=steps {
        let x = from + (to - from) * (i as f64) / (steps as f64);
        let y = expr
            .eval(&|name| {
                if name == variable {
                    Some(Quantity::number(x))
                } else {
                    context(name)
                }
            })
            .map(|q| q.value);
        out.push(Sample { x, y });
    }
    Ok(out)
}

/// Un punto propio de un dataset (tercera porción, ADR-0010): solo números,
/// nunca una expresión — a diferencia de `Sample`, que viene de evaluar una
/// función.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct DataPoint {
    pub x: f64,
    pub y: f64,
}

/// Por qué una línea de un dataset no se pudo leer.
#[derive(Debug, Clone, PartialEq)]
pub enum PointsError {
    /// Ninguna línea con datos (todo vacío o solo líneas en blanco).
    Empty,
    /// Línea (1-based) que no es exactamente dos números separados por coma
    /// o espacio.
    InvalidLine(usize, String),
}

impl PointsError {
    pub fn message(&self, lang: Lang) -> String {
        match (lang, self) {
            (Lang::Es, PointsError::Empty) => "El conjunto de datos está vacío".into(),
            (Lang::En, PointsError::Empty) => "The dataset is empty".into(),
            (Lang::Es, PointsError::InvalidLine(n, text)) => {
                format!("Línea {n} inválida: «{text}» (se esperaba «x, y»)")
            }
            (Lang::En, PointsError::InvalidLine(n, text)) => {
                format!("Line {n} is invalid: '{text}' (expected 'x, y')")
            }
        }
    }
}

impl fmt::Display for PointsError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message(Lang::default()))
    }
}

impl std::error::Error for PointsError {}

impl crate::contract::Diagnostic for PointsError {
    fn message(&self, lang: Lang) -> String {
        self.message(lang)
    }
}

/// Parsea un dataset: una línea por punto, `x, y` (coma y/o espacio como
/// separador, espacios de más ignorados; líneas en blanco ignoradas). Nunca
/// evalúa expresiones — cada coordenada es un número literal. La primera
/// línea con una forma distinta a "dos números" detiene todo (el
/// diagnóstico de TODO el dataset, igual criterio que un error de parseo de
/// una función).
pub fn parse_points(source: &str) -> Result<Vec<DataPoint>, PointsError> {
    let mut out = Vec::new();
    for (i, raw_line) in source.lines().enumerate() {
        let line = raw_line.trim();
        if line.is_empty() {
            continue;
        }
        let parts: Vec<&str> = line
            .split(|c: char| c == ',' || c.is_whitespace())
            .filter(|s| !s.is_empty())
            .collect();
        let point = match parts.as_slice() {
            [x, y] => match (x.parse::<f64>(), y.parse::<f64>()) {
                (Ok(x), Ok(y)) => Some(DataPoint { x, y }),
                _ => None,
            },
            _ => None,
        };
        match point {
            Some(p) => out.push(p),
            None => return Err(PointsError::InvalidLine(i + 1, raw_line.to_string())),
        }
    }
    if out.is_empty() {
        return Err(PointsError::Empty);
    }
    Ok(out)
}

/// Una barra de un gráfico de barras (quinta porción, ADR-0010): una
/// etiqueta de texto y su valor — ninguno de los dos es álgebra.
#[derive(Debug, Clone, PartialEq)]
pub struct BarDatum {
    pub label: String,
    pub value: f64,
}

/// Por qué una línea de un conjunto de barras no se pudo leer.
#[derive(Debug, Clone, PartialEq)]
pub enum BarsError {
    /// Ninguna línea con datos (todo vacío o solo líneas en blanco).
    Empty,
    /// Línea (1-based) que no es "etiqueta, valor".
    InvalidLine(usize, String),
}

impl BarsError {
    pub fn message(&self, lang: Lang) -> String {
        match (lang, self) {
            (Lang::Es, BarsError::Empty) => "El conjunto de barras está vacío".into(),
            (Lang::En, BarsError::Empty) => "The bar chart data is empty".into(),
            (Lang::Es, BarsError::InvalidLine(n, text)) => {
                format!("Línea {n} inválida: «{text}» (se esperaba «etiqueta, valor»)")
            }
            (Lang::En, BarsError::InvalidLine(n, text)) => {
                format!("Line {n} is invalid: '{text}' (expected 'label, value')")
            }
        }
    }
}

impl fmt::Display for BarsError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message(Lang::default()))
    }
}

impl std::error::Error for BarsError {}

impl crate::contract::Diagnostic for BarsError {
    fn message(&self, lang: Lang) -> String {
        self.message(lang)
    }
}

/// Parsea un conjunto de barras: una línea por barra, `etiqueta, valor`.
/// A diferencia de `parse_points` (dos números), aquí se separa por la
/// ÚLTIMA coma de la línea (`rsplit_once`) — una etiqueta puede tener su
/// propia coma ("Final, fase 2, 42" → etiqueta "Final, fase 2", valor
/// 42), así que la primera coma no sirve. La parte después de esa coma
/// debe parsear como `f64`; la etiqueta es lo anterior, recortado (puede
/// quedar vacía, sin validación extra). La primera línea sin esa forma
/// detiene TODO el conjunto (igual criterio que `parse_points`); sin
/// ninguna línea con datos es `BarsError::Empty`.
pub fn parse_bars(source: &str) -> Result<Vec<BarDatum>, BarsError> {
    let mut out = Vec::new();
    for (i, raw_line) in source.lines().enumerate() {
        let line = raw_line.trim();
        if line.is_empty() {
            continue;
        }
        let bar = line.rsplit_once(',').and_then(|(label, value)| {
            value.trim().parse::<f64>().ok().map(|value| BarDatum {
                label: label.trim().to_string(),
                value,
            })
        });
        match bar {
            Some(b) => out.push(b),
            None => return Err(BarsError::InvalidLine(i + 1, raw_line.to_string())),
        }
    }
    if out.is_empty() {
        return Err(BarsError::Empty);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Sin contexto (equivalente a la primera porción): ningún otro nombre
    /// resuelve, solo la variable que recorre y las constantes.
    fn no_context(_: &str) -> Option<Quantity> {
        None
    }

    #[test]
    fn parses_one_bar_per_line() {
        let bars = parse_bars("Enero, 10\nFebrero, 15.5").unwrap();
        assert_eq!(
            bars,
            vec![
                BarDatum {
                    label: "Enero".into(),
                    value: 10.0
                },
                BarDatum {
                    label: "Febrero".into(),
                    value: 15.5
                },
            ]
        );
    }

    #[test]
    fn a_label_with_its_own_comma_still_parses_by_the_last_comma() {
        let bars = parse_bars("Final, fase 2, 42").unwrap();
        assert_eq!(
            bars,
            vec![BarDatum {
                label: "Final, fase 2".into(),
                value: 42.0
            }]
        );
    }

    /// Revisión final (quinta porción): la coma decimal en español ("10,5")
    /// no es un formato numérico de `f64::parse` (que solo entiende el
    /// punto) — así que "Enero, 10,5" NUNCA da un error de parseo: la
    /// última coma siempre encuentra un número válido ("5") a su derecha,
    /// sin importar qué haya a la izquierda. El resultado real es "Enero,
    /// 10" con valor 5, no "Enero" con valor 10.5 como probablemente
    /// quiso escribir quien lo tipeó. Esto es una consecuencia del
    /// formato elegido (última coma como separador, Quinta porción), no
    /// un error de implementación — este test lo fija como comportamiento
    /// conocido y probado, no una sorpresa sin documentar. Pendiente real
    /// si aparece un caso de uso que lo necesite: exigir el punto como
    /// único separador decimal en toda la interfaz (ya es la convención
    /// de `<input type="number">` en el resto de la app) y documentarlo
    /// en el placeholder del campo.
    #[test]
    fn a_spanish_decimal_comma_is_misread_as_a_separator_not_rejected() {
        let bars = parse_bars("Enero, 10,5").unwrap();
        assert_eq!(
            bars,
            vec![BarDatum {
                label: "Enero, 10".into(),
                value: 5.0
            }]
        );
    }

    #[test]
    fn empty_bars_is_an_error() {
        assert_eq!(parse_bars("").unwrap_err(), BarsError::Empty);
        assert_eq!(parse_bars("\n\n").unwrap_err(), BarsError::Empty);
    }

    #[test]
    fn a_line_without_a_valid_trailing_number_is_invalid() {
        let err = parse_bars("Trial, 1, abc").unwrap_err();
        assert_eq!(err, BarsError::InvalidLine(1, "Trial, 1, abc".into()));
    }

    #[test]
    fn a_line_without_any_comma_is_invalid() {
        let err = parse_bars("solo texto").unwrap_err();
        assert_eq!(err, BarsError::InvalidLine(1, "solo texto".into()));
    }

    #[test]
    fn samples_a_simple_function_at_each_point() {
        let samples = sample_function("x^2", "x", -2.0, 2.0, 4, &no_context).unwrap();
        let ys: Vec<f64> = samples.iter().map(|s| s.y.clone().unwrap()).collect();
        assert_eq!(ys, vec![4.0, 1.0, 0.0, 1.0, 4.0]);
        assert_eq!(samples.first().unwrap().x, -2.0);
        assert_eq!(samples.last().unwrap().x, 2.0);
    }

    #[test]
    fn a_parse_error_is_returned_once_before_sampling_anything() {
        let err = sample_function("x +", "x", 0.0, 1.0, 10, &no_context).unwrap_err();
        assert_eq!(err, EvalError::UnexpectedEndOfInput);
    }

    #[test]
    fn a_domain_error_at_one_point_does_not_break_the_rest_of_the_curve() {
        let samples = sample_function("1 / x", "x", -1.0, 1.0, 4, &no_context).unwrap();
        // x = 0 cae justo en el medio con 4 pasos (-1, -0.5, 0, 0.5, 1).
        assert_eq!(samples[2].x, 0.0);
        assert_eq!(samples[2].y, Err(EvalError::DivisionByZero));
        assert_eq!(samples[0].y, Ok(-1.0));
        assert_eq!(samples[4].y, Ok(1.0));
    }

    #[test]
    fn constants_work_without_being_the_swept_variable() {
        let samples = sample_function("pi * x", "x", 0.0, 1.0, 1, &no_context).unwrap();
        assert!((samples[1].y.clone().unwrap() - std::f64::consts::PI).abs() < 1e-12);
    }

    #[test]
    fn a_name_that_is_not_the_variable_or_a_constant_is_undefined_without_context() {
        let samples = sample_function("R * x", "x", 0.0, 1.0, 1, &no_context).unwrap();
        assert_eq!(samples[0].y, Err(EvalError::UndefinedVariable("R".into())));
        assert_eq!(samples[1].y, Err(EvalError::UndefinedVariable("R".into())));
    }

    #[test]
    fn zero_steps_is_treated_as_one_so_both_endpoints_are_sampled() {
        let samples = sample_function("x", "x", 2.0, 5.0, 0, &no_context).unwrap();
        assert_eq!(samples.len(), 2);
        assert_eq!(samples[0].x, 2.0);
        assert_eq!(samples[1].x, 5.0);
    }

    // ── Referenciar variables de otro cálculo (segunda porción, ADR-0010) ─

    #[test]
    fn a_name_resolved_by_context_is_used_at_every_point() {
        // "R" no es la variable que recorre ("x") ni una constante: viene
        // del `context`, como si otro bloque del documento definiera
        // "R := 4.7" y la gráfica dijera "R * x".
        let ctx = |name: &str| (name == "R").then(|| Quantity::number(4.7));
        let samples = sample_function("R * x", "x", 0.0, 2.0, 2, &ctx).unwrap();
        assert_eq!(samples[0].y, Ok(0.0));
        assert!((samples[2].y.clone().unwrap() - 9.4).abs() < 1e-12);
    }

    #[test]
    fn context_value_is_constant_across_every_sample_unlike_the_swept_variable() {
        let ctx = |name: &str| (name == "k").then(|| Quantity::number(3.0));
        let samples = sample_function("k + x", "x", 0.0, 3.0, 3, &ctx).unwrap();
        let ys: Vec<f64> = samples.iter().map(|s| s.y.clone().unwrap()).collect();
        assert_eq!(ys, vec![3.0, 4.0, 5.0, 6.0]);
    }

    #[test]
    fn variables_of_lists_names_the_caller_must_resolve() {
        assert_eq!(variables_of("R * x + k").unwrap(), vec!["R", "x", "k"]);
        // Sin otros nombres (el caso de antes): lista vacía salvo la propia
        // variable que recorre, que el llamador ya sabe que es la suya.
        assert_eq!(variables_of("sin(x) * pi").unwrap(), vec!["x"]);
    }

    // ── Dataset de puntos propios (tercera porción, ADR-0010) ─────────────

    #[test]
    fn parses_one_point_per_line_separated_by_comma() {
        let points = parse_points("0, 0\n1, 1\n2, 4").unwrap();
        assert_eq!(
            points,
            vec![
                DataPoint { x: 0.0, y: 0.0 },
                DataPoint { x: 1.0, y: 1.0 },
                DataPoint { x: 2.0, y: 4.0 },
            ]
        );
    }

    #[test]
    fn a_space_also_separates_the_two_numbers_of_a_point() {
        let points = parse_points("1 2\n3 4").unwrap();
        assert_eq!(
            points,
            vec![DataPoint { x: 1.0, y: 2.0 }, DataPoint { x: 3.0, y: 4.0 }]
        );
    }

    #[test]
    fn blank_lines_between_points_are_ignored() {
        let points = parse_points("1,2\n\n   \n3,4\n").unwrap();
        assert_eq!(points.len(), 2);
    }

    #[test]
    fn extra_spaces_around_each_number_are_trimmed() {
        let points = parse_points("  1.5 ,  -2.25  ").unwrap();
        assert_eq!(points, vec![DataPoint { x: 1.5, y: -2.25 }]);
    }

    #[test]
    fn an_empty_dataset_is_reported() {
        assert_eq!(parse_points("").unwrap_err(), PointsError::Empty);
        assert_eq!(parse_points("\n  \n").unwrap_err(), PointsError::Empty);
    }

    #[test]
    fn a_line_that_is_not_exactly_two_numbers_is_reported_with_its_line_number() {
        let err = parse_points("1,2\nhola\n3,4").unwrap_err();
        assert_eq!(err, PointsError::InvalidLine(2, "hola".into()));
    }

    #[test]
    fn a_line_with_three_numbers_is_also_rejected() {
        let err = parse_points("1, 2, 3").unwrap_err();
        assert_eq!(err, PointsError::InvalidLine(1, "1, 2, 3".into()));
    }
}
