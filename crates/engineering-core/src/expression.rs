//! Expresiones aritméticas (M08).
//!
//! Primera porción: números decimales, `+ - * /`, paréntesis y menos
//! unario. Segunda porción (ADR-0007, variables en un documento): el parser
//! construye un árbol (`Expr`) en vez de evaluar al vuelo, para poder ver
//! qué nombres usa una expresión antes de evaluarla (grafo de dependencias,
//! `sheet.rs`). Añade potencias `^`, notación científica (`4.7e3`),
//! variables, constantes (`pi`, `e`) y funciones de un argumento (`sqrt`,
//! `sin`, `cos`, `tan`, `exp`, `ln`, `log10`, `abs`). Sin unidades todavía.
//!
//! Parser propio (no un crate de evaluación de strings): el árbol es la base
//! sobre la que se añaden unidades y alcances (ADR-0005, ADR-0007).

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
    /// La expresión anida paréntesis, signos u operaciones más allá de
    /// [`MAX_NESTING_DEPTH`]. Sin este límite, la recursión desbordaba la
    /// pila (~10 000 niveles en release) y abortaba el proceso completo de
    /// la app — no solo el cálculo.
    NestingTooDeep,
    /// Un nombre que no está definido (en `evaluate`, que no conoce
    /// variables, cualquier nombre que no sea una constante).
    UndefinedVariable(String),
    /// Una llamada `f(...)` a una función que no existe.
    UnknownFunction(String),
    /// El resultado no es un real finito (raíz de un negativo, ln(0),
    /// desbordamiento).
    NotFinite,
}

/// Profundidad máxima del árbol (paréntesis, signos y operaciones
/// encadenadas). Muy por encima de cualquier expresión escrita a mano y muy
/// por debajo del punto en que la recursión desborda la pila en un hilo de
/// 1 MB en debug.
pub const MAX_NESTING_DEPTH: usize = 256;
/// Tope de profundidad para cadenas de operaciones binarias (`1+1+…`), que
/// el parser lee en bucle pero forman un árbol profundo por la izquierda.
pub const MAX_TREE_DEPTH: usize = 2048;

/// Idioma del mensaje de diagnóstico (ADR-0009). El error en sí no cambia;
/// solo su texto para la persona que lo lee.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Lang {
    #[default]
    Es,
    En,
}

impl Lang {
    /// Etiqueta BCP 47 de la interfaz ("es", "en", "en-US"…). Cualquier
    /// etiqueta inglesa da inglés; el resto, español (el idioma por defecto).
    pub fn from_tag(tag: &str) -> Lang {
        let primary = tag.split(['-', '_']).next().unwrap_or("");
        if primary.eq_ignore_ascii_case("en") {
            Lang::En
        } else {
            Lang::Es
        }
    }
}

