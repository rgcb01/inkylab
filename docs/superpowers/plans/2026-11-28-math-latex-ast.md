# AST matemático de M07 (LaTeX → `Expr`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Traducir el LaTeX real que guarda una ecuación de M07 (MathLive) a
un árbol estructurado, reutilizando el `Expr` que ya evalúa los bloques de
cálculo de M08 — sin inventar un segundo AST matemático.

**Architecture:** Un nuevo módulo `crates/engineering-core/src/math_latex.rs`
con un parser recursivo-descendente a nivel de carácter (lexer y parser
fusionados, porque las reglas de subíndice/superíndice de LaTeX son
sensibles al contexto) que construye `Expr`/`BinOp`/`Func` ya existentes de
`expression.rs`, con un tipo de error propio (`LatexError`) que envuelve
`EvalError` para los casos compartidos. Expuesto a la UI con un comando de
Tauri nuevo (`parse_math_latex`) que sigue el patrón real de
`evaluate_sheet`/`evaluate_plots`. Sin integración visual todavía (ver ADR).

**Tech Stack:** Rust (crate `engineering-core`), Tauri command (camelCase
DTO vía `serde`), `cargo test`/`clippy`/`fmt`.

**Spec:** [docs/adr/0012-math-latex-ast.md](../../adr/0012-math-latex-ast.md)

## Global Constraints

- Reutilizar `Expr`, `BinOp`, `Func`, `CONSTANTS`, `is_valid_name`,
  `MAX_NESTING_DEPTH` (256) y `MAX_TREE_DEPTH` (2048) de
  `crates/engineering-core/src/expression.rs` — nunca duplicar su lógica
  (ADR-0001, CLAUDE.md).
- `LatexError` es un tipo propio (no se agregan variantes a `EvalError`),
  con una variante `Expr(EvalError)` que reenvía los casos compartidos.
- Sin notación científica en el tokenizador de números de esta gramática
  (`4e2` es `4 * e * 2`, nunca `400`).
- Un subíndice (`_`) y un exponente (`^`) sin llaves toman exactamente
  **un** token siguiente (un dígito, una letra, o un comando como
  `\pi`); con llaves (`_{...}`/`^{...}`) toman el grupo completo.
- `\omega`, `\tau`, etc. (comandos griegos) se traducen al **carácter
  Unicode** (`Var("ω")`), no al nombre ASCII del comando — excepto
  `\pi`, que se traduce a `Var("pi")` (el nombre que ya resuelve
  `CONSTANTS`).
- `*`/`/` sueltos (sin backslash), `\left`/`\right` con cualquier
  delimitador que no sea `(`/`)`, más de un `=` de nivel superior,
  `\pm`/`\mp`, y cualquier subíndice de `\log` que no sea literalmente
  `10`, son `LatexError::Unsupported` — nunca un árbol adivinado.
- Ningún comando LaTeX fuera de la lista soportada (ver Tarea 3) se
  acepta en silencio: es `LatexError::UnknownCommand`.
- Sin UI nueva en esta porción (ver ADR, sección "Por qué") — el comando
  de Tauri queda expuesto y probado de punta a punta, pero nada en el
  frontend lo llama todavía.

## Review Focus

- Entrada vacía o solo espacios (`""`, `"   "`) debe dar un error claro
  (`LatexError::Expr(EvalError::EmptyExpression)`), no un árbol vacío ni
  un pánico — pinned en Tarea 3.
- Llaves/paréntesis sin cerrar (`\frac{a}{b`, `\sqrt{x`, `(a+b`) deben
  dar un error claro de "falta cierre", nunca un bucle infinito ni un
  pánico por índice fuera de rango — pinned en Tarea 3.
- Anidamiento profundo (muchos `{` o `(` seguidos, p. ej. 10 000 niveles)
  no debe desbordar la pila del proceso — la misma clase de regresión
  real que ya se corrigió una vez en `expression.rs`
  (`rejects_nesting_beyond_the_limit_instead_of_overflowing_the_stack`)
  — pinned en Tarea 3 reutilizando `MAX_NESTING_DEPTH`/`MAX_TREE_DEPTH`.
