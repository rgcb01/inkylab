//! Evaluador real de expresiones aritméticas (primera porción de M08).
//!
//! Alcance deliberadamente acotado a esta porción: números decimales,
//! `+ - * /`, paréntesis y menos unario. Sin variables, sin unidades, sin
//! análisis dimensional todavía — eso es el resto de M08 (ver
//! `docs/ROADMAP.md` y `docs/PROJECT_STATUS.md`). Se escribe un parser propio
//! (en vez de un crate externo de evaluación de strings) porque el AST que
//! resulte de esta porción es la base sobre la que M08 agrega variables y
//! unidades más adelante — un evaluador de string genérico no da esa
//! extensibilidad (ver ADR correspondiente).

use std::fmt;

/// Error real de evaluación, con suficiente detalle para mostrarlo al
/// usuario como diagnóstico (no solo "expresión inválida").
#[derive(Debug, Clone, PartialEq)]
pub enum EvalError {
    EmptyExpression,
    UnexpectedCharacter(char),
    UnexpectedEndOfInput,
    ExpectedClosingParen,
    TrailingInput(String),
    DivisionByZero,
    /// La expresión anida paréntesis o signos unarios más allá de
    /// [`MAX_NESTING_DEPTH`]. Sin este límite, el parser recursivo
    /// desbordaba la pila (~10 000 niveles en release) y abortaba el proceso
    /// completo de la app — no solo el cálculo.
    NestingTooDeep,
}

/// Profundidad máxima de anidamiento (paréntesis + operadores unarios
/// encadenados). Muy por encima de cualquier expresión real escrita a mano,
/// y muy por debajo del punto en que la recursión desborda la pila incluso
/// en debug (~1 000 niveles medidos en Windows).
pub const MAX_NESTING_DEPTH: usize = 256;

impl fmt::Display for EvalError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            EvalError::EmptyExpression => write!(f, "La expresión está vacía"),
            EvalError::UnexpectedCharacter(c) => write!(f, "Carácter inesperado: '{c}'"),
            EvalError::UnexpectedEndOfInput => {
                write!(f, "La expresión termina de forma incompleta")
            }
            EvalError::ExpectedClosingParen => write!(f, "Falta un paréntesis de cierre ')'"),
            EvalError::TrailingInput(rest) => write!(f, "Texto inesperado al final: '{rest}'"),
            EvalError::DivisionByZero => write!(f, "División por cero"),
            EvalError::NestingTooDeep => write!(
                f,
                "La expresión anida demasiados niveles (máximo {MAX_NESTING_DEPTH})"
            ),
        }
    }
}

impl std::error::Error for EvalError {}

#[derive(Debug, Clone, Copy, PartialEq)]
enum Token {
    Number(f64),
    Plus,
    Minus,
    Star,
    Slash,
    LParen,
    RParen,
}

fn tokenize(input: &str) -> Result<Vec<Token>, EvalError> {
    let mut tokens = Vec::new();
    let chars: Vec<char> = input.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        match c {
            ' ' | '\t' | '\n' | '\r' => i += 1,
            '+' => {
                tokens.push(Token::Plus);
                i += 1;
            }
            '-' => {
                tokens.push(Token::Minus);
                i += 1;
            }
            '*' => {
                tokens.push(Token::Star);
                i += 1;
            }
            '/' => {
                tokens.push(Token::Slash);
                i += 1;
            }
            '(' => {
                tokens.push(Token::LParen);
                i += 1;
            }
            ')' => {
                tokens.push(Token::RParen);
                i += 1;
            }
            c if c.is_ascii_digit() || c == '.' => {
                let start = i;
                while i < chars.len() && (chars[i].is_ascii_digit() || chars[i] == '.') {
                    i += 1;
                }
                let raw: String = chars[start..i].iter().collect();
                let value = raw
                    .parse::<f64>()
                    .map_err(|_| EvalError::UnexpectedCharacter(chars[start]))?;
                tokens.push(Token::Number(value));
            }
            other => return Err(EvalError::UnexpectedCharacter(other)),
        }
    }
    Ok(tokens)
}

struct Parser {
    tokens: Vec<Token>,
    pos: usize,
    depth: usize,
}

impl Parser {
    fn peek(&self) -> Option<&Token> {
        self.tokens.get(self.pos)
    }