impl EvalError {
    /// Mensaje para mostrar en la interfaz, en el idioma pedido.
    pub fn message(&self, lang: Lang) -> String {
        match (lang, self) {
            (Lang::Es, EvalError::EmptyExpression) => "La expresión está vacía".into(),
            (Lang::En, EvalError::EmptyExpression) => "The expression is empty".into(),
            (Lang::Es, EvalError::UnexpectedCharacter(c)) => format!("Carácter inesperado: '{c}'"),
            (Lang::En, EvalError::UnexpectedCharacter(c)) => format!("Unexpected character: '{c}'"),
            (Lang::Es, EvalError::UnexpectedEndOfInput) => {
                "La expresión termina de forma incompleta".into()
            }
            (Lang::En, EvalError::UnexpectedEndOfInput) => "The expression is incomplete".into(),
            (Lang::Es, EvalError::ExpectedClosingParen) => {
                "Falta un paréntesis de cierre ')'".into()
            }
            (Lang::En, EvalError::ExpectedClosingParen) => {
                "A closing parenthesis ')' is missing".into()
            }
            (Lang::Es, EvalError::TrailingInput(rest)) => {
                format!("Texto inesperado al final: '{rest}'")
            }
            (Lang::En, EvalError::TrailingInput(rest)) => {
                format!("Unexpected text at the end: '{rest}'")
            }
            (Lang::Es, EvalError::DivisionByZero) => "División por cero".into(),
            (Lang::En, EvalError::DivisionByZero) => "Division by zero".into(),
            (Lang::Es, EvalError::NestingTooDeep) => {
                format!("La expresión anida demasiados niveles (máximo {MAX_NESTING_DEPTH})")
            }
            (Lang::En, EvalError::NestingTooDeep) => {
                format!("The expression is nested too deeply (maximum {MAX_NESTING_DEPTH})")
            }
            (Lang::Es, EvalError::UndefinedVariable(n)) => format!("«{n}» no está definida"),
            (Lang::En, EvalError::UndefinedVariable(n)) => format!("'{n}' is not defined"),
            (Lang::Es, EvalError::UnknownFunction(n)) => format!("Función desconocida: «{n}»"),
            (Lang::En, EvalError::UnknownFunction(n)) => format!("Unknown function: '{n}'"),
            (Lang::Es, EvalError::NotFinite) => "El resultado no es un número real finito".into(),
            (Lang::En, EvalError::NotFinite) => "The result is not a finite real number".into(),
        }
    }
}

impl fmt::Display for EvalError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message(Lang::default()))
    }
}

impl std::error::Error for EvalError {}

/// Funciones de un argumento.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Func {
    Sqrt,
    Sin,
    Cos,
    Tan,
    Exp,
    Ln,
    Log10,
    Abs,
}