- Espacios en cualquier posición entre tokens (`\left (x\right)`,
  `a + b`, `\frac { a } { b }`) no deben cambiar el árbol resultante —
  pinned en Tarea 2 (lector de bajo nivel) y re-ejercitado en Tarea 3.
- Un comando desconocido o mal escrito (`\Alpha` con mayúscula,
  `\blah`) debe dar `LatexError::UnknownCommand`, nunca resolverse como
  si fuera una variable ni entrar en un `match` sin rama por defecto que
  entre en pánico — pinned en Tarea 3.

---

### Task 1: `LatexError` — tipo de error propio

**Files:**
- Create: `crates/engineering-core/src/math_latex.rs`
- Modify: `crates/engineering-core/src/lib.rs` (agregar `pub mod math_latex;`)
- Test: mismo archivo, módulo `#[cfg(test)] mod tests` (igual que
  `expression.rs`)

**Interfaces:**
- Consumes: `engineering_core::expression::{EvalError, Lang}` (ya
  públicos).
- Produces:
  ```rust
  pub enum LatexError {
      Expr(EvalError),
      Unsupported(String),
      UnknownCommand(String),
  }
  impl From<EvalError> for LatexError
  impl LatexError {
      pub fn message(&self, lang: Lang) -> String
  }
  impl std::fmt::Display for LatexError
  impl std::error::Error for LatexError
  ```
  Usado por las Tareas 2–4.

- [ ] **Step 1: Escribir la prueba que falla**

```rust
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
    assert_eq!(wrapped.message(Lang::Es), EvalError::EmptyExpression.message(Lang::Es));
}

#[test]
fn display_uses_default_language() {
    assert_eq!(
        LatexError::Unsupported("\\pm".into()).to_string(),
        LatexError::Unsupported("\\pm".into()).message(Lang::default())
    );
}
```

- [ ] **Step 2: Correr la prueba y confirmar que falla**

Run: `cargo test -p engineering-core math_latex`
Expected: FAIL (`math_latex` no existe / no compila)

- [ ] **Step 3: Implementar `LatexError` en `math_latex.rs`**

Agregar `pub mod math_latex;` en `lib.rs` junto a los demás módulos.
Los textos exactos ya están en el Step 1 — copiarlos literal, con `{s}`
interpolado donde corresponda. `Expr(EvalError)` delega siempre a
`EvalError::message`.

- [ ] **Step 4: Correr la prueba y confirmar que pasa**

