//! AST matemático de M07: traductor LaTeX → `Expr` (ADR-0012).

use crate::expression::{BinOp, EvalError, Expr, Func, Lang, MAX_NESTING_DEPTH, MAX_TREE_DEPTH};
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

/// Un comando que SÍ se reconoce, pero nunca empieza un primario (solo
/// tiene sentido en medio de una expresión: `\cdot`/`\times`/`\div` como
/// operador explícito, `\right` cerrando un `\left`). Encontrarlo donde
/// se espera un primario es `Unsupported`, nunca `UnknownCommand` — el
/// comando SÍ es conocido, solo está mal puesto (hallazgo de la revisión
/// final de la rama).
fn is_operator_command(cmd: &str) -> bool {
    matches!(cmd, "cdot" | "times" | "div" | "right")
}

/// Resultado de traducir un LaTeX: una expresión suelta, o una ecuación
/// con un solo `=` de nivel superior (ADR-0012).
#[derive(Debug, Clone, PartialEq)]
pub enum LatexAst {
    Expr(Expr),
    Equation { lhs: Expr, rhs: Expr },
}

impl LatexAst {
    /// `Expr(e)` delega a `e.variables()`. `Equation{lhs,rhs}` es
    /// `lhs.variables()` seguido de `rhs.variables()`, deduplicado entre
    /// los dos lados, en orden de primera aparición (lhs primero).
    pub fn variables(&self) -> Vec<String> {
        match self {
            LatexAst::Expr(e) => e.variables(),
            LatexAst::Equation { lhs, rhs } => {
                let mut out = lhs.variables();
                for v in rhs.variables() {
                    if !out.contains(&v) {
                        out.push(v);
                    }
                }
                out
            }
        }
    }
}

/// Nodo con la profundidad de su subárbol — mismo propósito que el `Node`
/// privado de `expression.rs::Parser` (cortar árboles que desbordarían la
/// pila), reutilizando los mismos `MAX_NESTING_DEPTH`/`MAX_TREE_DEPTH`.
type Node = (Expr, usize);

fn bin(op: BinOp, a: Node, b: Node) -> Result<Node, LatexError> {
    let depth = a.1.max(b.1) + 1;
    if depth > MAX_TREE_DEPTH {
        return Err(LatexError::Expr(EvalError::NestingTooDeep));
    }
    Ok((Expr::Bin(op, Box::new(a.0), Box::new(b.0)), depth))
}

struct Parser {
    s: Scanner,
    depth: usize,
}

impl Parser {
    fn new(input: &str) -> Parser {
        Parser {
            s: Scanner::new(input),
            depth: 0,
        }
    }

    fn enter(&mut self) -> Result<(), LatexError> {
        if self.depth >= MAX_NESTING_DEPTH {
            return Err(LatexError::Expr(EvalError::NestingTooDeep));
        }
        self.depth += 1;
        Ok(())
    }

    fn leave(&mut self) {
        self.depth -= 1;
    }

    /// Exige que el siguiente carácter sea `expected` (y lo consume). Si
    /// hay otro carácter, es `UnexpectedCharacter` — nunca "la expresión
    /// termina de forma incompleta", que sería falso si queda texto sin
    /// consumir; `UnexpectedEndOfInput` queda solo para el fin real del
    /// input (hallazgo de la revisión final de la rama).
    fn expect(&mut self, expected: char) -> Result<(), LatexError> {
        match self.s.advance() {
            Some(c) if c == expected => Ok(()),
            Some(c) => Err(LatexError::Expr(EvalError::UnexpectedCharacter(c))),
            None => Err(LatexError::Expr(EvalError::UnexpectedEndOfInput)),
        }
    }

    /// `ecuación := expresión ('=' expresión)?`. Más de un `=` de nivel
    /// superior es `Unsupported` (ADR-0012) — una ecuación con un solo
    /// lado nunca tiene un segundo `=` suelto al final.
    fn parse_equation(&mut self) -> Result<LatexAst, LatexError> {
        let (lhs, _) = self.parse_expression()?;
        self.s.skip_ws();
        let ast = if self.s.peek() == Some('=') {
            self.s.advance();
            let (rhs, _) = self.parse_expression()?;
            self.s.skip_ws();
            if self.s.peek() == Some('=') {
                return Err(LatexError::Unsupported("=".into()));
            }
            LatexAst::Equation { lhs, rhs }
        } else {
            LatexAst::Expr(lhs)
        };
        self.s.skip_ws();
        if !self.s.eof() {
            let rest: String = self.s.chars[self.s.pos..].iter().collect();
            return Err(LatexError::Expr(EvalError::TrailingInput(rest)));
        }
        Ok(ast)
    }

