//! Cálculo vivo de un documento (ADR-0007, primera porción: un solo ámbito,
//! el documento).
//!
//! Cada bloque de cálculo es una expresión (`V / R`) o una definición
//! (`R := 4.7`). Las definiciones se identifican por el bloque que las
//! contiene (su `id` estable), y un bloque usa los nombres que otros
//! definen. Las dependencias forman un grafo dirigido: se evalúa en orden
//! topológico (el orden del documento no importa, como en una hoja de
//! cálculo), y cada problema es un diagnóstico del bloque, nunca un fallo
//! global ni un bucle:
//!
//! - nombre no definido, definido dos veces o reservado;
//! - definición circular (todos los bloques del ciclo lo indican);
//! - dependencia con error (el error no se propaga como si fuera propio).
//!
//! Renombrar o borrar una definición nunca reasigna en silencio: con un solo
//! ámbito no hay otra definición a la que caer (un duplicado es error).
//! Las referencias se resuelven por nombre en cada evaluación; guardarlas
//! por id del bloque es la porción siguiente (ADR-0007 §2).
//!
//! Recalcular solo lo afectado: `dependents_of` da los bloques que cambian
//! cuando cambia uno; la evaluación completa es determinista, así que un
//! bloque que no depende del cambio da siempre el mismo resultado.

use crate::expression::{is_reserved, is_valid_name, parse, EvalError, Expr, Lang};
use crate::units::{is_unit, Quantity};
use std::collections::{HashMap, HashSet, VecDeque};

/// Un bloque de cálculo tal como está en el documento.
#[derive(Debug, Clone, PartialEq)]
pub struct SheetBlock {
    pub id: String,
    pub source: String,
}

impl SheetBlock {
    pub fn new(id: impl Into<String>, source: impl Into<String>) -> Self {
        Self {
            id: id.into(),
            source: source.into(),
        }
    }
}

/// Diagnóstico de un bloque.
#[derive(Debug, Clone, PartialEq)]
pub enum SheetError {
    /// Error de la propia expresión (sintaxis, división por cero…).
    Expr(EvalError),
    /// Lo que va antes de `:=` no es un nombre.
    InvalidName(String),
    /// Intenta redefinir una constante o función.
    Reserved(String),
    /// El nombre se define en más de un bloque (todos lo indican).
    Duplicate(String),
    /// Usa un nombre que ningún bloque define.
    Undefined(String),
    /// Forma parte de una definición circular: los nombres del ciclo.
    Cycle(Vec<String>),
    /// Usa un nombre cuya definición tiene un error.
    Dependency(String),
}

impl SheetError {
    pub fn message(&self, lang: Lang) -> String {
        match (lang, self) {
            (l, SheetError::Expr(e)) => e.message(l),
            (Lang::Es, SheetError::InvalidName(n)) => format!(
                "«{n}» no es un nombre válido: empieza con una letra y usa letras, cifras o _"
            ),
            (Lang::En, SheetError::InvalidName(n)) => format!(
                "'{n}' is not a valid name: start with a letter and use letters, digits or _"
            ),
            (Lang::Es, SheetError::Reserved(n)) => {
                format!("«{n}» es un nombre reservado (constante o función)")
            }
            (Lang::En, SheetError::Reserved(n)) => {
                format!("'{n}' is a reserved name (constant or function)")
            }
            (Lang::Es, SheetError::Duplicate(n)) => {
                format!("«{n}» está definida en más de un cálculo")
            }
            (Lang::En, SheetError::Duplicate(n)) => {
                format!("'{n}' is defined in more than one calculation")
            }
            (Lang::Es, SheetError::Undefined(n)) => format!("«{n}» no está definida"),
            (Lang::En, SheetError::Undefined(n)) => format!("'{n}' is not defined"),
            (Lang::Es, SheetError::Cycle(names)) => {
                format!("Definición circular: {}", cycle_text(names))
            }
            (Lang::En, SheetError::Cycle(names)) => {
                format!("Circular definition: {}", cycle_text(names))
            }
            (Lang::Es, SheetError::Dependency(n)) => {
                format!("Depende de «{n}», que tiene un error")
            }
            (Lang::En, SheetError::Dependency(n)) => {
                format!("Depends on '{n}', which has an error")
            }
        }
    }
}