impl Func {
    pub const ALL: [(&'static str, Func); 8] = [
        ("sqrt", Func::Sqrt),
        ("sin", Func::Sin),
        ("cos", Func::Cos),
        ("tan", Func::Tan),
        ("exp", Func::Exp),
        ("ln", Func::Ln),
        ("log10", Func::Log10),
        ("abs", Func::Abs),
    ];

    fn by_name(name: &str) -> Option<Func> {
        Func::ALL.iter().find(|(n, _)| *n == name).map(|(_, f)| *f)
    }

    fn apply(self, x: f64) -> f64 {
        match self {
            Func::Sqrt => x.sqrt(),
            Func::Sin => x.sin(),
            Func::Cos => x.cos(),
            Func::Tan => x.tan(),
            Func::Exp => x.exp(),
            Func::Ln => x.ln(),
            Func::Log10 => x.log10(),
            Func::Abs => x.abs(),
        }
    }
}

/// Constantes con nombre.
pub const CONSTANTS: [(&str, f64); 2] = [("pi", std::f64::consts::PI), ("e", std::f64::consts::E)];

fn constant(name: &str) -> Option<f64> {
    CONSTANTS.iter().find(|(n, _)| *n == name).map(|(_, v)| *v)
}

/// Nombre reservado: una constante o una función no se pueden redefinir.
pub fn is_reserved(name: &str) -> bool {
    constant(name).is_some() || Func::by_name(name).is_some()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BinOp {
    Add,
    Sub,
    Mul,
    Div,
    Pow,
}

/// Árbol de una expresión.
#[derive(Debug, Clone, PartialEq)]
pub enum Expr {
    Num(f64),
    Var(String),
    Neg(Box<Expr>),
    Bin(BinOp, Box<Expr>, Box<Expr>),
    Call(Func, Box<Expr>),
}

impl Expr {
    /// Nombres que usa la expresión (sin constantes), en orden de primera
    /// aparición y sin repetir.
    pub fn variables(&self) -> Vec<String> {
        let mut out = Vec::new();
        let mut stack = vec![self];
        while let Some(e) = stack.pop() {
            match e {
                Expr::Num(_) => {}
                Expr::Var(n) => {
                    if constant(n).is_none() && !out.contains(n) {
                        out.push(n.clone());
                    }
                }
                Expr::Neg(a) | Expr::Call(_, a) => stack.push(a),
                // Derecha primero en la pila: la izquierda sale antes.
                Expr::Bin(_, a, b) => {
                    stack.push(b);
                    stack.push(a);
                }
            }
        }
        out
    }

    /// Evalúa con `lookup` para los nombres que no son constantes.
    pub fn eval(&self, lookup: &dyn Fn(&str) -> Option<f64>) -> Result<f64, EvalError> {
        let value = self.eval_inner(lookup)?;
        if value.is_finite() {
            Ok(value)
        } else {
            Err(EvalError::NotFinite)
        }
    }

    fn eval_inner(&self, lookup: &dyn Fn(&str) -> Option<f64>) -> Result<f64, EvalError> {
        Ok(match self {
            Expr::Num(n) => *n,
            Expr::Var(name) => constant(name)
                .or_else(|| lookup(name))
                .ok_or_else(|| EvalError::UndefinedVariable(name.clone()))?,
            Expr::Neg(a) => -a.eval_inner(lookup)?,
            Expr::Call(f, a) => f.apply(a.eval_inner(lookup)?),
            Expr::Bin(op, a, b) => {
                let x = a.eval_inner(lookup)?;
                let y = b.eval_inner(lookup)?;
                match op {
                    BinOp::Add => x + y,
                    BinOp::Sub => x - y,
                    BinOp::Mul => x * y,
                    BinOp::Div => {
                        if y == 0.0 {
                            return Err(EvalError::DivisionByZero);
                        }
                        x / y
                    }
                    BinOp::Pow => x.powf(y),
                }
            }
        })
    }
}

#[derive(Debug, Clone, PartialEq)]
enum Token {
    Number(f64),
    Ident(String),
    Plus,
    Minus,
    Star,
    Slash,
    Caret,
    LParen,
    RParen,
}

/// Primer carácter de un nombre: letra (también griega) o `_`.
pub fn is_name_start(c: char) -> bool {
    c.is_alphabetic() || c == '_'
}

fn is_name_char(c: char) -> bool {
    c.is_alphanumeric() || c == '_'
}

fn tokenize(input: &str) -> Result<Vec<Token>, EvalError> {
    let mut tokens = Vec::new();
    let chars: Vec<char> = input.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        let single = match c {
            '+' => Some(Token::Plus),
            '-' => Some(Token::Minus),
            '*' => Some(Token::Star),
            '/' => Some(Token::Slash),
            '^' => Some(Token::Caret),
            '(' => Some(Token::LParen),
            ')' => Some(Token::RParen),
            _ => None,
        };
        if let Some(t) = single {
            tokens.push(t);
            i += 1;
            continue;
        }
        if c.is_whitespace() {
            i += 1;
        } else if c.is_ascii_digit() || c == '.' {
            let start = i;
            while i < chars.len() && (chars[i].is_ascii_digit() || chars[i] == '.') {
                i += 1;
            }
            // Notación científica: 4.7e3, 1E-6 (la `e` sola sigue siendo la
            // constante; solo es exponente si le sigue una cifra).
            if i < chars.len() && (chars[i] == 'e' || chars[i] == 'E') {
                let mut j = i + 1;
                if j < chars.len() && (chars[j] == '+' || chars[j] == '-') {
                    j += 1;
                }
                if j < chars.len() && chars[j].is_ascii_digit() {
                    i = j;
                    while i < chars.len() && chars[i].is_ascii_digit() {
                        i += 1;
                    }
                }
            }
            let raw: String = chars[start..i].iter().collect();
            let value = raw
                .parse::<f64>()
                .map_err(|_| EvalError::UnexpectedCharacter(chars[start]))?;
            tokens.push(Token::Number(value));
        } else if is_name_start(c) {
            let start = i;
            while i < chars.len() && is_name_char(chars[i]) {
                i += 1;
            }
            tokens.push(Token::Ident(chars[start..i].iter().collect()));
        } else {
            return Err(EvalError::UnexpectedCharacter(c));
        }
    }
    Ok(tokens)
}

/// ¿Es `s` un nombre válido (una sola palabra de letras, cifras o `_` que
/// empieza por letra o `_`)?
pub fn is_valid_name(s: &str) -> bool {
    let mut chars = s.chars();
    matches!(chars.next(), Some(c) if is_name_start(c)) && chars.all(is_name_char)
}

struct Parser {
    tokens: Vec<Token>,
    pos: usize,
    depth: usize,
}

/// Nodo con la profundidad de su subárbol (para cortar árboles que
/// desbordarían la pila al evaluarlos o liberarlos).
type Node = (Expr, usize);

fn bin(op: BinOp, a: Node, b: Node) -> Result<Node, EvalError> {
    let depth = a.1.max(b.1) + 1;
    if depth > MAX_TREE_DEPTH {
        return Err(EvalError::NestingTooDeep);
    }
    Ok((Expr::Bin(op, Box::new(a.0), Box::new(b.0)), depth))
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
        let tok = self.tokens.get(self.pos).cloned();
        self.pos += 1;
        tok
    }