    // expresión := término (('+' | '-') término)*
    fn parse_expression(&mut self) -> Result<Node, LatexError> {
        let mut left = self.parse_term()?;
        loop {
            self.s.skip_ws();
            let op = match self.s.peek() {
                Some('+') => BinOp::Add,
                Some('-') => BinOp::Sub,
                _ => break,
            };
            self.s.advance();
            let right = self.parse_term()?;
            left = bin(op, left, right)?;
        }
        Ok(left)
    }

    // término := factor (('\cdot'|'\times'|'\div') factor | factor_implícito)*
    fn parse_term(&mut self) -> Result<Node, LatexError> {
        let mut left = self.parse_unary()?;
        loop {
            self.s.skip_ws();
            match self.s.peek() {
                Some('*') => return Err(LatexError::Unsupported("*".into())),
                Some('/') => return Err(LatexError::Unsupported("/".into())),
                _ => {}
            }
            if let Some(op) = self.match_explicit_mul_op() {
                let right = self.parse_unary()?;
                left = bin(op, left, right)?;
                continue;
            }
            if self.can_start_factor() {
                let right = self.parse_unary()?;
                left = bin(BinOp::Mul, left, right)?;
                continue;
            }
            break;
        }
        Ok(left)
    }

    /// `\cdot`/`\times` → `Mul`; `\div` → `Div`. No consume nada si no
    /// matchea (deja el `\` para que lo lea otra producción).
    fn match_explicit_mul_op(&mut self) -> Option<BinOp> {
        self.s.skip_ws();
        if self.s.peek() != Some('\\') {
            return None;
        }
        let save = self.s.pos;
        self.s.advance();
        match self.s.read_command().as_deref() {
            Some("cdot") | Some("times") => Some(BinOp::Mul),
            Some("div") => Some(BinOp::Div),
            _ => {
                self.s.pos = save;
                None
            }
        }
    }

    /// ¿El siguiente token (sin consumirlo) puede empezar un `primario`?
    /// Usado por `parse_term` para la multiplicación implícita. Nunca
    /// `+`/`-`/`=`/cierre de grupo/fin de input/otro operador.
    fn can_start_factor(&mut self) -> bool {
        self.s.skip_ws();
        match self.s.peek() {
            Some(c) if c.is_ascii_digit() => true,
            Some(c) if c.is_ascii_alphabetic() => true,
            Some('(') => true,
            Some('\\') => {
                let save = self.s.pos;
                self.s.advance();
                let cmd = self.s.read_command();
                self.s.pos = save;
                matches!(
                    cmd.as_deref(),
                    Some("sqrt")
                        | Some("frac")
                        | Some("left")
                        | Some("sin")
                        | Some("cos")
                        | Some("tan")
                        | Some("ln")
                        | Some("exp")
                        | Some("log")
                        | Some("pi")
                ) || cmd.as_deref().and_then(greek_char).is_some()
            }
            _ => false,
        }
    }

    // unario := ('-' | '+') unario | potencia
    fn parse_unary(&mut self) -> Result<Node, LatexError> {
        self.s.skip_ws();
        match self.s.peek() {
            Some('-') | Some('+') => {
                let negate = self.s.peek() == Some('-');
                self.s.advance();
                self.enter()?;
                let (inner, d) = self.parse_unary()?;
                self.leave();
                if negate {
                    let depth = d + 1;
                    if depth > MAX_TREE_DEPTH {
                        return Err(LatexError::Expr(EvalError::NestingTooDeep));
                    }
                    Ok((Expr::Neg(Box::new(inner)), depth))
                } else {
                    Ok((inner, d))
                }
            }
            _ => self.parse_power(),
        }
    }

    // potencia := primario ('^' exponente)?
    fn parse_power(&mut self) -> Result<Node, LatexError> {
        let base = self.parse_primary()?;
        self.s.skip_ws();
        if self.s.peek() == Some('^') {
            self.s.advance();
            self.enter()?;
            let exponent = self.parse_exponent_arg()?;
            self.leave();
            return bin(BinOp::Pow, base, exponent);
        }
        Ok(base)
    }