    fn enter(&mut self) -> Result<(), EvalError> {
        if self.depth >= MAX_NESTING_DEPTH {
            return Err(EvalError::NestingTooDeep);
        }
        self.depth += 1;
        Ok(())
    }

    fn leave(&mut self) {
        self.depth -= 1;
    }

    fn advance(&mut self) -> Option<Token> {
        let tok = self.tokens.get(self.pos).copied();
        self.pos += 1;
        tok
    }

    // expression := term (('+' | '-') term)*
    fn parse_expression(&mut self) -> Result<f64, EvalError> {
        let mut value = self.parse_term()?;
        loop {
            match self.peek() {
                Some(Token::Plus) => {
                    self.advance();
                    value += self.parse_term()?;
                }
                Some(Token::Minus) => {
                    self.advance();
                    value -= self.parse_term()?;
                }
                _ => break,
            }
        }
        Ok(value)
    }

    // term := unary (('*' | '/') unary)*
    fn parse_term(&mut self) -> Result<f64, EvalError> {
        let mut value = self.parse_unary()?;
        loop {
            match self.peek() {
                Some(Token::Star) => {
                    self.advance();
                    value *= self.parse_unary()?;
                }
                Some(Token::Slash) => {
                    self.advance();
                    let divisor = self.parse_unary()?;
                    if divisor == 0.0 {
                        return Err(EvalError::DivisionByZero);
                    }
                    value /= divisor;
                }
                _ => break,
            }
        }
        Ok(value)
    }

    // unary := '-' unary | '+' unary | primary
    fn parse_unary(&mut self) -> Result<f64, EvalError> {
        match self.peek() {
            Some(Token::Minus) => {
                self.advance();
                self.enter()?;
                let value = -self.parse_unary()?;
                self.leave();
                Ok(value)
            }
            Some(Token::Plus) => {
                self.advance();
                self.enter()?;
                let value = self.parse_unary()?;
                self.leave();
                Ok(value)
            }
            _ => self.parse_primary(),
        }
    }

    // primary := NUMBER | '(' expression ')'
    fn parse_primary(&mut self) -> Result<f64, EvalError> {
        match self.advance() {
            Some(Token::Number(n)) => Ok(n),
            Some(Token::LParen) => {
                self.enter()?;
                let value = self.parse_expression()?;
                self.leave();
                match self.advance() {
                    Some(Token::RParen) => Ok(value),
                    _ => Err(EvalError::ExpectedClosingParen),
                }
            }
            Some(_) => Err(EvalError::UnexpectedEndOfInput),
            None => Err(EvalError::UnexpectedEndOfInput),
        }
    }
}