fn cycle_text(names: &[String]) -> String {
    let mut parts: Vec<&str> = names.iter().map(String::as_str).collect();
    if let Some(first) = names.first() {
        parts.push(first);
    }
    parts.join(" -> ")
}

/// Resultado de un bloque.
#[derive(Debug, Clone, PartialEq)]
pub struct BlockResult {
    pub id: String,
    /// Nombre que define (`R` en `R := 4.7`), si es una definición válida.
    pub defines: Option<String>,
    /// Nombres que usa, en orden de aparición (sin constantes).
    pub uses: Vec<String>,
    /// Magnitud en SI con su dimensión (`units::format` la presenta).
    pub value: Result<Quantity, SheetError>,
}

struct Parsed {
    defines: Option<String>,
    expr: Result<Expr, SheetError>,
}

/// Separa `nombre := expresión`. Un `:=` que no forma una definición válida
/// es un diagnóstico (no se evalúa como expresión).
fn parse_block(source: &str) -> Parsed {
    let Some((left, right)) = source.split_once(":=") else {
        return Parsed {
            defines: None,
            expr: parse(source).map_err(SheetError::Expr),
        };
    };
    let name = left.trim();
    if !is_valid_name(name) {
        return Parsed {
            defines: None,
            expr: Err(SheetError::InvalidName(name.to_string())),
        };
    }
    if is_reserved(name) {
        return Parsed {
            defines: None,
            expr: Err(SheetError::Reserved(name.to_string())),
        };
    }
    Parsed {
        defines: Some(name.to_string()),
        expr: parse(right).map_err(SheetError::Expr),
    }
}

/// Evalúa todos los bloques de un documento. Devuelve un resultado por
/// bloque, en el mismo orden.
pub fn evaluate_sheet(blocks: &[SheetBlock]) -> Vec<BlockResult> {
    let parsed: Vec<Parsed> = blocks.iter().map(|b| parse_block(&b.source)).collect();
    let uses: Vec<Vec<String>> = parsed
        .iter()
        .map(|p| p.expr.as_ref().map(Expr::variables).unwrap_or_default())
        .collect();

    // Quién define cada nombre.
    let mut definers: HashMap<&str, Vec<usize>> = HashMap::new();
    for (i, p) in parsed.iter().enumerate() {
        if let Some(n) = &p.defines {
            definers.entry(n.as_str()).or_default().push(i);
        }
    }
    let unique_definer = |name: &str| match definers.get(name) {
        Some(v) if v.len() == 1 => Some(v[0]),
        _ => None,
    };

    let n = blocks.len();
    let mut value: Vec<Option<Result<Quantity, SheetError>>> = vec![None; n];

    // Errores que no dependen de nadie: sintaxis, nombres, duplicados.
    for (i, p) in parsed.iter().enumerate() {
        if let Err(e) = &p.expr {
            value[i] = Some(Err(e.clone()));
        } else if let Some(name) = &p.defines {
            if definers[name.as_str()].len() > 1 {
                value[i] = Some(Err(SheetError::Duplicate(name.clone())));
            }
        }
    }

    // Grafo: arista definidor → usuario. Usar algo inexistente o duplicado
    // es un diagnóstico inmediato (no hay a quién esperar).
    let mut deps: Vec<Vec<usize>> = vec![Vec::new(); n];
    let mut users: Vec<Vec<usize>> = vec![Vec::new(); n];
    for i in 0..n {
        if value[i].is_some() {
            continue;
        }
        for u in &uses[i] {
            match (definers.get(u.as_str()), unique_definer(u)) {
                // Sin variable con ese nombre: una unidad (`s` en `m/s`).
                (None, _) if is_unit(u) => {}
                (None, _) => {
                    value[i] = Some(Err(SheetError::Undefined(u.clone())));
                    break;
                }
                (Some(_), None) => {
                    value[i] = Some(Err(SheetError::Dependency(u.clone())));
                    break;
                }
                (Some(_), Some(d)) => {
                    if !deps[i].contains(&d) {
                        deps[i].push(d);
                        users[d].push(i);
                    }
                }
            }
        }
    }

    // Orden topológico (Kahn) sobre los bloques sin diagnóstico previo; los
    // bloques ya resueltos (con error) cuentan como hechos y su usuario
    // verá "depende de" al evaluarse.
    let mut pending: Vec<usize> = (0..n)
        .map(|i| deps[i].iter().filter(|&&d| value[d].is_none()).count())
        .collect();
    let mut queue: VecDeque<usize> = (0..n)
        .filter(|&i| value[i].is_none() && pending[i] == 0)
        .collect();
    let mut values: HashMap<String, Quantity> = HashMap::new();
    while let Some(i) = queue.pop_front() {
        let result = evaluate_block(&parsed[i], &deps[i], &parsed, &value, &values);
        if let (Ok(v), Some(name)) = (&result, &parsed[i].defines) {
            values.insert(name.clone(), *v);
        }
        value[i] = Some(result);
        for &u in &users[i] {
            if value[u].is_none() {
                pending[u] -= 1;
                if pending[u] == 0 {
                    queue.push_back(u);
                }
            }
        }
    }

    // Lo que queda sin resolver está en un ciclo o depende de uno.
    let remaining: Vec<usize> = (0..n).filter(|&i| value[i].is_none()).collect();
    let remaining_set: HashSet<usize> = remaining.iter().copied().collect();
    for &i in &remaining {
        if let Some(path) = shortest_cycle(i, &deps, &remaining_set) {
            // El ciclo real desde este bloque: i usa a…, que usa a…, hasta i.
            let names = path
                .iter()
                .filter_map(|&k| parsed[k].defines.clone())
                .collect();
            value[i] = Some(Err(SheetError::Cycle(names)));
        }
    }
    for &i in &remaining {
        if value[i].is_none() {
            // Depende (directa o indirectamente) de un ciclo.
            let dep = deps[i]
                .iter()
                .find(|&&d| remaining_set.contains(&d))
                .and_then(|&d| parsed[d].defines.clone())
                .unwrap_or_default();
            value[i] = Some(Err(SheetError::Dependency(dep)));
        }
    }

    blocks
        .iter()
        .enumerate()
        .map(|(i, b)| BlockResult {
            id: b.id.clone(),
            defines: parsed[i].defines.clone(),
            uses: uses[i].clone(),
            value: value[i].take().expect("todo bloque queda resuelto"),
        })
        .collect()
}