    /// `exponente := grupo | NÚMERO-de-un-dígito | NOMBRE-de-un-token` —
    /// un exponente sin llaves toma exactamente un token (ADR-0012).
    fn parse_exponent_arg(&mut self) -> Result<Node, LatexError> {
        self.s.skip_ws();
        if self.s.peek() == Some('{') {
            return self.parse_group();
        }
        match self.s.advance() {
            Some(c) if c.is_ascii_digit() => Ok((Expr::Num((c as u8 - b'0') as f64), 1)),
            Some(c) if c.is_ascii_alphabetic() => Ok((Expr::Var(c.to_string()), 1)),
            Some('\\') => {
                let Some(cmd) = self.s.read_command() else {
                    return Err(LatexError::Unsupported("\\".into()));
                };
                if cmd == "pi" {
                    return Ok((Expr::Var("pi".into()), 1));
                }
                if is_operator_command(&cmd) {
                    return Err(LatexError::Unsupported(format!("\\{cmd}")));
                }
                match greek_char(&cmd) {
                    Some(gc) => Ok((Expr::Var(gc.to_string()), 1)),
                    None => Err(LatexError::UnknownCommand(cmd)),
                }
            }
            Some(c) => Err(LatexError::Unsupported(c.to_string())),
            None => Err(LatexError::Expr(EvalError::UnexpectedEndOfInput)),
        }
    }

    // primario := NÚMERO | NOMBRE | '\sqrt' ... | '\frac' ... | FUNC ...
    //           | '(' expresión ')'
    fn parse_primary(&mut self) -> Result<Node, LatexError> {
        self.s.skip_ws();
        if let Some(n) = self.s.read_number() {
            return Ok((Expr::Num(n), 1));
        }
        match self.s.peek() {
            Some('(') => self.parse_bare_parens(),
            Some('\\') => self.parse_command_primary(),
            Some(c) if c.is_ascii_alphabetic() => {
                self.s.advance();
                self.parse_name_with_subscript(c.to_string())
            }
            Some(c) => Err(LatexError::Unsupported(c.to_string())),
            None => Err(LatexError::Expr(EvalError::UnexpectedEndOfInput)),
        }
    }

    fn parse_bare_parens(&mut self) -> Result<Node, LatexError> {
        self.s.advance(); // '('
        self.enter()?;
        let node = self.parse_expression()?;
        self.leave();
        self.s.skip_ws();
        match self.s.advance() {
            Some(')') => Ok(node),
            _ => Err(LatexError::Expr(EvalError::ExpectedClosingParen)),
        }
    }

    // grupo := '{' expresión '}'
    fn parse_group(&mut self) -> Result<Node, LatexError> {
        self.s.skip_ws();
        self.expect('{')?;
        self.enter()?;
        let node = self.parse_expression()?;
        self.leave();
        self.s.skip_ws();
        self.expect('}')?;
        Ok(node)
    }

    /// grupo_o_parén := grupo | '(' expresión ')' | '\left(' expresión '\right)'
    fn parse_group_or_parens(&mut self) -> Result<Node, LatexError> {
        self.s.skip_ws();
        match self.s.peek() {
            Some('{') => self.parse_group(),
            Some('(') => self.parse_bare_parens(),
            Some('\\') => {
                let save = self.s.pos;
                self.s.advance();
                match self.s.read_command().as_deref() {
                    Some("left") => self.parse_left_group(),
                    _ => {
                        self.s.pos = save;
                        Err(LatexError::Expr(EvalError::UnexpectedCharacter('\\')))
                    }
                }
            }
            Some(c) => Err(LatexError::Expr(EvalError::UnexpectedCharacter(c))),
            None => Err(LatexError::Expr(EvalError::UnexpectedEndOfInput)),
        }
    }

