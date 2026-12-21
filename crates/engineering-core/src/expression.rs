//! Expresiones aritméticas (M08).
//!
//! Primera porción: números decimales, `+ - * /`, paréntesis y menos
//! unario. Segunda porción (ADR-0007, variables en un documento): el parser
//! construye un árbol (`Expr`) en vez de evaluar al vuelo, para poder ver
//! qué nombres usa una expresión antes de evaluarla (grafo de dependencias,
//! `sheet.rs`). Añade potencias `^`, notación científica (`4.7e3`),
//! variables, constantes (`pi`, `e`) y funciones de un argumento (`sqrt`,
//! `sin`, `cos`, `tan`, `exp`, `ln`, `log10`, `abs`). Sin unidades todavía.
//! Tercera porción (ADR-0007 §3): una referencia calificada `capítulo.nombre`
//! (un solo punto pegado, sin espacios) se tokeniza como un único nombre —
//! aquí es opaco, como cualquier otro `Var`; `sheet.rs` es quien conoce el
//! significado del punto (a qué capítulo se refiere).
//!
//! Parser propio (no un crate de evaluación de strings): el árbol es la base
//! sobre la que se añaden unidades y alcances (ADR-0005, ADR-0007).

use crate::units::{is_unit, unit, Dim, Quantity};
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
    /// Suma o resta de magnitudes de distinta dimensión (`2 m + 3 s`).
    IncompatibleUnits(String, String),
    /// Una función que solo admite valores sin unidades (`sin(2 m)`).
    FunctionNeedsDimensionless(String, String),
    /// Un exponente con unidades (`2 ^ (3 m)`).
    ExponentNeedsDimensionless(String),
    /// Potencia o raíz que no da exponentes enteros (`sqrt(2 m)`).
    NonIntegralPower(String),
}

/// Dimensión para un mensaje: «sin unidades» en lugar de `1`.
fn dim_text(d: &str, lang: Lang) -> String {
    match (d, lang) {
        ("1", Lang::Es) => "sin unidades".into(),
        ("1", Lang::En) => "no units".into(),
        _ => d.to_string(),
    }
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
            (l, EvalError::IncompatibleUnits(a, b)) => {
                let (a, b) = (dim_text(a, l), dim_text(b, l));
                match l {
                    Lang::Es => format!("Unidades incompatibles: {a} y {b}"),
                    Lang::En => format!("Incompatible units: {a} and {b}"),
                }
            }
            (l, EvalError::FunctionNeedsDimensionless(f, got)) => {
                let got = dim_text(got, l);
                match l {
                    Lang::Es => format!("{f}() necesita un valor sin unidades (recibió {got})"),
                    Lang::En => format!("{f}() needs a value without units (got {got})"),
                }
            }
            (Lang::Es, EvalError::ExponentNeedsDimensionless(got)) => {
                format!("El exponente debe ser sin unidades (es {got})")
            }
            (Lang::En, EvalError::ExponentNeedsDimensionless(got)) => {
                format!("The exponent must have no units (it is {got})")
            }
            (Lang::Es, EvalError::NonIntegralPower(d)) => {
                format!("Esa potencia de {d} no da unidades con exponentes enteros")
            }
            (Lang::En, EvalError::NonIntegralPower(d)) => {
                format!("That power of {d} does not give whole unit exponents")
            }
        }
    }
}

impl fmt::Display for EvalError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message(Lang::default()))
    }
}

impl std::error::Error for EvalError {}