Run: `cargo test -p engineering-core math_latex`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add crates/engineering-core/src/math_latex.rs crates/engineering-core/src/lib.rs
git commit -m "feat(m07): tipo de error propio para el AST de LaTeX"
```

---

### Task 2: lector de bajo nivel (carácter, número, comando, identificador)

**Files:**
- Modify: `crates/engineering-core/src/math_latex.rs`

**Interfaces:**
- Consumes: nada nuevo (solo `std`).
- Produces (privado al módulo, usado por la Tarea 3):
  ```rust
  struct Scanner {
      chars: Vec<char>,
      pos: usize,
  }
  impl Scanner {
      fn new(input: &str) -> Scanner
      fn peek(&self) -> Option<char>
      fn peek_at(&self, offset: usize) -> Option<char>
      fn advance(&mut self) -> Option<char>
      fn skip_ws(&mut self)
      fn eof(&self) -> bool
      /// Lee `cifra+ ('.' cifra+)?`. `None` si el carácter actual no es
      /// un dígito.
      fn read_number(&mut self) -> Option<f64>
      /// Debe llamarse justo después de consumir un `\`. Lee la corrida
      /// máxima de letras ASCII y devuelve el nombre SIN el backslash
      /// (p. ej. "sqrt", "alpha", "left"). `None` si no sigue ninguna
      /// letra (backslash suelto).
      fn read_command(&mut self) -> Option<String>
      /// Lee una corrida máxima de letras/cifras/`_` (contenido de un
      /// subíndice con llaves). Nunca falla; puede devolver "".
      fn read_identifier_run(&mut self) -> String
  }
  /// Carácter Unicode de un comando griego en minúscula o mayúscula,
  /// SIN incluir "pi"/"Pi" (ADR: \pi es un caso especial aparte, no una
  /// letra griega genérica). Tabla exacta abajo.
  fn greek_char(command: &str) -> Option<char>
  ```

Tabla exacta para `greek_char` (copiar literal, no inventar un
subconjunto distinto):

| comando | car. | comando | car. | comando | car. |
|---|---|---|---|---|---|
| alpha | α | iota | ι | rho | ρ |
| beta | β | kappa | κ | sigma | σ |
| gamma | γ | lambda | λ | tau | τ |
| delta | δ | mu | μ | upsilon | υ |
| epsilon | ε | nu | ν | phi | φ |
| zeta | ζ | xi | ξ | chi | χ |
| eta | η | omicron | ο | psi | ψ |
| theta | θ | | | omega | ω |
| Gamma | Γ | Lambda | Λ | Sigma | Σ |
| Delta | Δ | Xi | Ξ | Upsilon | Υ |
| Theta | Θ | Pi (⚠) | — | Phi | Φ |
| | | | | Psi | Ψ |
| | | | | Omega | Ω |

`Pi` (mayúscula) NO se incluye en esta porción (sería el símbolo de
producto `\Pi`, nunca usado en una ecuación algebraica simple) — si
aparece, cae en `LatexError::UnknownCommand("Pi")`, documentado como
deliberado, no un olvido.

- [ ] **Step 1: Escribir las pruebas que fallan**

```rust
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
```

- [ ] **Step 2: Correr las pruebas y confirmar que fallan**

Run: `cargo test -p engineering-core math_latex::tests::scanner`
Expected: FAIL (`Scanner`/`greek_char` no existen)

- [ ] **Step 3: Implementar `Scanner` y `greek_char` en `math_latex.rs`**

- [ ] **Step 4: Correr las pruebas y confirmar que pasan**

Run: `cargo test -p engineering-core math_latex`
Expected: PASS (incluye las de la Tarea 1)

- [ ] **Step 5: Commit**

```bash
git add crates/engineering-core/src/math_latex.rs
git commit -m "feat(m07): lector de bajo nivel para el parser de LaTeX"
```

---

### Task 3: gramática — `parse_latex`, `LatexAst`, `variables()`

**Files:**
- Modify: `crates/engineering-core/src/math_latex.rs`

**Interfaces:**
- Consumes: `Scanner`/`greek_char` (Tarea 2), `LatexError` (Tarea 1),
  `Expr`/`BinOp`/`Func`/`is_valid_name`/`MAX_NESTING_DEPTH`/
  `MAX_TREE_DEPTH` de `expression.rs`.
- Produces (público, usado por la Tarea 4):
  ```rust
  pub enum LatexAst {
      Expr(Expr),
      Equation { lhs: Expr, rhs: Expr },
  }
  impl LatexAst {
      /// `Expr(e)` delega a `e.variables()`. `Equation{lhs,rhs}` es
      /// `lhs.variables()` seguido de `rhs.variables()`, deduplicado
      /// entre los dos lados, en orden de primera aparición (lhs
      /// primero).
      pub fn variables(&self) -> Vec<String>
  }
  pub fn parse_latex(input: &str) -> Result<LatexAst, LatexError>
  ```

**Funciones soportadas** (dispatch por nombre de comando, exacto):
`sin`→`Func::Sin`, `cos`→`Func::Cos`, `tan`→`Func::Tan`, `ln`→`Func::Ln`,
`exp`→`Func::Exp`, `log`→`Func::Log10` (con o sin `_{10}`). Cualquier
otro nombre de función (`max`, `min`, `log` con otro subíndice, etc.) es
`LatexError::Unsupported`.

**Reglas algorítmicas no obvias** (el resto lo determina la gramática del
ADR + las firmas de arriba):
- `parse_term` multiplica implícitamente dos factores consecutivos si,
  tras parsear un factor, el siguiente token (mirando hacia adelante sin
  consumir) puede empezar un `primario`: un dígito, una letra ASCII, un
  comando que sea `sqrt`/`frac`/una función/una letra griega, o `(`/
  `\left`. Nunca si el siguiente token es `+`/`-`/`=`/`}`/`)`/fin de
  input/otro operador.
- El exponente y el subíndice sin llaves consumen exactamente un
  "primario mínimo": un solo dígito (no una corrida completa — si el
  siguiente carácter tras el primero también es dígito, se detiene
  igual, dejando el resto como token siguiente), una sola letra, o un
  comando completo (p. ej. `\pi`, que es un solo token aunque tenga
  varias letras en su nombre).
- `\sqrt` seguido de `[` lee una `expresión` como índice de la raíz,
  luego el `]` de cierre, luego el `grupo` del radicando; traduce a
  `Bin(Pow, radicando, Bin(Div, Num(1.0), índice))`.
- Reusar el mismo patrón de `enter()`/`leave()`/profundidad de
  `expression.rs::Parser` (con los mismos `MAX_NESTING_DEPTH`/
  `MAX_TREE_DEPTH` importados, no redefinidos) en cada punto donde la
  gramática original de `expression.rs` también lo hace (grupo, función,
  paréntesis, exponente, unario).

- [ ] **Step 1: Escribir las pruebas que fallan**

```rust
// --- casos verificados empíricamente contra MathLive (tabla del ADR) ---
#[test]
fn implicit_multiplication_of_single_letters() {
    assert_eq!(
        parse_latex("mc^2").unwrap(),
        LatexAst::Expr(Expr::Bin(BinOp::Mul, Box::new(Expr::Var("m".into())),
            Box::new(Expr::Bin(BinOp::Pow, Box::new(Expr::Var("c".into())), Box::new(Expr::Num(2.0))))))
    );
}