    /// Ya se consumió `\left`; exige `(`, la expresión, y `\right)`.
    /// Cualquier otro delimitador después de `\left` es `Unsupported`
    /// (ADR-0012: solo `\left(`/`\right)` están soportados).
    fn parse_left_group(&mut self) -> Result<Node, LatexError> {
        self.s.skip_ws();
        match self.s.advance() {
            Some('(') => {}
            other => {
                return Err(LatexError::Unsupported(format!(
                    "\\left{}",
                    other.map(|c| c.to_string()).unwrap_or_default()
                )))
            }
        }
        self.enter()?;
        let node = self.parse_expression()?;
        self.leave();
        self.s.skip_ws();
        match self.s.advance() {
            Some('\\') => match self.s.read_command().as_deref() {
                Some("right") => {
                    self.s.skip_ws();
                    match self.s.advance() {
                        Some(')') => Ok(node),
                        _ => Err(LatexError::Expr(EvalError::ExpectedClosingParen)),
                    }
                }
                _ => Err(LatexError::Expr(EvalError::ExpectedClosingParen)),
            },
            _ => Err(LatexError::Expr(EvalError::ExpectedClosingParen)),
        }
    }

    /// Un comando que empieza un primario: `\pi`, `\sqrt`, `\frac`, una
    /// función, `\left`, o una letra griega. `\pm`/`\mp` son
    /// `Unsupported` explícito; cualquier otro comando es
    /// `UnknownCommand` (ADR-0012).
    fn parse_command_primary(&mut self) -> Result<Node, LatexError> {
        self.s.advance(); // '\'
        let Some(cmd) = self.s.read_command() else {
            return Err(LatexError::Unsupported("\\".into()));
        };
        match cmd.as_str() {
            "pi" => Ok((Expr::Var("pi".into()), 1)),
            "sqrt" => self.parse_sqrt(),
            "frac" => self.parse_frac(),
            "sin" => self.parse_func_call(Func::Sin),
            "cos" => self.parse_func_call(Func::Cos),
            "tan" => self.parse_func_call(Func::Tan),
            "ln" => self.parse_func_call(Func::Ln),
            "exp" => self.parse_func_call(Func::Exp),
            "log" => self.parse_log(),
            "left" => self.parse_left_group(),
            "pm" | "mp" => Err(LatexError::Unsupported(format!("\\{cmd}"))),
            _ if is_operator_command(&cmd) => Err(LatexError::Unsupported(format!("\\{cmd}"))),
            _ => match greek_char(&cmd) {
                Some(c) => self.parse_name_with_subscript(c.to_string()),
                None => Err(LatexError::UnknownCommand(cmd)),
            },
        }
    }

    // '\sqrt' grupo | '\sqrt' '[' expresión ']' grupo
    fn parse_sqrt(&mut self) -> Result<Node, LatexError> {
        self.s.skip_ws();
        if self.s.peek() == Some('[') {
            self.s.advance();
            self.enter()?;
            // Se guarda el `Node` completo (valor Y profundidad real) —
            // descartar la profundidad aquí (como hacía una versión
            // anterior) deja que MAX_TREE_DEPTH nunca se dispare, porque
            // cada \sqrt[...] anidado reportaría profundidad 1 sin
            // importar cuán profundo fuera su índice real (hallazgo de
            // la revisión final de la rama).
            let index = self.parse_expression()?;
            self.leave();
            self.s.skip_ws();
            match self.s.advance() {
                Some(']') => {}
                _ => return Err(LatexError::Expr(EvalError::ExpectedClosingParen)),
            }
            let radicand = self.parse_group()?;
            let one = (Expr::Num(1.0), 1);
            let exponent = bin(BinOp::Div, one, index)?;
            return bin(BinOp::Pow, radicand, exponent);
        }
        let (radicand, d) = self.parse_group()?;
        Ok((Expr::Call(Func::Sqrt, Box::new(radicand)), d + 1))
    }

    // '\frac' grupo grupo
    fn parse_frac(&mut self) -> Result<Node, LatexError> {
        let num = self.parse_group()?;
        let den = self.parse_group()?;
        bin(BinOp::Div, num, den)
    }

    fn parse_func_call(&mut self, func: Func) -> Result<Node, LatexError> {
        self.enter()?;
        let (arg, d) = self.parse_group_or_parens()?;
        self.leave();
        Ok((Expr::Call(func, Box::new(arg)), d + 1))
    }