/// Ciclo más corto que pasa por `start` siguiendo «usa a» (aristas `deps`)
/// entre los bloques aún sin resolver: `[start, …]` sin repetir el inicio.
/// Búsqueda en anchura: iterativa, sin recursión.
fn shortest_cycle(
    start: usize,
    deps: &[Vec<usize>],
    allowed: &HashSet<usize>,
) -> Option<Vec<usize>> {
    let mut parent: HashMap<usize, usize> = HashMap::new();
    let mut queue = VecDeque::from([start]);
    while let Some(x) = queue.pop_front() {
        for &y in &deps[x] {
            if !allowed.contains(&y) {
                continue;
            }
            if y == start {
                let mut path = vec![x];
                let mut cur = x;
                while cur != start {
                    cur = parent[&cur];
                    path.push(cur);
                }
                path.reverse();
                return Some(path);
            }
            if let std::collections::hash_map::Entry::Vacant(e) = parent.entry(y) {
                e.insert(x);
                queue.push_back(y);
            }
        }
    }
    None
}

fn evaluate_block(
    p: &Parsed,
    deps: &[usize],
    parsed: &[Parsed],
    value: &[Option<Result<Quantity, SheetError>>],
    values: &HashMap<String, Quantity>,
) -> Result<Quantity, SheetError> {
    // Una dependencia con error: el diagnóstico es "depende de", no el suyo.
    for &d in deps {
        if let Some(Err(_)) = &value[d] {
            return Err(SheetError::Dependency(
                parsed[d].defines.clone().unwrap_or_default(),
            ));
        }
    }
    let expr = p.expr.as_ref().map_err(Clone::clone)?;
    expr.eval(&|name| values.get(name).copied())
        .map_err(SheetError::Expr)
}

