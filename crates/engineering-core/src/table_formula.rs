//! Fórmulas en tablas (ADR-0096), como las de Word: `=SUMA(ARRIBA)`,
//! `=A2*B2`, `=PROMEDIO(B2:B5)`.
//!
//! - **Celdas**: columnas con letras (A, B… AA) y filas desde 1, como en
//!   Word. La tabla llega como una cuadrícula: una celda combinada ocupa
//!   varias casillas con la misma `key` y se cuenta una sola vez.
//! - **Direcciones** (ARRIBA/ABOVE, IZQUIERDA/LEFT, ABAJO/BELOW,
//!   DERECHA/RIGHT): las celdas con número junto a la fórmula en esa
//!   dirección, hasta la primera vacía o con texto (así el encabezado no
//!   entra), como Word.
//! - **Rangos** (`B2:C5`): los números del rectángulo; las celdas vacías o
//!   con texto no cuentan.
//! - **Una celda sola** en una cuenta: vacía vale 0; con texto es un
//!   error (nunca un 0 en silencio).
//! - **Funciones**: SUMA/SUM, PROMEDIO/AVERAGE, MIN, MAX, CONTAR/COUNT,
//!   PRODUCTO/PRODUCT, REDONDEAR/ROUND, ABS, ENTERO/INT, RESIDUO/MOD,
//!   SIGNO/SIGN. Los argumentos se separan con `,` o `;`.
//! - Una fórmula puede usar el resultado de otra (una fila de total que
//!   suma subtotales). Se evalúan en el orden que pidan sus dependencias;
//!   un ciclo es un error de cada fórmula del ciclo.
//! - **Resultado**: sin decimales fijos, hasta 15 cifras significativas
//!   (la precisión que garantiza un `f64`, la misma que muestra una hoja
//!   de cálculo): 0.1 + 0.2 da 0.3, no 0.30000000000000004. Con decimales
//!   fijos, redondeado a esos decimales.
//! - **Word**: cada fórmula da también su código de campo en inglés
//!   (`=SUM(ABOVE) \# "0.00"`), que es como Word lo guarda en cualquier
//!   idioma.

use std::collections::HashSet;

use crate::expression::Lang;

/// Longitud máxima del texto de una fórmula.
pub const MAX_FORMULA_LENGTH: usize = 500;
/// Profundidad máxima de anidamiento (paréntesis y funciones).
const MAX_DEPTH: usize = 64;
/// Decimales fijos como máximo.
pub const MAX_DECIMALS: u8 = 10;

/// Lo que hay en una casilla de la cuadrícula.
#[derive(Debug, Clone, PartialEq)]
pub enum CellInput {
    /// El texto de la celda.
    Text(String),
    /// La celda es la fórmula número `n` (índice en la lista de fórmulas).
    Formula(usize),
}

/// Una casilla: la celda que la ocupa (`key`, igual en todas las casillas
/// de una celda combinada) y su contenido.
#[derive(Debug, Clone, PartialEq)]
pub struct GridCell {
    pub key: u32,
    pub content: CellInput,
}