    // '\log' subíndice_10? grupo_o_parén — subíndice_10 := '_' '{' '1' '0' '}'
    fn parse_log(&mut self) -> Result<Node, LatexError> {
        self.s.skip_ws();
        if self.s.peek() == Some('_') {
            self.s.advance();
            self.s.skip_ws();
            let base = if self.s.peek() == Some('{') {
                self.s.advance();
                self.s.skip_ws();
                let n = self.s.read_number();
                self.s.skip_ws();
                self.expect('}')?;
                n
            } else {
                // Sin llaves, un solo token — la misma regla que
                // cualquier otro subíndice (ADR-0012): `\log_10` sin
                // llaves es base 1 (un dígito), nunca base 10; solo
                // `\log_{10}` (con llaves) es la base 10 real.
                match self.s.peek() {
                    Some(c) if c.is_ascii_digit() => {
                        self.s.advance();
                        Some((c as u8 - b'0') as f64)
                    }
                    _ => None,
                }
            };
            match base {
                Some(b) if (b - 10.0).abs() < f64::EPSILON => {}
                Some(b) => return Err(LatexError::Unsupported(format!("\\log_{{{b}}}"))),
                None => return Err(LatexError::Unsupported("\\log_?".into())),
            }
        }
        self.enter()?;
        let (arg, d) = self.parse_group_or_parens()?;
        self.leave();
        Ok((Expr::Call(Func::Log10, Box::new(arg)), d + 1))
    }

    /// NOMBRE := (letra_ASCII | comando_griego) sufijo_subíndice? — `base`
    /// ya incluye la letra o el carácter Unicode de la griega.
    fn parse_name_with_subscript(&mut self, base: String) -> Result<Node, LatexError> {
        let mut name = base;
        self.s.skip_ws();
        if self.s.peek() == Some('_') {
            self.s.advance();
            name.push('_');
            name.push_str(&self.read_subscript_suffix()?);
        }
        Ok((Expr::Var(name), 1))
    }

    /// sufijo_subíndice (ya consumido el `_`): un carácter, o el
    /// contenido de un grupo `{...}` (ADR-0012: sin llaves, un subíndice
    /// de LaTeX real solo toma el siguiente token).
    fn read_subscript_suffix(&mut self) -> Result<String, LatexError> {
        self.s.skip_ws();
        if self.s.peek() == Some('{') {
            self.s.advance();
            self.s.skip_ws();
            let content = self.s.read_identifier_run();
            self.s.skip_ws();
            self.expect('}')?;
            Ok(content)
        } else {
            match self.s.advance() {
                Some(c) if c.is_alphanumeric() => Ok(c.to_string()),
                Some(c) => Err(LatexError::Unsupported(format!("_{c}"))),
                None => Err(LatexError::Expr(EvalError::UnexpectedEndOfInput)),
            }
        }
    }
}