    // expression := term (('+' | '-') term)*
    fn parse_expression(&mut self) -> Result<Node, EvalError> {
        let mut left = self.parse_term()?;
        loop {
            let op = match self.peek() {
                Some(Token::Plus) => BinOp::Add,
                Some(Token::Minus) => BinOp::Sub,
                _ => break,
            };
            self.advance();
            let right = self.parse_term()?;
            left = bin(op, left, right)?;
        }
        Ok(left)
    }

    // term := unary (('*' | '/') unary)*
    fn parse_term(&mut self) -> Result<Node, EvalError> {
        let mut left = self.parse_unary()?;
        loop {
            let op = match self.peek() {
                Some(Token::Star) => BinOp::Mul,
                Some(Token::Slash) => BinOp::Div,
                _ => break,
            };
            self.advance();
            let right = self.parse_unary()?;
            left = bin(op, left, right)?;
        }
        Ok(left)
    }

    // unary := ('-' | '+') unary | power      (-2^2 = -(2^2), como en matemáticas)
    fn parse_unary(&mut self) -> Result<Node, EvalError> {
        match self.peek() {
            Some(Token::Minus) | Some(Token::Plus) => {
                let negate = matches!(self.advance(), Some(Token::Minus));
                self.enter()?;
                let (inner, depth) = self.parse_unary()?;
                self.leave();
                Ok(if negate {
                    (Expr::Neg(Box::new(inner)), depth + 1)
                } else {
                    (inner, depth)
                })
            }
            _ => self.parse_power(),
        }
    }

    // power := primary ('^' unary)?           (asociativa a la derecha: 2^3^2 = 2^9)
    fn parse_power(&mut self) -> Result<Node, EvalError> {
        let base = self.parse_primary()?;
        if matches!(self.peek(), Some(Token::Caret)) {
            self.advance();
            self.enter()?;
            let exponent = self.parse_unary()?;
            self.leave();
            return bin(BinOp::Pow, base, exponent);
        }
        Ok(base)
    }

    // primary := NUMBER | NAME | NAME '(' expression ')' | '(' expression ')'
    fn parse_primary(&mut self) -> Result<Node, EvalError> {
        match self.advance() {
            Some(Token::Number(n)) => Ok((Expr::Num(n), 1)),
            Some(Token::Ident(name)) => {
                if !matches!(self.peek(), Some(Token::LParen)) {
                    return Ok((Expr::Var(name), 1));
                }
                let func = Func::by_name(&name).ok_or(EvalError::UnknownFunction(name))?;
                self.advance();
                self.enter()?;
                let (arg, depth) = self.parse_expression()?;
                self.leave();
                match self.advance() {
                    Some(Token::RParen) => Ok((Expr::Call(func, Box::new(arg)), depth + 1)),
                    _ => Err(EvalError::ExpectedClosingParen),
                }
            }
            Some(Token::LParen) => {
                self.enter()?;
                let value = self.parse_expression()?;
                self.leave();
                match self.advance() {
                    Some(Token::RParen) => Ok(value),
                    _ => Err(EvalError::ExpectedClosingParen),
                }
            }
            Some(_) | None => Err(EvalError::UnexpectedEndOfInput),
        }
    }
}

