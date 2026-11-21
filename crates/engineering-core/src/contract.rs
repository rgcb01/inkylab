//! Contratos mínimos compartidos por los motores científicos (ADR-0006,
//! MASTER_DESIGN.md §03: "motores simbólicos, numéricos, álgebra lineal,
//! estadística y solvers especializados comparten contratos de entradas,
//! resultados y diagnósticos"; ADR-0007 fue el primer servicio compartido —
//! unidades y grafo — y este módulo nombra lo que ya era común entre ellos,
//! no una reestructuración aparte.
//!
//! Hoy solo hay un motor real (`expression`/`sheet`: aritmética, unidades,
//! grafo de dependencias). Lo único que ya se repite entre sus dos tipos de
//! error (`expression::EvalError`, `sheet::SheetError`) y que un motor futuro
//! (M13 electrónica, M14 mecánica, M15 numérico…) necesitará igual es un
//! diagnóstico con mensaje bilingüe — así la interfaz y las pruebas pueden
//! mostrar o comparar el error de cualquier motor sin conocer su tipo
//! concreto. No se inventan aquí contratos de entrada/salida genéricos
//! (`Input`/`Output`) sin un segundo motor real que confirme su forma: eso
//! sería adivinar una abstracción, no nombrar una que ya existe.

use crate::expression::Lang;

/// Un diagnóstico de cualquier motor científico: un problema del propio
/// cálculo (no un fallo de la aplicación), con mensaje en el idioma de la
/// interfaz. Nunca un `panic` ni un resultado silenciosamente incorrecto.
pub trait Diagnostic {
    /// Mensaje para mostrar a la persona que usa el documento, en `lang`.
    fn message(&self, lang: Lang) -> String;
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::expression::EvalError;
    use crate::sheet::SheetError;

    #[test]
    fn eval_error_and_sheet_error_both_satisfy_the_diagnostic_contract() {
        fn describe(d: &dyn Diagnostic, lang: Lang) -> String {
            d.message(lang)
        }
        let a = EvalError::DivisionByZero;
        let b = SheetError::Undefined("x".into());
        assert!(!describe(&a, Lang::Es).is_empty());
        assert!(!describe(&b, Lang::En).is_empty());
    }
}