/// Una fórmula de la tabla: dónde está (fila y columna de su casilla de
/// arriba a la izquierda, desde 0), su texto y sus decimales fijos.
#[derive(Debug, Clone, PartialEq)]
pub struct TableFormula {
    pub row: usize,
    pub col: usize,
    pub source: String,
    pub decimals: Option<u8>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum TableError {
    Empty,
    TooLong,
    TooDeep,
    Syntax(String),
    UnknownName(String),
    UnknownFunction(String),
    WrongArguments(String),
    /// Una dirección o un rango fuera de una función que junta valores.
    ListOutsideFunction,
    OutOfTable(String),
    NotANumber(String),
    NoValues,
    DivisionByZero,
    NotFinite,
    Circular,
    /// La celda usada es una fórmula con error.
    CellHasError(String),
    TooManyDecimals,
}

impl TableError {
    pub fn message(&self, lang: Lang) -> String {
        use TableError::*;
        match (lang, self) {
            (Lang::Es, Empty) => "La fórmula está vacía".into(),
            (Lang::En, Empty) => "The formula is empty".into(),
            (Lang::Es, TooLong) => format!("La fórmula pasa de {MAX_FORMULA_LENGTH} caracteres"),
            (Lang::En, TooLong) => format!("The formula is over {MAX_FORMULA_LENGTH} characters"),
            (Lang::Es, TooDeep) => "La fórmula tiene demasiados niveles de paréntesis".into(),
            (Lang::En, TooDeep) => "The formula has too many levels of parentheses".into(),
            (Lang::Es, Syntax(at)) => format!("No se entiende la fórmula cerca de «{at}»"),
            (Lang::En, Syntax(at)) => format!("The formula cannot be read near “{at}”"),
            (Lang::Es, UnknownName(n)) => format!("«{n}» no es una celda ni una dirección"),
            (Lang::En, UnknownName(n)) => format!("“{n}” is not a cell or a direction"),
            (Lang::Es, UnknownFunction(n)) => format!("No hay una función «{n}»"),
            (Lang::En, UnknownFunction(n)) => format!("There is no function “{n}”"),
            (Lang::Es, WrongArguments(n)) => format!("{n} no lleva esos argumentos"),
            (Lang::En, WrongArguments(n)) => format!("{n} does not take those arguments"),
            (Lang::Es, ListOutsideFunction) => {
                "Una dirección o un rango va dentro de una función (SUMA, PROMEDIO…)".into()
            }
            (Lang::En, ListOutsideFunction) => {
                "A direction or a range goes inside a function (SUM, AVERAGE…)".into()
            }
            (Lang::Es, OutOfTable(r)) => format!("La celda {r} no está en la tabla"),
            (Lang::En, OutOfTable(r)) => format!("Cell {r} is not in the table"),
            (Lang::Es, NotANumber(r)) => format!("La celda {r} no tiene un número"),
            (Lang::En, NotANumber(r)) => format!("Cell {r} does not hold a number"),
            (Lang::Es, NoValues) => "No hay números que tomar".into(),
            (Lang::En, NoValues) => "There are no numbers to use".into(),
            (Lang::Es, DivisionByZero) => "División entre cero".into(),
            (Lang::En, DivisionByZero) => "Division by zero".into(),
            (Lang::Es, NotFinite) => "El resultado no es un número finito".into(),
            (Lang::En, NotFinite) => "The result is not a finite number".into(),
            (Lang::Es, Circular) => "La fórmula depende de sí misma".into(),
            (Lang::En, Circular) => "The formula depends on itself".into(),
            (Lang::Es, CellHasError(r)) => format!("La celda {r} tiene un error"),
            (Lang::En, CellHasError(r)) => format!("Cell {r} has an error"),
            (Lang::Es, TooManyDecimals) => format!("Como máximo {MAX_DECIMALS} decimales"),
            (Lang::En, TooManyDecimals) => format!("At most {MAX_DECIMALS} decimals"),
        }
    }
}

/// El resultado de una fórmula.
#[derive(Debug, Clone, PartialEq)]
pub struct FormulaResult {
    pub value: Result<f64, TableError>,
    /// El valor como se muestra (con sus decimales fijos, si tiene).
    pub shown: Option<String>,
    /// El código de campo de Word (`=SUM(ABOVE)`), si la fórmula se entiende.
    pub word_code: Option<String>,
}

// ─── Sintaxis ───────────────────────────────────────────────────────────

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Dir {
    Above,
    Left,
    Below,
    Right,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Func {
    Sum,
    Average,
    Min,
    Max,
    Count,
    Product,
    Round,
    Abs,
    Int,
    Mod,
    Sign,
}

impl Func {
    fn from_name(name: &str) -> Option<Func> {
        Some(match name {
            "SUM" | "SUMA" => Func::Sum,
            "AVERAGE" | "PROMEDIO" => Func::Average,
            "MIN" => Func::Min,
            "MAX" => Func::Max,
            "COUNT" | "CONTAR" => Func::Count,
            "PRODUCT" | "PRODUCTO" => Func::Product,
            "ROUND" | "REDONDEAR" => Func::Round,
            "ABS" => Func::Abs,
            "INT" | "ENTERO" => Func::Int,
            "MOD" | "RESIDUO" => Func::Mod,
            "SIGN" | "SIGNO" => Func::Sign,
            _ => return None,
        })
    }
    /// Nombre en Word (inglés).
    fn word(self) -> &'static str {
        match self {
            Func::Sum => "SUM",
            Func::Average => "AVERAGE",
            Func::Min => "MIN",
            Func::Max => "MAX",
            Func::Count => "COUNT",
            Func::Product => "PRODUCT",
            Func::Round => "ROUND",
            Func::Abs => "ABS",
            Func::Int => "INT",
            Func::Mod => "MOD",
            Func::Sign => "SIGN",
        }
    }
    /// Junta una lista de valores (admite direcciones y rangos).
    fn aggregates(self) -> bool {
        matches!(
            self,
            Func::Sum | Func::Average | Func::Min | Func::Max | Func::Count | Func::Product
        )
    }
}

fn dir_from_name(name: &str) -> Option<Dir> {
    Some(match name {
        "ABOVE" | "ARRIBA" => Dir::Above,
        "LEFT" | "IZQUIERDA" => Dir::Left,
        "BELOW" | "ABAJO" => Dir::Below,
        "RIGHT" | "DERECHA" => Dir::Right,
        _ => return None,
    })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct CellRef {
    row: usize,
    col: usize,
}

impl CellRef {
    fn parse(name: &str) -> Option<CellRef> {
        let letters = name.chars().take_while(|c| c.is_ascii_uppercase()).count();
        if letters == 0 || letters > 3 || letters == name.len() {
            return None;
        }
        let digits = &name[letters..];
        if !digits.chars().all(|c| c.is_ascii_digit()) || digits.starts_with('0') {
            return None;
        }
        let row: usize = digits.parse().ok()?;
        let mut col = 0usize;
        for c in name[..letters].chars() {
            col = col * 26 + (c as usize - 'A' as usize + 1);
        }
        Some(CellRef {
            row: row - 1,
            col: col - 1,
        })
    }
    fn name(self) -> String {
        let mut col = self.col + 1;
        let mut letters = Vec::new();
        while col > 0 {
            let r = (col - 1) % 26;
            letters.push((b'A' + r as u8) as char);
            col = (col - 1) / 26;
        }
        letters.reverse();
        format!(
            "{}{}",
            letters.into_iter().collect::<String>(),
            self.row + 1
        )
    }
}

#[derive(Debug, Clone, PartialEq)]
enum Expr {
    /// El número y su texto (para el código de Word, tal como se escribió).
    Num(f64, String),
    Cell(CellRef),
    Range(CellRef, CellRef),
    Dir(Dir),
    Neg(Box<Expr>),
    Bin(char, Box<Expr>, Box<Expr>),
    Call(Func, Vec<Expr>),
}

#[derive(Debug, Clone, PartialEq)]
enum Tok {
    Num(f64, String),
    Name(String),
    Op(char),
}

fn tokenize(src: &str) -> Result<Vec<Tok>, TableError> {
    let chars: Vec<char> = src.chars().collect();
    let mut out = Vec::new();
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        if c.is_whitespace() {
            i += 1;
        } else if c.is_ascii_digit()
            || (c == '.' && chars.get(i + 1).is_some_and(|d| d.is_ascii_digit()))
        {
            let start = i;
            while i < chars.len() && (chars[i].is_ascii_digit() || chars[i] == '.') {
                i += 1;
            }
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
            let text: String = chars[start..i].iter().collect();
            let value: f64 = text.parse().map_err(|_| TableError::Syntax(text.clone()))?;
            out.push(Tok::Num(value, text));
        } else if c.is_alphabetic() {
            let start = i;
            while i < chars.len() && (chars[i].is_alphanumeric() || chars[i] == '_') {
                i += 1;
            }
            let name: String = chars[start..i].iter().collect::<String>().to_uppercase();
            out.push(Tok::Name(name));
        } else if c == '−' {
            out.push(Tok::Op('-'));
            i += 1;
        } else if c == '×' || c == '·' {
            out.push(Tok::Op('*'));
            i += 1;
        } else if c == '÷' {
            out.push(Tok::Op('/'));
            i += 1;
        } else if "+-*/^(),;:".contains(c) {
            out.push(Tok::Op(if c == ';' { ',' } else { c }));
            i += 1;
        } else {
            return Err(TableError::Syntax(chars[i..].iter().take(12).collect()));
        }
    }
    Ok(out)
}

struct Parser {
    toks: Vec<Tok>,
    pos: usize,
    depth: usize,
}

impl Parser {
    fn peek(&self) -> Option<&Tok> {
        self.toks.get(self.pos)
    }
    fn near(&self) -> String {
        match self.peek() {
            Some(Tok::Num(_, t)) => t.clone(),
            Some(Tok::Name(n)) => n.clone(),
            Some(Tok::Op(c)) => c.to_string(),
            None => "…".into(),
        }
    }
    fn eat(&mut self, op: char) -> bool {
        if self.peek() == Some(&Tok::Op(op)) {
            self.pos += 1;
            true
        } else {
            false
        }
    }
    fn deeper(&mut self) -> Result<(), TableError> {
        self.depth += 1;
        if self.depth > MAX_DEPTH {
            Err(TableError::TooDeep)
        } else {
            Ok(())
        }
    }
    fn expr(&mut self) -> Result<Expr, TableError> {
        let mut left = self.term()?;
        loop {
            let op = match self.peek() {
                Some(Tok::Op(c)) if *c == '+' || *c == '-' => *c,
                _ => return Ok(left),
            };
            self.pos += 1;
            let right = self.term()?;
            left = Expr::Bin(op, Box::new(left), Box::new(right));
        }
    }
    fn term(&mut self) -> Result<Expr, TableError> {
        let mut left = self.unary()?;
        loop {
            let op = match self.peek() {
                Some(Tok::Op(c)) if *c == '*' || *c == '/' => *c,
                _ => return Ok(left),
            };
            self.pos += 1;
            let right = self.unary()?;
            left = Expr::Bin(op, Box::new(left), Box::new(right));
        }
    }
    fn unary(&mut self) -> Result<Expr, TableError> {
        if self.eat('-') {
            self.deeper()?;
            let inner = self.unary()?;
            self.depth -= 1;
            return Ok(Expr::Neg(Box::new(inner)));
        }
        if self.eat('+') {
            return self.unary();
        }
        self.power()
    }
    fn power(&mut self) -> Result<Expr, TableError> {
        let base = self.atom()?;
        if self.eat('^') {
            self.deeper()?;
            let exp = self.unary()?;
            self.depth -= 1;
            return Ok(Expr::Bin('^', Box::new(base), Box::new(exp)));
        }
        Ok(base)
    }
    fn atom(&mut self) -> Result<Expr, TableError> {
        match self.peek().cloned() {
            Some(Tok::Num(v, t)) => {
                self.pos += 1;
                Ok(Expr::Num(v, t))
            }
            Some(Tok::Op('(')) => {
                self.pos += 1;
                self.deeper()?;
                let inner = self.expr()?;
                self.depth -= 1;
                if !self.eat(')') {
                    return Err(TableError::Syntax(self.near()));
                }
                Ok(inner)
            }
            Some(Tok::Name(name)) => {
                self.pos += 1;
                if self.eat('(') {
                    let func = Func::from_name(&name).ok_or(TableError::UnknownFunction(name))?;
                    self.deeper()?;
                    let mut args = Vec::new();
                    if !self.eat(')') {
                        loop {
                            args.push(self.expr()?);
                            if self.eat(')') {
                                break;
                            }
                            if !self.eat(',') {
                                return Err(TableError::Syntax(self.near()));
                            }
                        }
                    }
                    self.depth -= 1;
                    return Ok(Expr::Call(func, args));
                }
                if let Some(d) = dir_from_name(&name) {
                    return Ok(Expr::Dir(d));
                }
                let a = CellRef::parse(&name).ok_or(TableError::UnknownName(name))?;
                if self.eat(':') {
                    match self.peek().cloned() {
                        Some(Tok::Name(n2)) => {
                            self.pos += 1;
                            let b = CellRef::parse(&n2).ok_or(TableError::UnknownName(n2))?;
                            Ok(Expr::Range(a, b))
                        }
                        _ => Err(TableError::Syntax(self.near())),
                    }
                } else {
                    Ok(Expr::Cell(a))
                }
            }
            _ => Err(TableError::Syntax(self.near())),
        }
    }
}

fn parse(source: &str) -> Result<Expr, TableError> {
    if source.chars().count() > MAX_FORMULA_LENGTH {
        return Err(TableError::TooLong);
    }
    let body = source.trim();
    let body = body.strip_prefix('=').unwrap_or(body).trim();
    if body.is_empty() {
        return Err(TableError::Empty);
    }
    let toks = tokenize(body)?;
    let mut p = Parser {
        toks,
        pos: 0,
        depth: 0,
    };
    let e = p.expr()?;
    if p.pos < p.toks.len() {
        return Err(TableError::Syntax(p.near()));
    }
    check_lists(&e, false)?;
    Ok(e)
}

/// Direcciones y rangos solo como argumentos de las funciones que juntan
/// valores; y cuántos argumentos lleva cada función.
fn check_lists(e: &Expr, list_ok: bool) -> Result<(), TableError> {
    match e {
        Expr::Num(..) | Expr::Cell(_) => Ok(()),
        Expr::Range(..) | Expr::Dir(_) => {
            if list_ok {
                Ok(())
            } else {
                Err(TableError::ListOutsideFunction)
            }
        }
        Expr::Neg(x) => check_lists(x, false),
        Expr::Bin(_, a, b) => {
            check_lists(a, false)?;
            check_lists(b, false)
        }
        Expr::Call(f, args) => {
            let ok = match f {
                _ if f.aggregates() => !args.is_empty(),
                Func::Round | Func::Mod => args.len() == 2,
                _ => args.len() == 1,
            };
            if !ok {
                return Err(TableError::WrongArguments(f.word().into()));
            }
            for a in args {
                check_lists(a, f.aggregates())?;
            }
            Ok(())
        }
    }
}

/// El código de campo de Word de la expresión (nombres en inglés).
fn word_of(e: &Expr) -> String {
    fn prec(e: &Expr) -> u8 {
        match e {
            Expr::Bin('+' | '-', ..) => 1,
            Expr::Bin('*' | '/', ..) => 2,
            Expr::Neg(_) => 3,
            Expr::Bin('^', ..) => 4,
            _ => 5,
        }
    }
    fn wrap(e: &Expr, min: u8) -> String {
        let s = word_of(e);
        if prec(e) < min {
            format!("({s})")
        } else {
            s
        }
    }
    match e {
        Expr::Num(_, t) => t.clone(),
        Expr::Cell(c) => c.name(),
        Expr::Range(a, b) => format!("{}:{}", a.name(), b.name()),
        Expr::Dir(d) => match d {
            Dir::Above => "ABOVE",
            Dir::Left => "LEFT",
            Dir::Below => "BELOW",
            Dir::Right => "RIGHT",
        }
        .into(),
        Expr::Neg(x) => format!("-{}", wrap(x, 3)),
        Expr::Bin(op, a, b) => {
            let p = prec(e);
            // La derecha de - y / (y la izquierda de ^) se agrupan.
            let (la, lb) = match op {
                '^' => (p + 1, p),
                '-' | '/' => (p, p + 1),
                _ => (p, p),
            };
            format!("{}{op}{}", wrap(a, la), wrap(b, lb))
        }
        Expr::Call(f, args) => format!(
            "{}({})",
            f.word(),
            args.iter().map(word_of).collect::<Vec<_>>().join(",")
        ),
    }
}

// ─── Números en las celdas ──────────────────────────────────────────────

/// El número de una celda, si su texto es solo un número: signo (también
/// −), miles con coma en grupos de tres, punto decimal, notación
/// científica y un `$` delante. `None` si está vacía; `Err` si tiene otro
/// texto.
/// El texto de una celda no es un número.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct NotNumeric;

pub fn parse_cell_number(text: &str) -> Result<Option<f64>, NotNumeric> {
    let t = text.trim();
    if t.is_empty() {
        return Ok(None);
    }
    let mut s = t.replace('−', "-");
    let negative = s.starts_with('-');
    if negative || s.starts_with('+') {
        s.remove(0);
    }
    if let Some(rest) = s.strip_prefix('$') {
        s = rest.trim_start().to_string();
    }
    let (mantissa, exponent) = match s.find(['e', 'E']) {
        Some(i) => (s[..i].to_string(), Some(s[i + 1..].to_string())),
        None => (s.clone(), None),
    };
    let (int, frac) = match mantissa.split_once('.') {
        Some((a, b)) => (a.to_string(), Some(b.to_string())),
        None => (mantissa, None),
    };
    let int_ok = if int.contains(',') {
        let groups: Vec<&str> = int.split(',').collect();
        !groups[0].is_empty()
            && groups[0].len() <= 3
            && groups.iter().all(|g| g.chars().all(|c| c.is_ascii_digit()))
            && groups[1..].iter().all(|g| g.len() == 3)
    } else {
        int.chars().all(|c| c.is_ascii_digit())
    };
    let frac_ok = frac
        .as_ref()
        .is_none_or(|f| !f.is_empty() && f.chars().all(|c| c.is_ascii_digit()));
    if !int_ok || !frac_ok || (int.is_empty() && frac.is_none()) {
        return Err(NotNumeric);
    }
    let mut plain = int.replace(',', "");
    if plain.is_empty() {
        plain.push('0');
    }
    if let Some(f) = frac {
        plain = format!("{plain}.{f}");
    }
    if let Some(e) = exponent {
        let digits = e.strip_prefix(['+', '-']).unwrap_or(&e);
        if digits.is_empty() || !digits.chars().all(|c| c.is_ascii_digit()) {
            return Err(NotNumeric);
        }
        plain = format!("{plain}e{e}");
    }
    let v: f64 = plain.parse().map_err(|_| NotNumeric)?;
    if !v.is_finite() {
        return Err(NotNumeric);
    }
    Ok(Some(if negative { -v } else { v }))
}

// ─── Evaluación ─────────────────────────────────────────────────────────

/// Qué vale una celda para las fórmulas.
enum Cell {
    Empty,
    Number(f64),
    Text,
    Error,
}

struct Eval<'a> {
    grid: &'a [Vec<GridCell>],
    formulas: &'a [TableFormula],
    parsed: Vec<Result<Expr, TableError>>,
    done: Vec<Option<Result<f64, TableError>>>,
    active: Vec<bool>,
}

