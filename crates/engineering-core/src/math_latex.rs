//! AST matemático de M07: traductor LaTeX → `Expr` (ADR-0012).

use crate::expression::{EvalError, Lang};
use std::fmt;

/// Error al traducir LaTeX a `Expr`. No extiende `EvalError` (que ya se
/// compara exhaustivamente en `sheet.rs`/`plot.rs`/`contract.rs` para casos
/// que nunca pueden venir de LaTeX) — lo envuelve para los casos
/// compartidos (ADR-0012).
#[derive(Debug, Clone, PartialEq)]
pub enum LatexError {
    /// Un error que ya conoce `expression.rs` (número mal formado,
    /// paréntesis sin cerrar, anidamiento excesivo, etc.), reenviado tal
    /// cual.
    Expr(EvalError),
    /// Construcción LaTeX reconocida pero no soportada aún en esta
    /// porción (`\pm`, matrices, más de un `=`, base de log ≠ 10...).
    Unsupported(String),
    /// Un comando `\xyz` que no está en la lista soportada.
    UnknownCommand(String),
}

impl From<EvalError> for LatexError {
    fn from(e: EvalError) -> Self {
        LatexError::Expr(e)
    }
}

impl LatexError {
    pub fn message(&self, lang: Lang) -> String {
        match (lang, self) {
            (lang, LatexError::Expr(e)) => e.message(lang),
            (Lang::Es, LatexError::Unsupported(s)) => {
                format!("«{s}» no está soportado todavía en una ecuación")
            }
            (Lang::En, LatexError::Unsupported(s)) => {
                format!("'{s}' is not supported in an equation yet")
            }
            (Lang::Es, LatexError::UnknownCommand(s)) => {
                format!("Comando LaTeX desconocido: «\\{s}»")
            }
            (Lang::En, LatexError::UnknownCommand(s)) => {
                format!("Unknown LaTeX command: '\\{s}'")
            }
        }
    }
}

impl fmt::Display for LatexError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message(Lang::default()))
    }
}

impl std::error::Error for LatexError {}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::expression::{EvalError, Lang};

    #[test]
    fn messages_are_bilingual_and_distinct() {
        let unsupported = LatexError::Unsupported("\\pm".into());
        assert_eq!(
            unsupported.message(Lang::Es),
            "«\\pm» no está soportado todavía en una ecuación"
        );
        assert_eq!(
            unsupported.message(Lang::En),
            "'\\pm' is not supported in an equation yet"
        );
        let unknown = LatexError::UnknownCommand("blah".into());
        assert_eq!(
            unknown.message(Lang::Es),
            "Comando LaTeX desconocido: «\\blah»"
        );
        assert_eq!(
            unknown.message(Lang::En),
            "Unknown LaTeX command: '\\blah'"
        );
        // Expr(..) delega al mensaje ya probado de EvalError.
        let wrapped = LatexError::from(EvalError::EmptyExpression);
        assert_eq!(
            wrapped.message(Lang::Es),
            EvalError::EmptyExpression.message(Lang::Es)
        );
    }

    #[test]
    fn display_uses_default_language() {
        assert_eq!(
            LatexError::Unsupported("\\pm".into()).to_string(),
            LatexError::Unsupported("\\pm".into()).message(Lang::default())
        );
    }
}