/// Construye el árbol de una expresión.
pub fn parse(input: &str) -> Result<Expr, EvalError> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Err(EvalError::EmptyExpression);
    }
    let mut parser = Parser {
        tokens: tokenize(trimmed)?,
        pos: 0,
        depth: 0,
    };
    let (expr, _) = parser.parse_expression()?;
    if parser.pos != parser.tokens.len() {
        let rest = &parser.tokens[parser.pos..];
        return Err(EvalError::TrailingInput(format!("{rest:?}")));
    }
    Ok(expr)
}

/// Evalúa una expresión sin variables (solo constantes) y devuelve su valor.
pub fn evaluate(input: &str) -> Result<f64, EvalError> {
    parse(input)?.eval(&|_| None)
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
    fn real_nested_expression() {
        assert_eq!(evaluate("(10 - 2 * 3) / (1 + 1)").unwrap(), 2.0);
    }

    #[test]
    fn powers_are_right_associative_and_bind_tighter_than_unary_minus() {
        assert_eq!(evaluate("2 ^ 10").unwrap(), 1024.0);
        assert_eq!(evaluate("2 ^ 3 ^ 2").unwrap(), 512.0);
        assert_eq!(evaluate("-2 ^ 2").unwrap(), -4.0);
        assert_eq!(evaluate("2 ^ -1").unwrap(), 0.5);
        assert_eq!(evaluate("(1 + 1) ^ 3 * 2").unwrap(), 16.0);
    }

    #[test]
    fn scientific_notation() {
        assert_eq!(evaluate("4.7e3").unwrap(), 4700.0);
        assert_eq!(evaluate("1E-3 * 2").unwrap(), 0.002);
        assert_eq!(evaluate("2.5e+2").unwrap(), 250.0);
    }

    #[test]
    fn constants_and_functions() {
        assert!((evaluate("sin(pi / 2)").unwrap() - 1.0).abs() < 1e-12);
        assert!((evaluate("ln(e)").unwrap() - 1.0).abs() < 1e-12);
        assert_eq!(evaluate("sqrt(16) + abs(-2)").unwrap(), 6.0);
        assert_eq!(evaluate("log10(1000)").unwrap(), 3.0);
        assert!((evaluate("2 * e").unwrap() - 2.0 * std::f64::consts::E).abs() < 1e-12);
    }

    #[test]
    fn variables_are_listed_without_constants_in_order() {
        let e = parse("V / R + pi * R - sqrt(I)").unwrap();
        assert_eq!(e.variables(), vec!["V", "R", "I"]);
        let lookup = |n: &str| match n {
            "V" => Some(10.0),
            "R" => Some(2.0),
            "I" => Some(4.0),
            _ => None,
        };
        let expected = 10.0 / 2.0 + std::f64::consts::PI * 2.0 - 2.0;
        assert!((e.eval(&lookup).unwrap() - expected).abs() < 1e-12);
    }

    #[test]
    fn greek_and_underscore_names() {
        let e = parse("ω_0 * τ").unwrap();
        assert_eq!(e.variables(), vec!["ω_0", "τ"]);
        assert!(is_valid_name("ω_0"));
        assert!(is_valid_name("_x1"));
        assert!(!is_valid_name("1x"));
        assert!(!is_valid_name("a b"));
        assert!(!is_valid_name(""));
    }

    #[test]
    fn rejects_unknown_names_functions_and_characters() {
        assert_eq!(
            evaluate("2 + x"),
            Err(EvalError::UndefinedVariable("x".into()))
        );
        assert_eq!(
            evaluate("foo(2)"),
            Err(EvalError::UnknownFunction("foo".into()))
        );
        assert_eq!(evaluate("2 # 3"), Err(EvalError::UnexpectedCharacter('#')));
    }

    #[test]
    fn non_finite_results_are_errors() {
        assert_eq!(evaluate("sqrt(-1)"), Err(EvalError::NotFinite));
        assert_eq!(evaluate("ln(0)"), Err(EvalError::NotFinite));
        assert_eq!(evaluate("10 ^ 400"), Err(EvalError::NotFinite));
    }

    #[test]
    fn reserved_names() {
        for n in ["pi", "e", "sqrt", "sin", "log10"] {
            assert!(is_reserved(n), "{n}");
        }
        assert!(!is_reserved("R"));
    }

    #[test]
    fn rejects_empty_expression() {
        assert_eq!(evaluate(""), Err(EvalError::EmptyExpression));
        assert_eq!(evaluate("   "), Err(EvalError::EmptyExpression));
    }

    #[test]
    fn rejects_incomplete_expressions() {
        assert_eq!(evaluate("2 +"), Err(EvalError::UnexpectedEndOfInput));
        assert_eq!(evaluate("("), Err(EvalError::UnexpectedEndOfInput));
        assert_eq!(evaluate("2 + (3"), Err(EvalError::ExpectedClosingParen));
        assert_eq!(evaluate("sqrt(2"), Err(EvalError::ExpectedClosingParen));
        assert_eq!(evaluate("2 ^"), Err(EvalError::UnexpectedEndOfInput));
    }

    #[test]
    fn rejects_trailing_input() {
        assert!(matches!(
            evaluate("2 + 3) "),
            Err(EvalError::TrailingInput(_))
        ));
        assert!(matches!(evaluate("2 x"), Err(EvalError::TrailingInput(_))));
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
        let powers = format!("{}2", "2^".repeat(n));
        assert_eq!(evaluate(&powers), Err(EvalError::NestingTooDeep));
        let one_past = format!(
            "{}1{}",
            "(".repeat(MAX_NESTING_DEPTH + 1),
            ")".repeat(MAX_NESTING_DEPTH + 1)
        );
        assert_eq!(evaluate(&one_past), Err(EvalError::NestingTooDeep));
    }

    #[test]
    fn long_operator_chains_are_capped_instead_of_overflowing_the_stack() {
        // Una cadena 1+1+…+1 se lee en bucle pero forma un árbol profundo:
        // sin tope, evaluarlo o liberarlo desbordaba la pila.
        let ok = vec!["1"; 1_000].join(" + ");
        assert_eq!(evaluate(&ok).unwrap(), 1_000.0);
        let too_long = vec!["1"; 100_000].join(" + ");
        assert_eq!(evaluate(&too_long), Err(EvalError::NestingTooDeep));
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

    #[test]
    fn lang_from_tag_accepts_regional_english_and_defaults_to_spanish() {
        assert_eq!(Lang::from_tag("en"), Lang::En);
        assert_eq!(Lang::from_tag("en-US"), Lang::En);
        assert_eq!(Lang::from_tag("EN_gb"), Lang::En);
        assert_eq!(Lang::from_tag("es"), Lang::Es);
        assert_eq!(Lang::from_tag(""), Lang::Es);
        assert_eq!(Lang::from_tag("fr"), Lang::Es);
    }

    #[test]
    fn every_error_has_a_distinct_english_message() {
        let errors = [
            EvalError::EmptyExpression,
            EvalError::UnexpectedCharacter('x'),
            EvalError::UnexpectedEndOfInput,
            EvalError::ExpectedClosingParen,
            EvalError::TrailingInput(")".into()),
            EvalError::DivisionByZero,
            EvalError::NestingTooDeep,
            EvalError::UndefinedVariable("x".into()),
            EvalError::UnknownFunction("f".into()),
            EvalError::NotFinite,
        ];
        for e in &errors {
            let es = e.message(Lang::Es);
            let en = e.message(Lang::En);
            assert_ne!(es, en, "{e:?} sin traducir");
            assert_eq!(es, e.to_string(), "Display sigue en español");
            assert!(en.is_ascii(), "mensaje inglés con texto español: {en}");
        }
        assert_eq!(
            evaluate("1/0").unwrap_err().message(Lang::En),
            "Division by zero"
        );
    }
}