impl Eval<'_> {
    fn slot(&self, r: CellRef) -> Option<&GridCell> {
        self.grid.get(r.row)?.get(r.col)
    }

    fn cell(&mut self, r: CellRef) -> Result<Cell, TableError> {
        let slot = self
            .slot(r)
            .ok_or_else(|| TableError::OutOfTable(r.name()))?
            .clone();
        Ok(match slot.content {
            CellInput::Text(t) => match parse_cell_number(&t) {
                Ok(None) => Cell::Empty,
                Ok(Some(v)) => Cell::Number(v),
                Err(NotNumeric) => Cell::Text,
            },
            CellInput::Formula(i) => match self.formula(i) {
                Ok(v) => Cell::Number(v),
                Err(TableError::Circular) => return Err(TableError::Circular),
                Err(_) => Cell::Error,
            },
        })
    }

    fn formula(&mut self, i: usize) -> Result<f64, TableError> {
        if let Some(done) = &self.done[i] {
            return done.clone();
        }
        if self.active[i] {
            return Err(TableError::Circular);
        }
        self.active[i] = true;
        let result = match self.parsed[i].clone() {
            Ok(e) => {
                let at = CellRef {
                    row: self.formulas[i].row,
                    col: self.formulas[i].col,
                };
                self.value(&e, at)
            }
            Err(err) => Err(err),
        };
        self.active[i] = false;
        self.done[i] = Some(result.clone());
        result
    }

    /// Los números de una dirección o un rango, cada celda una vez.
    fn list(&mut self, e: &Expr, at: CellRef, out: &mut Vec<f64>) -> Result<(), TableError> {
        let own = self.slot(at).map(|s| s.key);
        match e {
            Expr::Dir(d) => {
                let (dr, dc): (isize, isize) = match d {
                    Dir::Above => (-1, 0),
                    Dir::Below => (1, 0),
                    Dir::Left => (0, -1),
                    Dir::Right => (0, 1),
                };
                let mut seen: HashSet<u32> = own.into_iter().collect();
                let (mut r, mut c) = (at.row as isize, at.col as isize);
                loop {
                    r += dr;
                    c += dc;
                    if r < 0 || c < 0 {
                        break;
                    }
                    let here = CellRef {
                        row: r as usize,
                        col: c as usize,
                    };
                    let Some(slot) = self.slot(here) else { break };
                    if !seen.insert(slot.key) {
                        continue;
                    }
                    match self.cell(here)? {
                        Cell::Number(v) => out.push(v),
                        Cell::Error => return Err(TableError::CellHasError(here.name())),
                        Cell::Empty | Cell::Text => break,
                    }
                }
                Ok(())
            }
            Expr::Range(a, b) => {
                let (r0, r1) = (a.row.min(b.row), a.row.max(b.row));
                let (c0, c1) = (a.col.min(b.col), a.col.max(b.col));
                for corner in [*a, *b] {
                    if self.slot(corner).is_none() {
                        return Err(TableError::OutOfTable(corner.name()));
                    }
                }
                let mut seen = HashSet::new();
                for r in r0..=r1 {
                    for c in c0..=c1 {
                        let here = CellRef { row: r, col: c };
                        let Some(slot) = self.slot(here) else {
                            continue;
                        };
                        if Some(slot.key) == own || !seen.insert(slot.key) {
                            continue;
                        }
                        match self.cell(here)? {
                            Cell::Number(v) => out.push(v),
                            Cell::Error => return Err(TableError::CellHasError(here.name())),
                            Cell::Empty | Cell::Text => {}
                        }
                    }
                }
                Ok(())
            }
            other => {
                out.push(self.value(other, at)?);
                Ok(())
            }
        }
    }

    fn value(&mut self, e: &Expr, at: CellRef) -> Result<f64, TableError> {
        let v = match e {
            Expr::Num(v, _) => *v,
            Expr::Cell(r) => {
                if self.slot(*r).map(|s| s.key) == self.slot(at).map(|s| s.key) {
                    return Err(TableError::Circular);
                }
                match self.cell(*r)? {
                    Cell::Number(v) => v,
                    Cell::Empty => 0.0,
                    Cell::Text => return Err(TableError::NotANumber(r.name())),
                    Cell::Error => return Err(TableError::CellHasError(r.name())),
                }
            }
            Expr::Range(..) | Expr::Dir(_) => return Err(TableError::ListOutsideFunction),
            Expr::Neg(x) => -self.value(x, at)?,
            Expr::Bin(op, a, b) => {
                let x = self.value(a, at)?;
                let y = self.value(b, at)?;
                match op {
                    '+' => x + y,
                    '-' => x - y,
                    '*' => x * y,
                    '/' => {
                        if y == 0.0 {
                            return Err(TableError::DivisionByZero);
                        }
                        x / y
                    }
                    _ => x.powf(y),
                }
            }
            Expr::Call(f, args) => {
                if f.aggregates() {
                    let mut xs = Vec::new();
                    for a in args {
                        self.list(a, at, &mut xs)?;
                    }
                    match f {
                        Func::Sum => xs.iter().sum(),
                        Func::Count => xs.len() as f64,
                        _ if xs.is_empty() => return Err(TableError::NoValues),
                        Func::Average => xs.iter().sum::<f64>() / xs.len() as f64,
                        Func::Min => xs.iter().copied().fold(f64::INFINITY, f64::min),
                        Func::Max => xs.iter().copied().fold(f64::NEG_INFINITY, f64::max),
                        _ => xs.iter().product(),
                    }
                } else {
                    let x = self.value(&args[0], at)?;
                    match f {
                        Func::Abs => x.abs(),
                        Func::Int => x.trunc(),
                        Func::Sign => {
                            if x == 0.0 {
                                0.0
                            } else {
                                x.signum()
                            }
                        }
                        Func::Round => {
                            let n = self.value(&args[1], at)?;
                            if n.fract() != 0.0 || n.abs() > 15.0 {
                                return Err(TableError::WrongArguments("ROUND".into()));
                            }
                            round_half_away(x, n as i32)
                        }
                        _ => {
                            let y = self.value(&args[1], at)?;
                            if y == 0.0 {
                                return Err(TableError::DivisionByZero);
                            }
                            // Como Word y Excel: el signo del divisor.
                            x - y * (x / y).floor()
                        }
                    }
                }
            }
        };
        if v.is_finite() {
            Ok(v)
        } else {
            Err(TableError::NotFinite)
        }
    }
}