impl crate::contract::Diagnostic for EvalError {
    // Los métodos inherentes ganan siempre sobre los de un trait con el
    // mismo nombre: esto llama al `message` de arriba, no se recursiona.
    fn message(&self, lang: Lang) -> String {
        self.message(lang)
    }
}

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

    pub fn name(self) -> &'static str {
        Func::ALL
            .iter()
            .find(|(_, f)| *f == self)
            .map(|(n, _)| *n)
            .unwrap_or("")
    }

    /// Aplica la función a una magnitud: `abs` conserva la unidad, `sqrt`
    /// la parte por la mitad; el resto solo admite valores sin unidades.
    fn apply_quantity(self, q: Quantity) -> Result<Quantity, EvalError> {
        match self {
            Func::Abs => Ok(Quantity {
                value: q.value.abs(),
                dim: q.dim,
            }),
            Func::Sqrt => {
                let dim = q
                    .dim
                    .pow(0.5)
                    .ok_or_else(|| EvalError::NonIntegralPower(q.dim.to_string()))?;
                Ok(Quantity {
                    value: q.value.sqrt(),
                    dim,
                })
            }
            _ if !q.dim.is_none() => Err(EvalError::FunctionNeedsDimensionless(
                self.name().to_string(),
                q.dim.to_string(),
            )),
            _ => Ok(Quantity::number(self.apply(q.value))),
        }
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
    /// Unidad escrita tras un número (`4.7 kΩ`): siempre la unidad, aunque
    /// exista una variable con ese nombre.
    Unit(String),
    /// Un nombre: variable del documento, constante o, si no hay variable
    /// con ese nombre, unidad (`9.81 m/s^2`: `s` es el segundo).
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
                Expr::Num(_) | Expr::Unit(_) => {}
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

    /// Evalúa con `lookup` para las variables del documento. Devuelve la
    /// magnitud en SI con su dimensión.
    pub fn eval(&self, lookup: &dyn Fn(&str) -> Option<Quantity>) -> Result<Quantity, EvalError> {
        let q = self.eval_inner(lookup)?;
        if q.value.is_finite() {
            Ok(q)
        } else {
            Err(EvalError::NotFinite)
        }
    }

    /// Evaluación en post-orden con pila explícita: la profundidad del árbol
    /// no consume pila del hilo (con unidades, cada nivel recursivo pesaba
    /// lo bastante para desbordar 2 MB con 1 000 sumandos en debug).
    fn eval_inner(&self, lookup: &dyn Fn(&str) -> Option<Quantity>) -> Result<Quantity, EvalError> {
        enum Task<'a> {
            Visit(&'a Expr),
            Apply(&'a Expr),
        }
        let mut tasks = vec![Task::Visit(self)];
        let mut vals: Vec<Quantity> = Vec::new();
        while let Some(task) = tasks.pop() {
            match task {
                Task::Visit(e) => match e {
                    Expr::Num(n) => vals.push(Quantity::number(*n)),
                    Expr::Unit(name) => vals.push(
                        unit(name).ok_or_else(|| EvalError::UndefinedVariable(name.clone()))?,
                    ),
                    Expr::Var(name) => vals.push(
                        constant(name)
                            .map(Quantity::number)
                            .or_else(|| lookup(name))
                            .or_else(|| unit(name))
                            .ok_or_else(|| EvalError::UndefinedVariable(name.clone()))?,
                    ),
                    Expr::Neg(a) | Expr::Call(_, a) => {
                        tasks.push(Task::Apply(e));
                        tasks.push(Task::Visit(a));
                    }
                    Expr::Bin(_, a, b) => {
                        tasks.push(Task::Apply(e));
                        tasks.push(Task::Visit(b));
                        tasks.push(Task::Visit(a));
                    }
                },
                Task::Apply(e) => {
                    let result = match e {
                        Expr::Neg(_) => {
                            let q = vals.pop().expect("operando");
                            Quantity {
                                value: -q.value,
                                dim: q.dim,
                            }
                        }
                        Expr::Call(f, _) => f.apply_quantity(vals.pop().expect("argumento"))?,
                        Expr::Bin(op, _, _) => {
                            let y = vals.pop().expect("operando derecho");
                            let x = vals.pop().expect("operando izquierdo");
                            binary(*op, x, y)?
                        }
                        _ => unreachable!("solo nodos con hijos se aplican"),
                    };
                    vals.push(result);
                }
            }
        }
        Ok(vals.pop().expect("un resultado"))
    }
}

/// Una operación binaria entre magnitudes, con su regla dimensional.
fn binary(op: BinOp, x: Quantity, y: Quantity) -> Result<Quantity, EvalError> {
    let overflow = || EvalError::NonIntegralPower(x.dim.to_string());
    Ok(match op {
        BinOp::Add | BinOp::Sub => {
            if x.dim != y.dim {
                return Err(EvalError::IncompatibleUnits(
                    x.dim.to_string(),
                    y.dim.to_string(),
                ));
            }
            let value = if op == BinOp::Add {
                x.value + y.value
            } else {
                x.value - y.value
            };
            Quantity { value, dim: x.dim }
        }
        BinOp::Mul => Quantity {
            value: x.value * y.value,
            dim: x.dim.times(y.dim).ok_or_else(overflow)?,
        },
        BinOp::Div => {
            if y.value == 0.0 {
                return Err(EvalError::DivisionByZero);
            }
            Quantity {
                value: x.value / y.value,
                dim: x.dim.per(y.dim).ok_or_else(overflow)?,
            }
        }
        BinOp::Pow => {
            if !y.dim.is_none() {
                return Err(EvalError::ExponentNeedsDimensionless(y.dim.to_string()));
            }
            let dim = if x.dim.is_none() {
                Dim::NONE
            } else {
                x.dim
                    .pow(y.value)
                    .ok_or_else(|| EvalError::NonIntegralPower(x.dim.to_string()))?
            };
            Quantity {
                value: x.value.powf(y.value),
                dim,
            }
        }
    })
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
            // Punto medio (U+00B7): la forma en que se muestra un producto de
            // unidades ("kN·m", M14) — quien copia un resultado lo escribe
            // así; mismo significado que `*`.
            '*' | '·' => Some(Token::Star),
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
            // Referencia calificada `capítulo.nombre` (ADR-0007 §3): un
            // punto pegado, seguido de otro nombre — nunca un error de
            // tipeo ni un número (que ya se tokeniza aparte arriba).
            if i < chars.len() && chars[i] == '.' {
                let after = i + 1;
                if after < chars.len() && is_name_start(chars[after]) {
                    let mut j = after;
                    while j < chars.len() && is_name_char(chars[j]) {
                        j += 1;
                    }
                    tokens.push(Token::Ident(chars[start..j].iter().collect()));
                    i = j;
                    continue;
                }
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

    /// Unidad pegada a un número: `4.7 kΩ`, `3 m^2` (el exponente es solo de
    /// la unidad). Solo si el nombre es una unidad y no una llamada.
    fn parse_unit_suffix(&mut self) -> Result<Option<Node>, EvalError> {
        let Some(Token::Ident(name)) = self.peek() else {
            return Ok(None);
        };
        if !is_unit(name) || matches!(self.tokens.get(self.pos + 1), Some(Token::LParen)) {
            return Ok(None);
        }
        let name = name.clone();
        self.advance();
        let unit_node = (Expr::Unit(name), 1);
        if !matches!(self.peek(), Some(Token::Caret)) {
            return Ok(Some(unit_node));
        }
        self.advance();
        let negative = matches!(self.peek(), Some(Token::Minus));
        if negative {
            self.advance();
        }
        match self.advance() {
            Some(Token::Number(p)) => {
                let p = if negative { -p } else { p };
                Ok(Some(bin(BinOp::Pow, unit_node, (Expr::Num(p), 1))?))
            }
            _ => Err(EvalError::UnexpectedEndOfInput),
        }
    }

    // primary := NUMBER [UNIT ['^' ['-'] NUMBER]] | NAME | NAME '(' expression ')'
    //          | '(' expression ')'
    fn parse_primary(&mut self) -> Result<Node, EvalError> {
        match self.advance() {
            Some(Token::Number(n)) => match self.parse_unit_suffix()? {
                Some(u) => bin(BinOp::Mul, (Expr::Num(n), 1), u),
                None => Ok((Expr::Num(n), 1)),
            },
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

/// Evalúa una expresión sin variables (constantes y unidades) y devuelve su
/// magnitud en SI.
pub fn evaluate_quantity(input: &str) -> Result<Quantity, EvalError> {
    parse(input)?.eval(&|_| None)
}

/// Como `evaluate_quantity`, solo el valor en SI.
pub fn evaluate(input: &str) -> Result<f64, EvalError> {
    evaluate_quantity(input).map(|q| q.value)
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
    fn middle_dot_multiplies_like_a_star() {
        assert_eq!(evaluate("2·3").unwrap(), 6.0);
        let a = evaluate_quantity("5 kN·m").unwrap();
        let b = evaluate_quantity("5 kN*m").unwrap();
        assert_eq!(a, b);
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
            "V" => Some(Quantity::number(10.0)),
            "R" => Some(Quantity::number(2.0)),
            "I" => Some(Quantity::number(4.0)),
            _ => None,
        };
        let expected = 10.0 / 2.0 + std::f64::consts::PI * 2.0 - 2.0;
        assert!((e.eval(&lookup).unwrap().value - expected).abs() < 1e-12);
    }

    #[test]
    fn qualified_names_tokenize_as_a_single_opaque_name() {
        // "capA.V" es un único nombre (sheet.rs le da significado); aquí se
        // trata exactamente como cualquier otro nombre, sin partirlo.
        let e = parse("capA.V * 2").unwrap();
        assert_eq!(e.variables(), vec!["capA.V"]);
        let lookup = |n: &str| (n == "capA.V").then(|| Quantity::number(5.0));
        assert_eq!(e.eval(&lookup).unwrap().value, 10.0);
        // Un punto no pegado a dos nombres sigue siendo un carácter
        // inesperado (ni número, ni referencia calificada).
        assert_eq!(
            evaluate("capA. V"),
            Err(EvalError::UnexpectedCharacter('.'))
        );
        assert_eq!(
            evaluate("capA .V"),
            Err(EvalError::UnexpectedCharacter('.'))
        );
        // Los decimales no cambian: "3.5" sigue siendo un número, no "3" y
        // un punto calificando "5" (que ni siquiera empieza por letra).
        assert_eq!(evaluate("3.5").unwrap(), 3.5);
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
    fn units_after_numbers_and_as_names() {
        let q = evaluate_quantity("2.5 mA * 4.7 kΩ").unwrap();
        assert!((q.value - 11.75).abs() < 1e-9);
        assert_eq!(q.dim, unit("V").unwrap().dim);
        // `s` sin variable con ese nombre es el segundo.
        let a = evaluate_quantity("9.81 m/s^2 * 75 kg").unwrap();
        assert!((a.value - 735.75).abs() < 1e-9);
        assert_eq!(a.dim, unit("N").unwrap().dim);
        // El exponente tras una unidad es solo de la unidad.
        let area = evaluate_quantity("3 m^2").unwrap();
        assert_eq!(area.value, 3.0);
        assert_eq!(area.dim, unit("m").unwrap().dim.pow(2.0).unwrap());
        let per = evaluate_quantity("50 s^-1").unwrap();
        assert_eq!(per.dim, unit("Hz").unwrap().dim);
        // Velocidad: km/h a m/s.
        let v = evaluate_quantity("36 km / 1 h").unwrap();
        assert!((v.value - 10.0).abs() < 1e-9);
        // Ángulos sin dimensión.
        assert!((evaluate("sin(30 deg)").unwrap() - 0.5).abs() < 1e-12);
        // Una unidad tras un número gana a una variable con el mismo nombre.
        let lookup = |n: &str| (n == "V").then(|| Quantity::number(99.0));
        let q = parse("3 V").unwrap().eval(&lookup).unwrap();
        assert_eq!(q.value, 3.0);
        assert_eq!(q.dim, unit("V").unwrap().dim);
        // …y un nombre suelto es la variable si existe.
        let q = parse("V * 2").unwrap().eval(&lookup).unwrap();
        assert_eq!(q.value, 198.0);
        assert!(q.dim.is_none());
    }

    #[test]
    fn dimensional_errors() {
        assert!(matches!(
            evaluate("2 m + 3 s"),
            Err(EvalError::IncompatibleUnits(_, _))
        ));
        assert!(matches!(
            evaluate("2 m - 1"),
            Err(EvalError::IncompatibleUnits(_, _))
        ));
        assert!(matches!(
            evaluate("sin(2 m)"),
            Err(EvalError::FunctionNeedsDimensionless(_, _))
        ));
        assert!(matches!(
            evaluate("2 ^ (3 m)"),
            Err(EvalError::ExponentNeedsDimensionless(_))
        ));
        assert!(matches!(
            evaluate("sqrt(2 m)"),
            Err(EvalError::NonIntegralPower(_))
        ));
        let r = evaluate_quantity("sqrt(16 m^2)").unwrap();
        assert_eq!(r.value, 4.0);
        assert_eq!(r.dim, unit("m").unwrap().dim);
        assert_eq!(
            evaluate("2 m + 3 s").unwrap_err().message(Lang::Es),
            "Unidades incompatibles: m y s"
        );
        assert_eq!(
            evaluate("2 m + 1").unwrap_err().message(Lang::En),
            "Incompatible units: m and no units"
        );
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
            EvalError::IncompatibleUnits("m".into(), "s".into()),
            EvalError::FunctionNeedsDimensionless("sin".into(), "m".into()),
            EvalError::ExponentNeedsDimensionless("m".into()),
            EvalError::NonIntegralPower("m".into()),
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