/// Traduce LaTeX a `Expr`/`LatexAst` (ADR-0012). Nunca adivina: cualquier
/// construcción reconocida pero no soportada es `LatexError::Unsupported`,
/// y cualquier comando desconocido es `LatexError::UnknownCommand`.
pub fn parse_latex(input: &str) -> Result<LatexAst, LatexError> {
    let mut p = Parser::new(input);
    p.s.skip_ws();
    if p.s.eof() {
        return Err(LatexError::Expr(EvalError::EmptyExpression));
    }
    p.parse_equation()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::expression;
    use crate::expression::{BinOp, EvalError, Expr, Func, Lang};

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
        assert_eq!(unknown.message(Lang::En), "Unknown LaTeX command: '\\blah'");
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

    // --- casos verificados empíricamente contra MathLive (tabla del ADR) ---
    #[test]
    fn implicit_multiplication_of_single_letters() {
        assert_eq!(
            parse_latex("mc^2").unwrap(),
            LatexAst::Expr(Expr::Bin(
                BinOp::Mul,
                Box::new(Expr::Var("m".into())),
                Box::new(Expr::Bin(
                    BinOp::Pow,
                    Box::new(Expr::Var("c".into())),
                    Box::new(Expr::Num(2.0))
                ))
            ))
        );
    }

    #[test]
    fn pi_command_resolves_to_the_ascii_constant_name() {
        assert_eq!(
            parse_latex("\\pi").unwrap(),
            LatexAst::Expr(Expr::Var("pi".into()))
        );
    }

    #[test]
    fn number_then_letter_is_implicit_multiplication() {
        assert_eq!(
            parse_latex("2x").unwrap(),
            LatexAst::Expr(Expr::Bin(
                BinOp::Mul,
                Box::new(Expr::Num(2.0)),
                Box::new(Expr::Var("x".into()))
            ))
        );
    }

    #[test]
    fn explicit_cdot_and_times_and_grouped_parens() {
        assert_eq!(
            parse_latex("a\\cdot b").unwrap(),
            LatexAst::Expr(Expr::Bin(
                BinOp::Mul,
                Box::new(Expr::Var("a".into())),
                Box::new(Expr::Var("b".into()))
            ))
        );
        let got = parse_latex("\\left(a+b\\right)\\cdot c").unwrap();
        assert_eq!(got.variables(), vec!["a", "b", "c"]);
    }

    #[test]
    fn sqrt_group_not_parens() {
        assert_eq!(
            parse_latex("\\sqrt{x}").unwrap(),
            LatexAst::Expr(Expr::Call(Func::Sqrt, Box::new(Expr::Var("x".into()))))
        );
    }

    #[test]
    fn nth_root_translates_to_fractional_power() {
        assert_eq!(
            parse_latex("\\sqrt[3]{x}").unwrap(),
            LatexAst::Expr(Expr::Bin(
                BinOp::Pow,
                Box::new(Expr::Var("x".into())),
                Box::new(Expr::Bin(
                    BinOp::Div,
                    Box::new(Expr::Num(1.0)),
                    Box::new(Expr::Num(3.0))
                ))
            ))
        );
    }

    #[test]
    fn functions_with_left_right_delimiters() {
        assert_eq!(
            parse_latex("\\sin\\left(x\\right)").unwrap(),
            LatexAst::Expr(Expr::Call(Func::Sin, Box::new(Expr::Var("x".into()))))
        );
        let got = parse_latex("\\cos\\left(x\\right)+\\sin\\left(y\\right)").unwrap();
        assert_eq!(got.variables(), vec!["x", "y"]);
    }

    #[test]
    fn log_with_and_without_base_10_subscript() {
        assert_eq!(
            parse_latex("\\log\\left(x\\right)").unwrap(),
            LatexAst::Expr(Expr::Call(Func::Log10, Box::new(Expr::Var("x".into()))))
        );
        assert_eq!(
            parse_latex("\\log_{10}\\left(x\\right)").unwrap(),
            LatexAst::Expr(Expr::Call(Func::Log10, Box::new(Expr::Var("x".into()))))
        );
    }

    #[test]
    fn single_char_subscript_without_braces() {
        assert_eq!(
            parse_latex("x_1^2").unwrap(),
            LatexAst::Expr(Expr::Bin(
                BinOp::Pow,
                Box::new(Expr::Var("x_1".into())),
                Box::new(Expr::Num(2.0))
            ))
        );
    }

    #[test]
    fn braced_multi_char_subscript_is_one_name() {
        assert_eq!(
            parse_latex("v_{max}").unwrap(),
            LatexAst::Expr(Expr::Var("v_max".into()))
        );
    }

    #[test]
    fn unbraced_subscript_stops_at_one_character_then_implicit_mult() {
        // F_{n}et\cdot2, el LaTeX real guardado al escribir "F_net*2"
        // (ver tabla del ADR) -> F_n * e * t * 2, con "e" como la
        // constante de Euler (mismo comportamiento que expression.rs).
        let got = parse_latex("F_{n}et\\cdot2").unwrap();
        assert_eq!(got.variables(), vec!["F_n", "t"]); // "e" no aparece: es constante
    }

    #[test]
    fn greek_letters_translate_to_unicode_not_ascii_command_name() {
        assert_eq!(
            parse_latex("\\omega_0").unwrap(),
            LatexAst::Expr(Expr::Var("ω_0".into()))
        );
        assert_eq!(
            parse_latex("\\tau").unwrap(),
            LatexAst::Expr(Expr::Var("τ".into()))
        );
    }

    #[test]
    fn unbraced_exponent_takes_exactly_one_token() {
        // x^10 == x^1 seguido de 0 como factor implícito, NUNCA x^10.
        let got = parse_latex("x^10").unwrap();
        assert_eq!(
            got,
            LatexAst::Expr(Expr::Bin(
                BinOp::Mul,
                Box::new(Expr::Bin(
                    BinOp::Pow,
                    Box::new(Expr::Var("x".into())),
                    Box::new(Expr::Num(1.0))
                )),
                Box::new(Expr::Num(0.0))
            ))
        );
        assert_eq!(
            parse_latex("x^{10}").unwrap(),
            LatexAst::Expr(Expr::Bin(
                BinOp::Pow,
                Box::new(Expr::Var("x".into())),
                Box::new(Expr::Num(10.0))
            ))
        );
    }

    #[test]
    fn equation_with_single_top_level_equals() {
        let got = parse_latex("x=y+1").unwrap();
        match got {
            LatexAst::Equation { lhs, rhs } => {
                assert_eq!(lhs, Expr::Var("x".into()));
                assert_eq!(
                    rhs,
                    Expr::Bin(
                        BinOp::Add,
                        Box::new(Expr::Var("y".into())),
                        Box::new(Expr::Num(1.0))
                    )
                );
            }
            _ => panic!("se esperaba una ecuación"),
        }
    }

    #[test]
    fn equation_variables_merge_lhs_then_rhs_deduplicated() {
        let got = parse_latex("a+b=b+c").unwrap();
        assert_eq!(got.variables(), vec!["a", "b", "c"]);
    }

    // --- subconjunto deliberadamente fuera de alcance ---
    #[test]
    fn unsupported_constructs_are_explicit_errors_not_guesses() {
        assert!(matches!(
            parse_latex("\\pm"),
            Err(LatexError::Unsupported(_))
        ));
        assert!(matches!(
            parse_latex("a=b=c"),
            Err(LatexError::Unsupported(_))
        ));
        assert!(matches!(
            parse_latex("\\log_{2}\\left(x\\right)"),
            Err(LatexError::Unsupported(_))
        ));
        assert!(matches!(
            parse_latex("a*b"),
            Err(LatexError::Unsupported(_))
        ));
        assert!(matches!(
            parse_latex("a/b"),
            Err(LatexError::Unsupported(_))
        ));
        assert!(matches!(
            parse_latex("\\left.x\\right."),
            Err(LatexError::Unsupported(_))
        ));
    }

    #[test]
    fn unknown_commands_are_explicit_errors() {
        assert!(matches!(
            parse_latex("\\blah{x}"),
            Err(LatexError::UnknownCommand(_))
        ));
        assert!(matches!(
            parse_latex("\\Alpha"),
            Err(LatexError::UnknownCommand(_))
        )); // mayúscula mal escrita
        assert!(matches!(
            parse_latex("\\max(x)"),
            Err(LatexError::UnknownCommand(_))
        ));
    }

    // --- Review Focus ---
    #[test]
    fn empty_input_is_a_clear_error() {
        assert_eq!(
            parse_latex(""),
            Err(LatexError::Expr(EvalError::EmptyExpression))
        );
        assert_eq!(
            parse_latex("   "),
            Err(LatexError::Expr(EvalError::EmptyExpression))
        );
    }

    #[test]
    fn unclosed_braces_and_parens_are_clear_errors_not_panics() {
        assert!(parse_latex("\\frac{a}{b").is_err());
        assert!(parse_latex("\\sqrt{x").is_err());
        assert!(parse_latex("\\left(a+b").is_err());
    }

    #[test]
    fn deep_nesting_is_rejected_instead_of_overflowing_the_stack() {
        // Mismos paréntesis reales que expression.rs usa para esta regresión
        // (un `{` suelto no es un primario válido por sí mismo en esta
        // gramática — solo lo es tras \sqrt/\frac/un subíndice con llaves —
        // así que el caso real a cubrir es anidar el paréntesis que SÍ es
        // un primario de nivel superior).
        let n = 10_000;
        let deep = format!("{}1{}", "(".repeat(n), ")".repeat(n));
        assert!(matches!(
            parse_latex(&deep),
            Err(LatexError::Expr(EvalError::NestingTooDeep))
        ));
    }

    #[test]
    fn accepts_nesting_up_to_the_limit() {
        let n = expression::MAX_NESTING_DEPTH;
        let ok = format!("{}1{}", "(".repeat(n), ")".repeat(n));
        assert_eq!(parse_latex(&ok).unwrap(), LatexAst::Expr(Expr::Num(1.0)));
    }

    #[test]
    fn whitespace_between_tokens_never_changes_the_tree() {
        assert_eq!(parse_latex("a + b").unwrap(), parse_latex("a+b").unwrap());
        assert_eq!(
            parse_latex("\\left (x\\right )").unwrap(),
            parse_latex("\\left(x\\right)").unwrap()
        );
        assert_eq!(
            parse_latex("\\frac { a } { b }").unwrap(),
            parse_latex("\\frac{a}{b}").unwrap()
        );
    }

    // --- hallazgos de la revisión final de la rama (builder check del
    // código, no del diseño) ---

    #[test]
    fn nested_nth_root_indices_accumulate_tree_depth_instead_of_resetting_it() {
        // Bug real encontrado en la revisión final: el índice de
        // \sqrt[...] perdía su profundidad real al envolverse en el nodo
        // de la raíz (se reportaba 1 sin importar cuán profundo fuera en
        // realidad), así que MAX_TREE_DEPTH nunca se disparaba aunque la
        // profundidad real acumulada entre varios niveles de \sqrt[...]
        // anidado sí lo superara. Cada nivel por sí solo (600) queda muy
        // por debajo del límite (2048); solo la acumulación real a
        // través de los 4 niveles lo supera — así se distingue de que el
        // límite de anidamiento (profundidad de RECURSIÓN del parser,
        // 256) dispare por otra razón: aquí solo hay 4 niveles de
        // \sqrt[, muy por debajo de 256.
        let chain = |n: usize| "1".to_string() + &"+1".repeat(n);
        let mut s = chain(600);
        for _ in 0..4 {
            s = format!("\\sqrt[{s}]{{x}}+{}", chain(600));
        }
        assert_eq!(
            parse_latex(&s),
            Err(LatexError::Expr(EvalError::NestingTooDeep))
        );
    }

    #[test]
    fn whitespace_inside_a_braced_subscript_or_log_base_is_ignored() {
        assert_eq!(
            parse_latex("v_{ max }").unwrap(),
            parse_latex("v_{max}").unwrap()
        );
        assert_eq!(
            parse_latex("\\log_{ 10 }\\left(x\\right)").unwrap(),
            parse_latex("\\log_{10}\\left(x\\right)").unwrap()
        );
    }

    #[test]
    fn unbraced_log_subscript_is_a_single_token_so_bare_log_10_is_unsupported() {
        // Bajo la regla de "un subíndice sin llaves toma un solo token"
        // (la misma que cualquier otro subíndice), `\log_10` sin llaves
        // es base 1 (un solo dígito) seguida de un 0 suelto — nunca base
        // 10. Solo `\log_{10}` (con llaves) es la base 10 real
        // (ADR-0012, `subíndice_10 := '_' '{' '1' '0' '}'`).
        assert!(matches!(
            parse_latex("\\log_10\\left(x\\right)"),
            Err(LatexError::Unsupported(_))
        ));
    }

    #[test]
    fn present_but_unexpected_syntax_is_unexpected_character_not_end_of_input() {
        // "La expresión termina de forma incompleta" sería un mensaje
        // falso si queda texto sin consumir — eso es un carácter
        // inesperado, no un fin de input (hallazgo de la revisión final).
        assert_eq!(
            parse_latex("\\sin x"),
            Err(LatexError::Expr(EvalError::UnexpectedCharacter('x')))
        );
        assert_eq!(
            parse_latex("\\frac12"),
            Err(LatexError::Expr(EvalError::UnexpectedCharacter('1')))
        );
        assert_eq!(
            parse_latex("\\sqrt[3]x"),
            Err(LatexError::Expr(EvalError::UnexpectedCharacter('x')))
        );
    }

    #[test]
    fn known_operator_commands_used_as_a_primary_are_unsupported_not_unknown() {
        // \cdot, \times, \div y \right SÍ son comandos conocidos — solo
        // que no empiezan un primario. "Comando LaTeX desconocido" sería
        // un mensaje falso (hallazgo de la revisión final).
        assert!(matches!(
            parse_latex("\\cdot"),
            Err(LatexError::Unsupported(_))
        ));
        assert!(matches!(
            parse_latex("a\\times\\div b"),
            Err(LatexError::Unsupported(_))
        ));
        assert!(matches!(
            parse_latex("\\right)"),
            Err(LatexError::Unsupported(_))
        ));
    }
}