/// Redondeo a `n` decimales, la mitad lejos del cero (como Word): a partir
/// del texto decimal del número, no de su valor binario (2.675 → 2.68).
fn round_half_away(x: f64, n: i32) -> f64 {
    let s = significant(x);
    let Ok(d) = s.parse::<f64>() else { return x };
    let factor = 10f64.powi(n);
    let scaled = format!("{:.1$}", d * factor, 6)
        .parse::<f64>()
        .unwrap_or(d * factor);
    let r = scaled.abs().floor()
        + if scaled.abs().fract() >= 0.5 {
            1.0
        } else {
            0.0
        };
    (r.copysign(scaled)) / factor
}

/// Hasta 15 cifras significativas, sin ceros de más.
fn significant(v: f64) -> String {
    if v == 0.0 {
        return "0".into();
    }
    let rounded: f64 = format!("{v:.14e}").parse().unwrap_or(v);
    let s = format!("{rounded}");
    if s == "-0" {
        "0".into()
    } else {
        s
    }
}

/// El valor como se muestra: hasta 15 cifras significativas o, con
/// decimales fijos, redondeado a ellos (la mitad lejos del cero).
pub fn format_result(v: f64, decimals: Option<u8>) -> String {
    match decimals {
        None => significant(v),
        Some(d) => {
            let r = round_half_away(v, d as i32);
            let s = format!("{r:.0$}", d as usize);
            if s.trim_start_matches('-')
                .chars()
                .all(|c| c == '0' || c == '.')
            {
                s.trim_start_matches('-').to_string()
            } else {
                s
            }
        }
    }
}

