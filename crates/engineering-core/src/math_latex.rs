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

/// Lector de bajo nivel sobre el texto LaTeX. El lexer y el parser están
/// fusionados en este módulo (a diferencia de `expression.rs`): las reglas
/// de subíndice/superíndice de LaTeX son sensibles al contexto (un token
/// vs. un grupo con llaves), así que el parser pide caracteres crudos en
/// vez de recibir un `Vec<Token>` ya aplanado.
struct Scanner {
    chars: Vec<char>,
    pos: usize,
}

impl Scanner {
    fn new(input: &str) -> Scanner {
        Scanner {
            chars: input.chars().collect(),
            pos: 0,
        }
    }

    fn peek(&self) -> Option<char> {
        self.chars.get(self.pos).copied()
    }

    fn peek_at(&self, offset: usize) -> Option<char> {
        self.chars.get(self.pos + offset).copied()
    }

    fn advance(&mut self) -> Option<char> {
        let c = self.peek();
        if c.is_some() {
            self.pos += 1;
        }
        c
    }

    fn skip_ws(&mut self) {
        while matches!(self.peek(), Some(c) if c.is_whitespace()) {
            self.pos += 1;
        }
    }

    fn eof(&self) -> bool {
        self.pos >= self.chars.len()
    }

    /// Lee `cifra+ ('.' cifra+)?`. `None` si el carácter actual no es un
    /// dígito.
    fn read_number(&mut self) -> Option<f64> {
        let start = self.pos;
        if !matches!(self.peek(), Some(c) if c.is_ascii_digit()) {
            return None;
        }
        while matches!(self.peek(), Some(c) if c.is_ascii_digit()) {
            self.pos += 1;
        }
        if self.peek() == Some('.') && matches!(self.peek_at(1), Some(c) if c.is_ascii_digit()) {
            self.pos += 1;
            while matches!(self.peek(), Some(c) if c.is_ascii_digit()) {
                self.pos += 1;
            }
        }
        let raw: String = self.chars[start..self.pos].iter().collect();
        raw.parse::<f64>().ok()
    }

    /// Debe llamarse justo después de consumir un `\`. Lee la corrida
    /// máxima de letras ASCII y devuelve el nombre SIN el backslash.
    /// `None` si no sigue ninguna letra (backslash suelto).
    fn read_command(&mut self) -> Option<String> {
        let start = self.pos;
        while matches!(self.peek(), Some(c) if c.is_ascii_alphabetic()) {
            self.pos += 1;
        }
        if self.pos == start {
            return None;
        }
        Some(self.chars[start..self.pos].iter().collect())
    }

    /// Lee una corrida máxima de letras/cifras/`_` (contenido de un
    /// subíndice con llaves). Nunca falla; puede devolver "".
    fn read_identifier_run(&mut self) -> String {
        let start = self.pos;
        while matches!(self.peek(), Some(c) if c.is_alphanumeric() || c == '_') {
            self.pos += 1;
        }
        self.chars[start..self.pos].iter().collect()
    }
}

/// Carácter Unicode de un comando griego en minúscula o mayúscula, SIN
/// incluir "pi"/"Pi" (ADR-0012: `\pi` es un caso especial aparte, no una
/// letra griega genérica).
fn greek_char(command: &str) -> Option<char> {
    const TABLE: &[(&str, char)] = &[
        ("alpha", 'α'),
        ("beta", 'β'),
        ("gamma", 'γ'),
        ("delta", 'δ'),
        ("epsilon", 'ε'),
        ("zeta", 'ζ'),
        ("eta", 'η'),
        ("theta", 'θ'),
        ("iota", 'ι'),
        ("kappa", 'κ'),
        ("lambda", 'λ'),
        ("mu", 'μ'),
        ("nu", 'ν'),
        ("xi", 'ξ'),
        ("omicron", 'ο'),
        ("rho", 'ρ'),
        ("sigma", 'σ'),
        ("tau", 'τ'),
        ("upsilon", 'υ'),
        ("phi", 'φ'),
        ("chi", 'χ'),
        ("psi", 'ψ'),
        ("omega", 'ω'),
        ("Gamma", 'Γ'),
        ("Delta", 'Δ'),
        ("Theta", 'Θ'),
        ("Lambda", 'Λ'),
        ("Xi", 'Ξ'),
        ("Sigma", 'Σ'),
        ("Upsilon", 'Υ'),
        ("Phi", 'Φ'),
        ("Psi", 'Ψ'),
        ("Omega", 'Ω'),
    ];
    TABLE.iter().find(|(n, _)| *n == command).map(|(_, c)| *c)
}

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

    #[test]
    fn scanner_reads_numbers() {
        let mut s = Scanner::new("3.5x");
        assert_eq!(s.read_number(), Some(3.5));
        assert_eq!(s.peek(), Some('x'));
        let mut s = Scanner::new("42");
        assert_eq!(s.read_number(), Some(42.0));
        let mut s = Scanner::new("x");
        assert_eq!(s.read_number(), None);
    }

    #[test]
    fn scanner_reads_commands_after_backslash() {
        let mut s = Scanner::new("sqrt{x}"); // ya sin el '\' (lo consume el llamador)
        assert_eq!(s.read_command(), Some("sqrt".into()));
        assert_eq!(s.peek(), Some('{'));
        let mut s = Scanner::new("left(");
        assert_eq!(s.read_command(), Some("left".into()));
    }

    #[test]
    fn scanner_reads_identifier_runs_for_braced_subscripts() {
        let mut s = Scanner::new("max}");
        assert_eq!(s.read_identifier_run(), "max");
        assert_eq!(s.peek(), Some('}'));
        let mut s = Scanner::new("net_1}");
        assert_eq!(s.read_identifier_run(), "net_1");
    }

    #[test]
    fn scanner_skips_whitespace_anywhere() {
        let mut s = Scanner::new("  \t 42");
        s.skip_ws();
        assert_eq!(s.read_number(), Some(42.0));
    }

    #[test]
    fn greek_table_matches_lowercase_and_uppercase() {
        assert_eq!(greek_char("omega"), Some('ω'));
        assert_eq!(greek_char("tau"), Some('τ'));
        assert_eq!(greek_char("Omega"), Some('Ω'));
        assert_eq!(greek_char("Delta"), Some('Δ'));
        assert_eq!(greek_char("pi"), None); // caso especial, fuera de esta tabla
        assert_eq!(greek_char("Pi"), None); // deliberadamente no soportado
        assert_eq!(greek_char("blah"), None);
    }
}