#[test]
fn pi_command_resolves_to_the_ascii_constant_name() {
    assert_eq!(parse_latex("\\pi").unwrap(), LatexAst::Expr(Expr::Var("pi".into())));
}

#[test]
fn number_then_letter_is_implicit_multiplication() {
    assert_eq!(
        parse_latex("2x").unwrap(),
        LatexAst::Expr(Expr::Bin(BinOp::Mul, Box::new(Expr::Num(2.0)), Box::new(Expr::Var("x".into()))))
    );
}

#[test]
fn explicit_cdot_and_times_and_grouped_parens() {
    assert_eq!(
        parse_latex("a\\cdot b").unwrap(),
        LatexAst::Expr(Expr::Bin(BinOp::Mul, Box::new(Expr::Var("a".into())), Box::new(Expr::Var("b".into()))))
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
        LatexAst::Expr(Expr::Bin(BinOp::Pow, Box::new(Expr::Var("x".into())),
            Box::new(Expr::Bin(BinOp::Div, Box::new(Expr::Num(1.0)), Box::new(Expr::Num(3.0))))))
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
    assert_eq!(parse_latex("\\log\\left(x\\right)").unwrap(),
        LatexAst::Expr(Expr::Call(Func::Log10, Box::new(Expr::Var("x".into())))));
    assert_eq!(parse_latex("\\log_{10}\\left(x\\right)").unwrap(),
        LatexAst::Expr(Expr::Call(Func::Log10, Box::new(Expr::Var("x".into())))));
}

#[test]
fn single_char_subscript_without_braces() {
    assert_eq!(parse_latex("x_1^2").unwrap(),
        LatexAst::Expr(Expr::Bin(BinOp::Pow, Box::new(Expr::Var("x_1".into())), Box::new(Expr::Num(2.0)))));
}

#[test]
fn braced_multi_char_subscript_is_one_name() {
    assert_eq!(parse_latex("v_{max}").unwrap(), LatexAst::Expr(Expr::Var("v_max".into())));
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
    assert_eq!(parse_latex("\\omega_0").unwrap(), LatexAst::Expr(Expr::Var("ω_0".into())));
    assert_eq!(parse_latex("\\tau").unwrap(), LatexAst::Expr(Expr::Var("τ".into())));
}

#[test]
fn unbraced_exponent_takes_exactly_one_token() {
    // x^10 == x^1 seguido de 0 como factor implícito, NUNCA x^10.
    let got = parse_latex("x^10").unwrap();
    assert_eq!(
        got,
        LatexAst::Expr(Expr::Bin(BinOp::Mul,
            Box::new(Expr::Bin(BinOp::Pow, Box::new(Expr::Var("x".into())), Box::new(Expr::Num(1.0)))),
            Box::new(Expr::Num(0.0))))
    );
    assert_eq!(parse_latex("x^{10}").unwrap(),
        LatexAst::Expr(Expr::Bin(BinOp::Pow, Box::new(Expr::Var("x".into())), Box::new(Expr::Num(10.0)))));
}

#[test]
fn equation_with_single_top_level_equals() {
    let got = parse_latex("x=y+1").unwrap();
    match got {
        LatexAst::Equation { lhs, rhs } => {
            assert_eq!(lhs, Expr::Var("x".into()));
            assert_eq!(rhs, Expr::Bin(BinOp::Add, Box::new(Expr::Var("y".into())), Box::new(Expr::Num(1.0))));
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
    assert!(matches!(parse_latex("\\pm"), Err(LatexError::Unsupported(_))));
    assert!(matches!(parse_latex("a=b=c"), Err(LatexError::Unsupported(_))));
    assert!(matches!(parse_latex("\\log_{2}\\left(x\\right)"), Err(LatexError::Unsupported(_))));
    assert!(matches!(parse_latex("a*b"), Err(LatexError::Unsupported(_))));
    assert!(matches!(parse_latex("a/b"), Err(LatexError::Unsupported(_))));
    assert!(matches!(parse_latex("\\left.x\\right."), Err(LatexError::Unsupported(_))));
}

#[test]
fn unknown_commands_are_explicit_errors() {
    assert!(matches!(parse_latex("\\blah{x}"), Err(LatexError::UnknownCommand(_))));
    assert!(matches!(parse_latex("\\Alpha"), Err(LatexError::UnknownCommand(_)))); // mayúscula mal escrita
    assert!(matches!(parse_latex("\\max(x)"), Err(LatexError::UnknownCommand(_))));
}

// --- Review Focus ---
#[test]
fn empty_input_is_a_clear_error() {
    assert_eq!(parse_latex(""), Err(LatexError::Expr(EvalError::EmptyExpression)));
    assert_eq!(parse_latex("   "), Err(LatexError::Expr(EvalError::EmptyExpression)));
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
    assert!(matches!(parse_latex(&deep), Err(LatexError::Expr(EvalError::NestingTooDeep))));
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
    assert_eq!(parse_latex("\\left (x\\right )").unwrap(), parse_latex("\\left(x\\right)").unwrap());
    assert_eq!(parse_latex("\\frac { a } { b }").unwrap(), parse_latex("\\frac{a}{b}").unwrap());
}
```

- [ ] **Step 2: Correr las pruebas y confirmar que fallan**

Run: `cargo test -p engineering-core math_latex`
Expected: FAIL (`parse_latex`/`LatexAst` no existen)

- [ ] **Step 3: Implementar la gramática (`parse_latex`, `LatexAst`,
  funciones `parse_*` privadas) en `math_latex.rs`**

- [ ] **Step 4: Correr las pruebas y confirmar que pasan**

Run: `cargo test -p engineering-core math_latex`
Expected: PASS (todas las de las Tareas 1–3)

- [ ] **Step 5: `cargo fmt` y `cargo clippy -p engineering-core` limpios**

Run: `cargo fmt -p engineering-core && cargo clippy -p engineering-core -- -D warnings`
Expected: sin cambios de fmt pendientes, sin warnings

- [ ] **Step 6: Commit**

```bash
git add crates/engineering-core/src/math_latex.rs
git commit -m "feat(m07): traductor LaTeX a Expr (ADR-0012)"
```

---

### Task 4: comando de Tauri `parse_math_latex`

**Files:**
- Modify: `app/src-tauri/src/lib.rs`

**Interfaces:**
- Consumes: `engineering_core::math_latex::{parse_latex, LatexAst}`,
  `engineering_core::expression::Lang`.
- Produces:
  ```rust
  #[derive(serde::Serialize)]
  #[serde(rename_all = "camelCase")]
  struct MathLatexResultDto {
      kind: String,            // "expression" | "equation"
      variables: Vec<String>,
      error: Option<String>,
  }
  #[tauri::command]
  fn parse_math_latex(latex: String, locale: Option<String>) -> MathLatexResultDto
  ```
  Registrado en el mismo `tauri::generate_handler![...]` que
  `evaluate_sheet`/`evaluate_plots`.

- [ ] **Step 1: Implementar `MathLatexResultDto` y `parse_math_latex` en
  `app/src-tauri/src/lib.rs`**, siguiendo exactamente el patrón de
  `evaluate_sheet` (mismo manejo de `locale`→`Lang::from_tag`, mismo
  `.message(lang)` en el campo `error`). En éxito: `kind` es
  `"expression"` o `"equation"` según la variante de `LatexAst`,
  `variables` es `LatexAst::variables()`, `error` es `None`. En error:
  `kind` es `""`, `variables` es `[]`, `error` es
  `Some(e.message(lang))`.

- [ ] **Step 2: Registrar `parse_math_latex` en `generate_handler!`**

- [ ] **Step 3: Verificar que compila**

Run: `cargo check` (desde `app/src-tauri`, o `cargo check -p app` desde
la raíz del workspace)
Expected: sin errores

- [ ] **Step 4: Commit**

```bash
git add app/src-tauri/src/lib.rs
git commit -m "feat(m07): comando de Tauri parse_math_latex"
```

---

### Task 5: documentación y verificación final

**Files:**
- Modify: `docs/adr/0012-math-latex-ast.md` (Estado: Aceptado →
  Aceptado e implementado, con la fecha y el rango de commits)
- Modify: `docs/PROJECT_STATUS.md` (sección M07: agregar el AST como
  hecho, con lo pendiente explícito — `\pm`, más de un `=`, unidades en
  LaTeX, bases de log distintas de 10, integración visual)
- Modify: `docs/ROADMAP.md` (ítem del backlog de M07)
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Correr toda la suite de Rust**

Run: `cargo test` (workspace completo), `cargo clippy -- -D warnings`,
`cargo fmt --check`
Expected: todo limpio, incluidas las pruebas de `expression.rs`/`sheet.rs`/
`plot.rs` ya existentes (sin regresiones)

- [ ] **Step 2: Actualizar `docs/adr/0012-math-latex-ast.md`**: cambiar
  "Estado" a "Aceptado e implementado (M07, continuación, `<fecha>`,
  commits `<primer-hash>`…`<último-hash>`)".

- [ ] **Step 3: Actualizar `docs/PROJECT_STATUS.md`**, sección M07 —
  agregar un párrafo: traductor LaTeX→`Expr` real (ADR-0012), comando de
  Tauri `parse_math_latex` probado con `cargo test`; pendiente
  explícito: `\pm`, ecuaciones con más de un `=`, unidades dentro de una
  ecuación LaTeX, bases de logaritmo ≠ 10, y toda integración visual (el
  comando existe pero nada en el frontend lo llama todavía — deliberado,
  ver ADR-0012 "Por qué").

- [ ] **Step 4: Actualizar `docs/ROADMAP.md`** (ítem de M07 en el
  backlog) y **`CHANGELOG.md`** (`[Unreleased]`) con una línea cada uno.

- [ ] **Step 5: Commit**

```bash
git add docs/adr/0012-math-latex-ast.md docs/PROJECT_STATUS.md docs/ROADMAP.md CHANGELOG.md
git commit -m "docs(m07): cerrar la porción del AST matemático (ADR-0012)"
```