/// Evalúa las fórmulas de una tabla.
pub fn evaluate_table(grid: &[Vec<GridCell>], formulas: &[TableFormula]) -> Vec<FormulaResult> {
    let parsed: Vec<_> = formulas.iter().map(|f| parse(&f.source)).collect();
    let mut ev = Eval {
        grid,
        formulas,
        parsed: parsed.clone(),
        done: vec![None; formulas.len()],
        active: vec![false; formulas.len()],
    };
    (0..formulas.len())
        .map(|i| {
            let decimals = formulas[i].decimals;
            let value = if decimals.is_some_and(|d| d > MAX_DECIMALS) {
                Err(TableError::TooManyDecimals)
            } else {
                ev.formula(i)
            };
            let word_code = parsed[i].as_ref().ok().map(|e| {
                let code = format!("={}", word_of(e));
                match decimals {
                    Some(0) => format!("{code} \\# \"0\""),
                    Some(d) if d <= MAX_DECIMALS => {
                        format!("{code} \\# \"0.{}\"", "0".repeat(d as usize))
                    }
                    _ => code,
                }
            });
            let shown = value.as_ref().ok().map(|v| format_result(*v, decimals));
            FormulaResult {
                value,
                shown,
                word_code,
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Una tabla de texto: cada fila con sus celdas; «=…» es una fórmula.
    fn table(rows: &[&[&str]]) -> (Vec<Vec<GridCell>>, Vec<TableFormula>) {
        let mut formulas = Vec::new();
        let mut grid = Vec::new();
        let mut key = 0;
        for (r, row) in rows.iter().enumerate() {
            let mut out = Vec::new();
            for (c, text) in row.iter().enumerate() {
                key += 1;
                let content = if let Some(src) = text.strip_prefix('=') {
                    formulas.push(TableFormula {
                        row: r,
                        col: c,
                        source: format!("={src}"),
                        decimals: None,
                    });
                    CellInput::Formula(formulas.len() - 1)
                } else {
                    CellInput::Text(text.to_string())
                };
                out.push(GridCell { key, content });
            }
            grid.push(out);
        }
        (grid, formulas)
    }

    fn shown(rows: &[&[&str]]) -> Vec<Result<String, TableError>> {
        let (grid, formulas) = table(rows);
        evaluate_table(&grid, &formulas)
            .into_iter()
            .map(|r| r.value.map(|_| r.shown.unwrap()))
            .collect()
    }

    #[test]
    fn suma_arriba_stops_at_the_header_and_adds_decimals_exactly() {
        let r = shown(&[
            &["Material", "Masa (kg)"],
            &["Acero", "0.1"],
            &["Cobre", "0.2"],
            &["Total", "=SUMA(ARRIBA)"],
        ]);
        assert_eq!(r, vec![Ok("0.3".into())]);
    }

    #[test]
    fn an_empty_cell_stops_a_direction() {
        let r = shown(&[&["1"], &[""], &["2"], &["3"], &["=SUM(ABOVE)"]]);
        assert_eq!(r, vec![Ok("5".into())]);
    }

    #[test]
    fn left_right_and_below() {
        let r = shown(&[
            &["Fila", "2", "3", "=PRODUCTO(IZQUIERDA)"],
            &["=SUMA(DERECHA)", "4", "5", "x"],
            &["=CONTAR(ABAJO)", "", "", ""],
            &["7", "", "", ""],
            &["8", "", "", ""],
        ]);
        assert_eq!(r, vec![Ok("6".into()), Ok("9".into()), Ok("2".into())]);
    }

    #[test]
    fn cell_references_ranges_and_arithmetic() {
        let r = shown(&[
            &["Largo", "Ancho", "Área"],
            &["2.5", "4", "=A2*B2"],
            &["3", "2", "=A3*B3"],
            &["", "Promedio", "=PROMEDIO(C2:C3)"],
            &["", "Máximo", "=MAX(A2:B3; 10) - 1"],
        ]);
        assert_eq!(
            r,
            vec![
                Ok("10".into()),
                Ok("6".into()),
                Ok("8".into()),
                Ok("9".into())
            ]
        );
    }

    #[test]
    fn a_total_adds_subtotals_that_are_formulas_in_any_order() {
        // El total está arriba de sus subtotales: el orden no importa.
        let r = shown(&[
            &["Total", "=B2+B3"],
            &["a", "=SUMA(C2:D2)", "1", "2"],
            &["b", "=SUMA(C3:D3)", "3", "4"],
        ]);
        assert_eq!(r, vec![Ok("10".into()), Ok("3".into()), Ok("7".into())]);
    }

    #[test]
    fn a_cycle_is_an_error_of_every_formula_in_it() {
        let r = shown(&[&["=B1+1", "=A1*2"]]);
        assert_eq!(
            r,
            vec![Err(TableError::Circular), Err(TableError::Circular)]
        );
        let r = shown(&[&["=A1"]]);
        assert_eq!(r, vec![Err(TableError::Circular)]);
    }

    #[test]
    fn errors_are_reported_not_turned_into_zero() {
        let r = shown(&[
            &[
                "texto",
                "=A1+1",
                "=1/0",
                "=SUMA(Z9)",
                "=FOO(1)",
                "=PROMEDIO(ARRIBA)",
            ],
            &["", "=B1*2", "=ARRIBA", "=SUMA(1,", "=C1", "=1 $ 2"],
        ]);
        assert_eq!(
            r,
            vec![
                Err(TableError::NotANumber("A1".into())),
                Err(TableError::DivisionByZero),
                Err(TableError::OutOfTable("Z9".into())),
                Err(TableError::UnknownFunction("FOO".into())),
                Err(TableError::NoValues),
                Err(TableError::CellHasError("B1".into())),
                Err(TableError::ListOutsideFunction),
                Err(TableError::Syntax("…".into())),
                Err(TableError::CellHasError("C1".into())),
                Err(TableError::Syntax("$ 2".into())),
            ]
        );
        // Una celda vacía en una cuenta vale 0 (como Word).
        assert_eq!(shown(&[&["", "=A1+2"]]), vec![Ok("2".into())]);
    }

    #[test]
    fn merged_cells_count_once() {
        let grid = vec![
            vec![
                GridCell {
                    key: 1,
                    content: CellInput::Text("5".into()),
                },
                GridCell {
                    key: 1,
                    content: CellInput::Text("5".into()),
                },
            ],
            vec![
                GridCell {
                    key: 2,
                    content: CellInput::Text("1".into()),
                },
                GridCell {
                    key: 3,
                    content: CellInput::Formula(0),
                },
            ],
        ];
        let f = [TableFormula {
            row: 1,
            col: 1,
            source: "=SUMA(A1:B2)".into(),
            decimals: None,
        }];
        assert_eq!(evaluate_table(&grid, &f)[0].value, Ok(6.0));
        let f = [TableFormula {
            row: 1,
            col: 1,
            source: "=SUMA(ARRIBA)".into(),
            decimals: None,
        }];
        assert_eq!(evaluate_table(&grid, &f)[0].value, Ok(5.0));
    }

    #[test]
    fn cell_numbers_accept_thousands_sign_and_currency_only() {
        assert_eq!(parse_cell_number("1,250.75"), Ok(Some(1250.75)));
        assert_eq!(parse_cell_number(" −3.5 "), Ok(Some(-3.5)));
        assert_eq!(parse_cell_number("$ 12"), Ok(Some(12.0)));
        assert_eq!(parse_cell_number("1.2e-3"), Ok(Some(0.0012)));
        assert_eq!(parse_cell_number(".5"), Ok(Some(0.5)));
        assert_eq!(parse_cell_number(""), Ok(None));
        for bad in [
            "25 kPa", "1,25", "12,5000", "abc", "1.2.3", "-", "1e", "N/A",
        ] {
            assert_eq!(parse_cell_number(bad), Err(NotNumeric), "{bad}");
        }
    }

    #[test]
    fn fixed_decimals_and_rounding_half_away_from_zero() {
        assert_eq!(format_result(2.675, Some(2)), "2.68");
        assert_eq!(format_result(-2.5, Some(0)), "-3");
        assert_eq!(format_result(1.0 / 3.0, None), "0.333333333333333");
        assert_eq!(format_result(1.0 / 3.0, Some(4)), "0.3333");
        assert_eq!(format_result(-0.0001, Some(2)), "0.00");
        assert_eq!(format_result(1e21, None), "1000000000000000000000");
        assert_eq!(format_result(123456789.123, None), "123456789.123");
        assert_eq!(shown(&[&["=REDONDEAR(2.675; 2)"]]), vec![Ok("2.68".into())]);
        assert_eq!(
            shown(&[&[
                "=RESIDUO(-7, 3)",
                "=ENTERO(-2.7)",
                "=SIGNO(-4)",
                "=ABS(-2)^3"
            ]]),
            vec![
                Ok("2".into()),
                Ok("-2".into()),
                Ok("-1".into()),
                Ok("8".into())
            ]
        );
    }

    #[test]
    fn the_word_code_is_in_english_with_its_number_format() {
        let (grid, mut formulas) = table(&[&["1"], &["=suma(arriba)"]]);
        formulas[0].decimals = Some(2);
        let r = evaluate_table(&grid, &formulas);
        assert_eq!(r[0].word_code.as_deref(), Some("=SUM(ABOVE) \\# \"0.00\""));
        assert_eq!(r[0].shown.as_deref(), Some("1.00"));
        let code = |src: &str| {
            let (grid, formulas) = table(&[&[src]]);
            evaluate_table(&grid, &formulas)[0].word_code.clone()
        };
        assert_eq!(
            code("=PROMEDIO(B2:C3; IZQUIERDA)").as_deref(),
            Some("=AVERAGE(B2:C3,LEFT)")
        );
        assert_eq!(
            code("=(A2 + 1) * 2 - (3 - 1)").as_deref(),
            Some("=(A2+1)*2-(3-1)")
        );
        assert_eq!(code("= -(2^3) / (4 * 5)").as_deref(), Some("=-2^3/(4*5)"));
        assert_eq!(code("=FOO(1)"), None);
    }

    #[test]
    fn limits_guard_the_parser() {
        let deep = format!("={}1{}", "(".repeat(100), ")".repeat(100));
        assert_eq!(shown(&[&[&deep]]), vec![Err(TableError::TooDeep)]);
        let long = format!("={}", "1+".repeat(300));
        assert_eq!(shown(&[&[&long]]), vec![Err(TableError::TooLong)]);
        let (grid, mut formulas) = table(&[&["=1"]]);
        formulas[0].decimals = Some(11);
        assert_eq!(
            evaluate_table(&grid, &formulas)[0].value,
            Err(TableError::TooManyDecimals)
        );
        assert_eq!(
            TableError::NotANumber("B2".into()).message(Lang::Es),
            "La celda B2 no tiene un número"
        );
        assert_eq!(
            TableError::Circular.message(Lang::En),
            "The formula depends on itself"
        );
    }
}
