//! Muestreo de una función para graficarla (M11, primera porción): evalúa
//! la MISMA expresión del cálculo vivo (`expression.rs`) en muchos puntos
//! de una variable independiente, reusando el mismo parser y evaluador —
//! nunca una copia del álgebra en TypeScript (ADR-0001, CLAUDE.md).
//!
//! Primera porción: solo la variable independiente y constantes (`pi`,
//! `e`...); cualquier otro nombre da "no definida", igual que en un cálculo
//! que usa algo que no existe. Referenciar una variable definida en otro
//! bloque del documento (`y = R * x`) queda para una porción futura —
//! necesita integrarse con el grafo de `sheet.rs`, no solo con el
//! evaluador de expresiones.

use crate::expression::{self, EvalError};
use crate::units::Quantity;

/// Un punto muestreado: su `x` y, si la expresión da un resultado válido
/// ahí, su `y` — o el diagnóstico de por qué no (p. ej. división por cero
/// en un punto concreto del dominio), sin que eso invalide el resto de la
/// curva.
#[derive(Debug, Clone, PartialEq)]
pub struct Sample {
    pub x: f64,
    pub y: Result<f64, EvalError>,
}

/// Evalúa `source` en `steps + 1` puntos repartidos uniformemente entre
/// `from` y `to` (incluidos ambos extremos), sustituyendo `variable` por
/// cada `x`. Un error de la propia expresión (no parsea) se devuelve una
/// sola vez, antes de muestrear nada; un error solo en un punto (fuera de
/// dominio) queda en el `Sample` de ese punto, sin afectar a los demás.
pub fn sample_function(
    source: &str,
    variable: &str,
    from: f64,
    to: f64,
    steps: usize,
) -> Result<Vec<Sample>, EvalError> {
    let expr = expression::parse(source)?;
    let steps = steps.max(1);
    let mut out = Vec::with_capacity(steps + 1);
    for i in 0..=steps {
        let x = from + (to - from) * (i as f64) / (steps as f64);
        let y = expr
            .eval(&|name| (name == variable).then(|| Quantity::number(x)))
            .map(|q| q.value);
        out.push(Sample { x, y });
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn samples_a_simple_function_at_each_point() {
        let samples = sample_function("x^2", "x", -2.0, 2.0, 4).unwrap();
        let ys: Vec<f64> = samples.iter().map(|s| s.y.clone().unwrap()).collect();
        assert_eq!(ys, vec![4.0, 1.0, 0.0, 1.0, 4.0]);
        assert_eq!(samples.first().unwrap().x, -2.0);
        assert_eq!(samples.last().unwrap().x, 2.0);
    }

    #[test]
    fn a_parse_error_is_returned_once_before_sampling_anything() {
        let err = sample_function("x +", "x", 0.0, 1.0, 10).unwrap_err();
        assert_eq!(err, EvalError::UnexpectedEndOfInput);
    }

    #[test]
    fn a_domain_error_at_one_point_does_not_break_the_rest_of_the_curve() {
        let samples = sample_function("1 / x", "x", -1.0, 1.0, 4).unwrap();
        // x = 0 cae justo en el medio con 4 pasos (-1, -0.5, 0, 0.5, 1).
        assert_eq!(samples[2].x, 0.0);
        assert_eq!(samples[2].y, Err(EvalError::DivisionByZero));
        assert_eq!(samples[0].y, Ok(-1.0));
        assert_eq!(samples[4].y, Ok(1.0));
    }

    #[test]
    fn constants_work_without_being_the_swept_variable() {
        let samples = sample_function("pi * x", "x", 0.0, 1.0, 1).unwrap();
        assert!((samples[1].y.clone().unwrap() - std::f64::consts::PI).abs() < 1e-12);
    }

    #[test]
    fn a_name_that_is_not_the_variable_or_a_constant_is_undefined() {
        let samples = sample_function("R * x", "x", 0.0, 1.0, 1).unwrap();
        assert_eq!(samples[0].y, Err(EvalError::UndefinedVariable("R".into())));
        assert_eq!(samples[1].y, Err(EvalError::UndefinedVariable("R".into())));
    }

    #[test]
    fn zero_steps_is_treated_as_one_so_both_endpoints_are_sampled() {
        let samples = sample_function("x", "x", 2.0, 5.0, 0).unwrap();
        assert_eq!(samples.len(), 2);
        assert_eq!(samples[0].x, 2.0);
        assert_eq!(samples[1].x, 5.0);
    }
}