/// Bloques (por índice) cuyo resultado puede cambiar si cambia el bloque
/// `changed`: él mismo y todo lo que depende de él, directa o
/// indirectamente. Es lo que hay que recalcular.
pub fn dependents_of(blocks: &[SheetBlock], changed: usize) -> Vec<usize> {
    let parsed: Vec<Parsed> = blocks.iter().map(|b| parse_block(&b.source)).collect();
    let mut out = vec![changed];
    let mut names: Vec<String> = parsed[changed].defines.iter().cloned().collect();
    while let Some(name) = names.pop() {
        for (i, p) in parsed.iter().enumerate() {
            if out.contains(&i) {
                continue;
            }
            let uses = p.expr.as_ref().map(Expr::variables).unwrap_or_default();
            if uses.contains(&name) {
                out.push(i);
                names.extend(p.defines.iter().cloned());
            }
        }
    }
    out.sort_unstable();
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sheet(sources: &[&str]) -> Vec<BlockResult> {
        let blocks: Vec<SheetBlock> = sources
            .iter()
            .enumerate()
            .map(|(i, s)| SheetBlock::new(format!("b{i}"), *s))
            .collect();
        evaluate_sheet(&blocks)
    }

    fn val(r: &BlockResult) -> f64 {
        r.value.clone().unwrap().value
    }

    #[test]
    fn definitions_and_uses_in_any_order() {
        // V se usa antes de definirse en el documento: el grafo manda.
        let r = sheet(&["P := V * I", "V := I * R", "R := 4.7", "I := 2.5", "P / I"]);
        assert_eq!(val(&r[2]), 4.7);
        assert_eq!(val(&r[3]), 2.5);
        assert!((val(&r[1]) - 11.75).abs() < 1e-12);
        assert!((val(&r[0]) - 29.375).abs() < 1e-12);
        assert!((val(&r[4]) - 11.75).abs() < 1e-12);
        assert_eq!(r[1].defines.as_deref(), Some("V"));
        assert_eq!(r[1].uses, vec!["I", "R"]);
        assert_eq!(r[4].defines, None);
        assert_eq!(r[4].uses, vec!["P", "I"]);
    }

    #[test]
    fn undefined_name_is_a_diagnostic_of_that_block_only() {
        let r = sheet(&["a := 2", "a * b", "a + 1"]);
        assert_eq!(r[1].value, Err(SheetError::Undefined("b".into())));
        assert_eq!(val(&r[2]), 3.0);
    }

    #[test]
    fn duplicate_definitions_mark_both_and_their_users() {
        let r = sheet(&["x := 1", "x := 2", "x + 1", "y := 3"]);
        assert_eq!(r[0].value, Err(SheetError::Duplicate("x".into())));
        assert_eq!(r[1].value, Err(SheetError::Duplicate("x".into())));
        assert_eq!(r[2].value, Err(SheetError::Dependency("x".into())));
        assert_eq!(val(&r[3]), 3.0);
    }

    #[test]
    fn cycles_are_diagnostics_not_loops() {
        // En orden del documento c, a, b; el ciclo real es a -> b -> c -> a
        // y cada bloque lo muestra empezando por sí mismo.
        let r = sheet(&["c := a - 3", "a := b + 1", "b := c * 2", "d := 5", "a + d"]);
        let cycle = |v: [&str; 3]| Err(SheetError::Cycle(v.map(String::from).to_vec()));
        assert_eq!(r[0].value, cycle(["c", "a", "b"]));
        assert_eq!(r[1].value, cycle(["a", "b", "c"]));
        assert_eq!(r[2].value, cycle(["b", "c", "a"]));
        assert_eq!(val(&r[3]), 5.0);
        assert_eq!(r[4].value, Err(SheetError::Dependency("a".into())));
        // Autorreferencia.
        let r = sheet(&["x := x + 1"]);
        assert_eq!(r[0].value, Err(SheetError::Cycle(vec!["x".into()])));
    }

    #[test]
    fn errors_propagate_as_dependency_not_as_their_own() {
        let r = sheet(&["k := 1 / 0", "m := k * 2", "m + 1", "ok := 2"]);
        assert_eq!(r[0].value, Err(SheetError::Expr(EvalError::DivisionByZero)));
        assert_eq!(r[1].value, Err(SheetError::Dependency("k".into())));
        assert_eq!(r[2].value, Err(SheetError::Dependency("m".into())));
        assert_eq!(val(&r[3]), 2.0);
    }

    #[test]
    fn invalid_and_reserved_names() {
        let r = sheet(&[
            "2x := 3",
            "pi := 3",
            "sin := 1",
            "a b := 1",
            " ω := 2 ",
            "ω * 2",
        ]);
        assert_eq!(r[0].value, Err(SheetError::InvalidName("2x".into())));
        assert_eq!(r[1].value, Err(SheetError::Reserved("pi".into())));
        assert_eq!(r[2].value, Err(SheetError::Reserved("sin".into())));
        assert_eq!(r[3].value, Err(SheetError::InvalidName("a b".into())));
        assert_eq!(val(&r[5]), 4.0);
    }

    #[test]
    fn constants_need_no_definition_and_empty_blocks_say_so() {
        let r = sheet(&["r := 2", "pi * r ^ 2", ""]);
        assert!((val(&r[1]) - std::f64::consts::PI * 4.0).abs() < 1e-12);
        assert_eq!(r[1].uses, vec!["r"]);
        assert_eq!(
            r[2].value,
            Err(SheetError::Expr(EvalError::EmptyExpression))
        );
    }

    #[test]
    fn changing_a_global_updates_only_its_dependents() {
        // Prueba de aceptación de ADR-0007 (en un solo ámbito).
        let before = sheet(&["R := 4.7", "I := 2", "V := I * R", "Q := 10", "Q * 3"]);
        let after = sheet(&["R := 10", "I := 2", "V := I * R", "Q := 10", "Q * 3"]);
        assert_eq!(val(&after[2]), 20.0);
        assert_ne!(val(&before[2]), val(&after[2]));
        for i in [1, 3, 4] {
            assert_eq!(before[i], after[i], "bloque {i} no depende de R");
        }
        let blocks: Vec<SheetBlock> = ["R := 10", "I := 2", "V := I * R", "Q := 10", "V + Q"]
            .iter()
            .enumerate()
            .map(|(i, s)| SheetBlock::new(format!("b{i}"), *s))
            .collect();
        assert_eq!(dependents_of(&blocks, 0), vec![0, 2, 4]);
        assert_eq!(dependents_of(&blocks, 3), vec![3, 4]);
        assert_eq!(dependents_of(&blocks, 1), vec![1, 2, 4]);
    }

    #[test]
    fn variables_carry_units() {
        use crate::units::{format, unit};
        let r = sheet(&[
            "R := 4.7 kΩ",
            "I := 2.5 mA",
            "V := I * R",
            "P := V * I",
            "V + 1 m",
        ]);
        let v = r[2].value.clone().unwrap();
        assert!((v.value - 11.75).abs() < 1e-9);
        assert_eq!(v.dim, unit("V").unwrap().dim);
        let (shown, symbol) = format(r[3].value.clone().unwrap());
        assert!((shown - 29.375).abs() < 1e-9);
        assert_eq!(symbol, "mW");
        assert!(matches!(
            r[4].value,
            Err(SheetError::Expr(EvalError::IncompatibleUnits(_, _)))
        ));
        // Una unidad usada como nombre no es «no definida».
        let r = sheet(&["d := 100 m", "t := 9.58 s", "d / t / (m/s)"]);
        assert!((val(&r[2]) - 100.0 / 9.58).abs() < 1e-9);
        assert_eq!(r[2].uses, vec!["d", "t", "m", "s"]);
        // Una variable del documento gana a la unidad del mismo nombre.
        let r = sheet(&["s := 3", "s * 2"]);
        assert_eq!(val(&r[1]), 6.0);
    }

    #[test]
    fn long_chains_do_not_recurse() {
        // 5 000 definiciones encadenadas: el orden es iterativo (Kahn), sin
        // recursión que pueda desbordar la pila.
        let mut sources = vec!["x0 := 1".to_string()];
        for i in 1..5_000 {
            sources.push(format!("x{i} := x{} + 1", i - 1));
        }
        let refs: Vec<&str> = sources.iter().map(String::as_str).collect();
        let r = sheet(&refs);
        assert_eq!(val(&r[4_999]), 5_000.0);
    }

    #[test]
    fn messages_in_both_languages() {
        let errors = [
            SheetError::InvalidName("2x".into()),
            SheetError::Reserved("pi".into()),
            SheetError::Duplicate("x".into()),
            SheetError::Undefined("b".into()),
            SheetError::Cycle(vec!["a".into(), "b".into()]),
            SheetError::Dependency("k".into()),
        ];
        for e in &errors {
            let es = e.message(Lang::Es);
            let en = e.message(Lang::En);
            assert_ne!(es, en);
            assert!(en.is_ascii(), "{en}");
        }
        assert_eq!(
            SheetError::Cycle(vec!["a".into(), "b".into()]).message(Lang::Es),
            "Definición circular: a -> b -> a"
        );
    }
}