/// Evalúa una expresión aritmética real y devuelve su valor numérico.
///
/// Soporta `+ - * /`, paréntesis anidados y menos unario sobre números
/// decimales. No conoce variables ni unidades todavía (ver el comentario de
/// módulo).
pub fn evaluate(input: &str) -> Result<f64, EvalError> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Err(EvalError::EmptyExpression);
    }
    let tokens = tokenize(trimmed)?;
    let mut parser = Parser {
        tokens,
        pos: 0,
        depth: 0,
    };
    let value = parser.parse_expression()?;
    if parser.pos != parser.tokens.len() {
        let rest_tokens = &parser.tokens[parser.pos..];
        return Err(EvalError::TrailingInput(format!("{rest_tokens:?}")));
    }
    Ok(value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn evaluates_a_single_number() {
        assert_eq!(evaluate("42").unwrap(), 42.0);
        assert_eq!(evaluate("3.5").unwrap(), 3.5);
    }

    #[test]
    fn respects_operator_precedence() {
        assert_eq!(evaluate("2 + 3 * 4").unwrap(), 14.0);
        assert_eq!(evaluate("2 * 3 + 4").unwrap(), 10.0);
        assert_eq!(evaluate("10 - 4 / 2").unwrap(), 8.0);
    }

    #[test]
    fn respects_parentheses() {
        assert_eq!(evaluate("(2 + 3) * 4").unwrap(), 20.0);
        assert_eq!(evaluate("2 * (3 + (4 - 1))").unwrap(), 12.0);
    }

    #[test]
    fn supports_unary_minus_and_plus() {
        assert_eq!(evaluate("-5 + 3").unwrap(), -2.0);
        assert_eq!(evaluate("-(2 + 3)").unwrap(), -5.0);
        assert_eq!(evaluate("+5 - +2").unwrap(), 3.0);
        assert_eq!(evaluate("--5").unwrap(), 5.0);
    }

    #[test]
    fn ignores_whitespace() {
        assert_eq!(evaluate("  2   +   3  ").unwrap(), 5.0);
    }

    #[test]
    fn real_quadratic_formula_style_expression() {
        // (-(-3) + ((-3)*(-3) - 4*1*2)^0 ... se evita '^' (fuera de alcance),
        // pero sí se prueba una expresión realista con varios niveles de
        // anidamiento y signos, análoga a lo que un usuario escribiría.
        assert_eq!(evaluate("(10 - 2 * 3) / (1 + 1)").unwrap(), 2.0);
    }

    #[test]
    fn rejects_empty_expression() {
        assert_eq!(evaluate(""), Err(EvalError::EmptyExpression));
        assert_eq!(evaluate("   "), Err(EvalError::EmptyExpression));
    }

    #[test]
    fn rejects_unknown_characters() {
        assert_eq!(evaluate("2 + x"), Err(EvalError::UnexpectedCharacter('x')));
        assert_eq!(evaluate("2 ^ 3"), Err(EvalError::UnexpectedCharacter('^')));
    }

    #[test]
    fn rejects_incomplete_expressions() {
        assert_eq!(evaluate("2 +"), Err(EvalError::UnexpectedEndOfInput));
        assert_eq!(evaluate("("), Err(EvalError::UnexpectedEndOfInput));
        assert_eq!(evaluate("2 + (3"), Err(EvalError::ExpectedClosingParen));
    }

    #[test]
    fn rejects_trailing_input() {
        assert!(matches!(
            evaluate("2 + 3) "),
            Err(EvalError::TrailingInput(_))
        ));
    }

    #[test]
    fn rejects_division_by_zero() {
        assert_eq!(evaluate("1 / 0"), Err(EvalError::DivisionByZero));
        assert_eq!(evaluate("5 / (2 - 2)"), Err(EvalError::DivisionByZero));
    }

    #[test]
    fn accepts_nesting_up_to_the_limit() {
        let n = MAX_NESTING_DEPTH;
        let parens = format!("{}7{}", "(".repeat(n), ")".repeat(n));
        assert_eq!(evaluate(&parens).unwrap(), 7.0);
        let minus = format!("{}7", "-".repeat(n));
        assert_eq!(evaluate(&minus).unwrap(), 7.0);
    }

    #[test]
    fn rejects_nesting_beyond_the_limit_instead_of_overflowing_the_stack() {
        // Regresión: 10 000 paréntesis abortaban el proceso (stack overflow)
        // en el build de release — y con él, la app entera.
        let n = 10_000;
        let parens = format!("{}1{}", "(".repeat(n), ")".repeat(n));
        assert_eq!(evaluate(&parens), Err(EvalError::NestingTooDeep));
        let minus = format!("{}1", "-".repeat(n));
        assert_eq!(evaluate(&minus), Err(EvalError::NestingTooDeep));
        let mixed = format!("{}1", "-(".repeat(n));
        assert_eq!(evaluate(&mixed), Err(EvalError::NestingTooDeep));
        let one_past = format!(
            "{}1{}",
            "(".repeat(MAX_NESTING_DEPTH + 1),
            ")".repeat(MAX_NESTING_DEPTH + 1)
        );
        assert_eq!(evaluate(&one_past), Err(EvalError::NestingTooDeep));
    }

    #[test]
    fn nesting_depth_is_not_cumulative_across_siblings() {
        // Cada paréntesis cerrado libera su nivel: muchos grupos hermanos
        // no deben contar como anidamiento.
        let siblings = vec!["(1)"; 1_000].join(" + ");
        assert_eq!(evaluate(&siblings).unwrap(), 1_000.0);
    }

    #[test]
    fn error_messages_are_human_readable_in_spanish() {
        assert_eq!(
            evaluate("").unwrap_err().to_string(),
            "La expresión está vacía"
        );
        assert_eq!(
            evaluate("1/0").unwrap_err().to_string(),
            "División por cero"
        );
    }
}
