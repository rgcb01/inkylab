//! Cálculo vivo de un documento (ADR-0007).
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
//! **Alcances por capítulo** (segunda porción, ADR-0007 §3): cada bloque
//! pertenece a un capítulo (`scope`, un índice — 0 si el documento no tiene
//! capítulos todavía, el caso de antes). Por defecto una definición es
//! **privada**: solo la ven los bloques de su propio capítulo (el ámbito
//! más interno gana, sin necesidad de marcar nada — así dos capítulos
//! pueden repetir `V` y `R` y dar resultados independientes, la prueba de
//! aceptación del documento maestro). Marcar un bloque **global**
//! (`SheetBlock::global`) la hace visible desde cualquier capítulo que no
//! tenga su propia definición local de ese nombre. Dos definiciones que
//! compiten por el mismo nombre desde el mismo punto de vista (mismo
//! capítulo, o globales de capítulos distintos) son `Duplicate`, igual que
//! hoy con un solo ámbito — con un solo capítulo (el caso de antes) el
//! comportamiento es idéntico al de antes, probado.
//!
//! Renombrar o borrar una definición nunca reasigna en silencio: dentro de
//! su alcance no hay otra definición a la que caer (un duplicado es
//! error). Las referencias se resuelven por nombre en cada evaluación, ya
//! con la regla de alcance de arriba; guardarlas por id del bloque (para
//! que sobrevivan a un renombrado) sigue pendiente (ADR-0007 §2).
//!
//! Recalcular solo lo afectado: `dependents_of` da los bloques que cambian
//! cuando cambia uno; la evaluación completa es determinista, así que un
//! bloque que no depende del cambio da siempre el mismo resultado.
//!
//! Fuera de esta porción (documentado como pendiente, ADR-0007): la
//! referencia calificada explícita (`capA.V`) para nombrar un alcance que
//! no es ni el propio ni un global único; la visibilidad intermedia
//! "pública" del documento maestro (aquí solo hay privada/global); y la
//! mutabilidad `constante | variable` (cada nombre tiene una única
//! definición autoritativa, como en una hoja de cálculo — no hay
//! reasignación secuencial en el tiempo).

use crate::expression::{is_reserved, is_valid_name, parse, EvalError, Expr, Lang};
use crate::units::{is_unit, Quantity};
use std::collections::{HashMap, HashSet, VecDeque};

/// Un bloque de cálculo tal como está en el documento.
#[derive(Debug, Clone, PartialEq)]
pub struct SheetBlock {
    pub id: String,
    pub source: String,
    /// Capítulo al que pertenece (índice; 0 si el documento no tiene
    /// capítulos — equivalente a un solo ámbito, el comportamiento de antes).
    pub scope: usize,
    /// Visible desde cualquier capítulo (si no, solo desde el suyo).
    pub global: bool,
}

impl SheetBlock {
    pub fn new(id: impl Into<String>, source: impl Into<String>) -> Self {
        Self {
            id: id.into(),
            source: source.into(),
            scope: 0,
            global: false,
        }
    }

    /// Pertenece al capítulo `scope` (0 = sin capítulos / el implícito).
    pub fn in_chapter(mut self, scope: usize) -> Self {
        self.scope = scope;
        self
    }

    /// Visible desde cualquier capítulo, no solo el suyo.
    pub fn global(mut self) -> Self {
        self.global = true;
        self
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
    /// El nombre compite con otra definición visible desde el mismo punto
    /// (mismo capítulo, o global de otro capítulo): todas lo indican.
    Duplicate(String),
    /// Usa un nombre que ningún bloque visible define.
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

/// El grafo de un documento: a qué bloque resuelve cada nombre que usa cada
/// bloque (ya con la regla de alcance — local antes que global), y los
/// diagnósticos que no dependen de evaluar nada (sintaxis, nombres,
/// duplicados, no definida). Construido una sola vez y compartido por
/// `evaluate_sheet` y `dependents_of`, así los dos ven exactamente la misma
/// resolución de nombres.
struct Graph {
    parsed: Vec<Parsed>,
    uses: Vec<Vec<String>>,
    /// `value[i]`: diagnóstico ya decidido sin evaluar (si lo hay).
    value: Vec<Option<Result<Quantity, SheetError>>>,
    /// Bloque del que depende cada bloque (sin repetir), por índice.
    deps: Vec<Vec<usize>>,
    /// Bloques que usan a cada bloque (la arista inversa de `deps`).
    users: Vec<Vec<usize>>,
    /// Para cada bloque, a qué índice de bloque resuelve cada nombre que usa
    /// (los nombres ambiguos o no definidos no aparecen: ya son diagnóstico).
    resolved: Vec<HashMap<String, usize>>,
}

fn build_graph(blocks: &[SheetBlock]) -> Graph {
    let n = blocks.len();
    let parsed: Vec<Parsed> = blocks.iter().map(|b| parse_block(&b.source)).collect();
    let uses: Vec<Vec<String>> = parsed
        .iter()
        .map(|p| p.expr.as_ref().map(Expr::variables).unwrap_or_default())
        .collect();

    // Quién define cada nombre, por capítulo (incluye privadas y globales:
    // dos definiciones del mismo nombre en el mismo capítulo siempre
    // chocan, sea cual sea su visibilidad) y, aparte, solo las globales,
    // por nombre, sin importar el capítulo (visibles desde cualquier otro).
    let mut local_definers: HashMap<(usize, &str), Vec<usize>> = HashMap::new();
    let mut global_definers: HashMap<&str, Vec<usize>> = HashMap::new();
    for (i, p) in parsed.iter().enumerate() {
        if let Some(name) = &p.defines {
            local_definers
                .entry((blocks[i].scope, name.as_str()))
                .or_default()
                .push(i);
            if blocks[i].global {
                global_definers.entry(name.as_str()).or_default().push(i);
            }
        }
    }

    let mut value: Vec<Option<Result<Quantity, SheetError>>> = vec![None; n];

    // Errores que no dependen de nadie: sintaxis, nombres, duplicados.
    for (i, p) in parsed.iter().enumerate() {
        if let Err(e) = &p.expr {
            value[i] = Some(Err(e.clone()));
        } else if let Some(name) = &p.defines {
            let local_conflict = local_definers[&(blocks[i].scope, name.as_str())].len() > 1;
            let global_conflict = blocks[i].global && global_definers[name.as_str()].len() > 1;
            if local_conflict || global_conflict {
                value[i] = Some(Err(SheetError::Duplicate(name.clone())));
            }
        }
    }

    // Grafo: arista definidor → usuario. El propio capítulo gana siempre
    // (sombreado); si no define el nombre, se busca una global única de
    // cualquier capítulo. Ambiguo (local o global) o inexistente (y no es
    // una unidad) es un diagnóstico inmediato (no hay a quién esperar).
    let mut deps: Vec<Vec<usize>> = vec![Vec::new(); n];
    let mut users: Vec<Vec<usize>> = vec![Vec::new(); n];
    let mut resolved: Vec<HashMap<String, usize>> = vec![HashMap::new(); n];
    for i in 0..n {
        if value[i].is_some() {
            continue;
        }
        let scope = blocks[i].scope;
        for u in &uses[i] {
            let definer = match local_definers.get(&(scope, u.as_str())) {
                Some(v) if v.len() == 1 => Some(Some(v[0])),
                Some(_) => Some(None), // ambiguo en el propio capítulo
                None => match global_definers.get(u.as_str()) {
                    Some(v) if v.len() == 1 => Some(Some(v[0])),
                    Some(_) => Some(None), // ambiguo entre globales
                    None => None,          // nadie lo define: ¿una unidad?
                },
            };
            match definer {
                Some(Some(d)) => {
                    resolved[i].insert(u.clone(), d);
                    if !deps[i].contains(&d) {
                        deps[i].push(d);
                        users[d].push(i);
                    }
                }
                Some(None) => {
                    value[i] = Some(Err(SheetError::Dependency(u.clone())));
                    break;
                }
                None if is_unit(u) => {} // `s` en `m/s`: la unidad, no una variable
                None => {
                    value[i] = Some(Err(SheetError::Undefined(u.clone())));
                    break;
                }
            }
        }
    }

    Graph {
        parsed,
        uses,
        value,
        deps,
        users,
        resolved,
    }
}

/// Evalúa todos los bloques de un documento. Devuelve un resultado por
/// bloque, en el mismo orden.
pub fn evaluate_sheet(blocks: &[SheetBlock]) -> Vec<BlockResult> {
    let n = blocks.len();
    let Graph {
        parsed,
        uses,
        mut value,
        deps,
        users,
        resolved,
    } = build_graph(blocks);

    // Orden topológico (Kahn) sobre los bloques sin diagnóstico previo; los
    // bloques ya resueltos (con error) cuentan como hechos y su usuario
    // verá "depende de" al evaluarse.
    let mut pending: Vec<usize> = (0..n)
        .map(|i| deps[i].iter().filter(|&&d| value[d].is_none()).count())
        .collect();
    let mut queue: VecDeque<usize> = (0..n)
        .filter(|&i| value[i].is_none() && pending[i] == 0)
        .collect();
    // Valor de cada bloque por su propio índice — nunca por nombre, así un
    // nombre privado repetido en dos capítulos no se confunde entre sí
    // (cada bloque consulta solo los índices que `resolved` le indicó).
    let mut values_by_index: Vec<Option<Quantity>> = vec![None; n];
    while let Some(i) = queue.pop_front() {
        let result = evaluate_block(
            &parsed[i],
            &deps[i],
            &parsed,
            &value,
            &resolved[i],
            &values_by_index,
        );
        if let Ok(v) = &result {
            values_by_index[i] = Some(*v);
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
    resolved: &HashMap<String, usize>,
    values_by_index: &[Option<Quantity>],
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
    expr.eval(&|name| resolved.get(name).and_then(|&idx| values_by_index[idx]))
        .map_err(SheetError::Expr)
}

/// Bloques (por índice) cuyo resultado puede cambiar si cambia el bloque
/// `changed`: él mismo y todo lo que depende de él, directa o
/// indirectamente (ya con la resolución real de alcances: un bloque de
/// otro capítulo que repite el mismo nombre en privado NO es dependiente).
/// Es lo que hay que recalcular.
pub fn dependents_of(blocks: &[SheetBlock], changed: usize) -> Vec<usize> {
    let Graph { users, .. } = build_graph(blocks);
    let mut out = vec![changed];
    let mut stack = vec![changed];
    while let Some(i) = stack.pop() {
        for &u in &users[i] {
            if !out.contains(&u) {
                out.push(u);
                stack.push(u);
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

    // ── Alcances por capítulo (ADR-0007 §3, segunda porción) ─────────────

    fn sheet_scoped(blocks: Vec<SheetBlock>) -> Vec<BlockResult> {
        evaluate_sheet(&blocks)
    }

    #[test]
    fn two_chapters_with_the_same_names_are_independent() {
        // Prueba de aceptación exacta del documento maestro: dos capítulos
        // con V y R repetidos dan resultados independientes.
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7").in_chapter(0),
            SheetBlock::new("a-i", "I := 2").in_chapter(0),
            SheetBlock::new("a-v", "V := I * R").in_chapter(0),
            SheetBlock::new("b-r", "R := 10").in_chapter(1),
            SheetBlock::new("b-i", "I := 3").in_chapter(1),
            SheetBlock::new("b-v", "V := I * R").in_chapter(1),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(val(&r[0]), 4.7);
        assert_eq!(val(&r[2]), 9.4); // capítulo A: 2 * 4.7
        assert_eq!(val(&r[3]), 10.0);
        assert_eq!(val(&r[5]), 30.0); // capítulo B: 3 * 10, no 9.4
    }

    #[test]
    fn a_global_definition_is_visible_from_other_chapters_and_updates_them() {
        let make = |vref: f64| {
            vec![
                SheetBlock::new("g", format!("Vref := {vref}"))
                    .in_chapter(0)
                    .global(),
                SheetBlock::new("a-r", "R := 4.7").in_chapter(1),
                SheetBlock::new("a-v", "V := Vref / R").in_chapter(1),
                SheetBlock::new("b-r", "R := 10").in_chapter(2),
                SheetBlock::new("b-v", "V := Vref / R").in_chapter(2),
            ]
        };
        let before = sheet_scoped(make(10.0));
        assert!((val(&before[2]) - 10.0 / 4.7).abs() < 1e-9);
        assert_eq!(val(&before[4]), 1.0);
        // Cambiar la global actualiza a sus dos dependientes, uno por
        // capítulo; lo que no depende de ella (R de cada capítulo) no cambia.
        let after = sheet_scoped(make(20.0));
        assert!((val(&after[2]) - 20.0 / 4.7).abs() < 1e-9);
        assert_eq!(val(&after[4]), 2.0);
        assert_eq!(before[1], after[1]);
        assert_eq!(before[3], after[3]);
    }

    #[test]
    fn a_chapter_can_shadow_a_global_with_its_own_private_definition() {
        // El ámbito más interno gana (sombreado permitido): el capítulo que
        // define su propio R ignora el R global, sin pedirlo explícitamente.
        let blocks = vec![
            SheetBlock::new("g", "R := 100").in_chapter(0).global(),
            SheetBlock::new("a-use", "R * 2").in_chapter(1), // ve el global: 200
            SheetBlock::new("b-r", "R := 5").in_chapter(2),  // su propio R
            SheetBlock::new("b-use", "R * 2").in_chapter(2), // ve el suyo: 10
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(val(&r[1]), 200.0);
        assert_eq!(val(&r[3]), 10.0);
    }

    #[test]
    fn two_globals_with_the_same_name_are_an_ambiguous_duplicate() {
        let blocks = vec![
            SheetBlock::new("a", "V := 1").in_chapter(0).global(),
            SheetBlock::new("b", "V := 2").in_chapter(1).global(),
            SheetBlock::new("c-use", "V * 2").in_chapter(2),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(r[0].value, Err(SheetError::Duplicate("V".into())));
        assert_eq!(r[1].value, Err(SheetError::Duplicate("V".into())));
        assert_eq!(r[2].value, Err(SheetError::Dependency("V".into())));
    }

    #[test]
    fn a_private_definition_in_another_chapter_is_simply_undefined() {
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7").in_chapter(0),
            SheetBlock::new("b-use", "R * 2").in_chapter(1),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(r[1].value, Err(SheetError::Undefined("R".into())));
    }

    #[test]
    fn dependents_of_respects_scope() {
        // Cambiar el R privado del capítulo A no afecta al R (ni al V) del
        // capítulo B, aunque compartan nombre.
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7").in_chapter(0),
            SheetBlock::new("a-v", "V := R * 2").in_chapter(0),
            SheetBlock::new("b-r", "R := 10").in_chapter(1),
            SheetBlock::new("b-v", "V := R * 2").in_chapter(1),
        ];
        assert_eq!(dependents_of(&blocks, 0), vec![0, 1]);
        assert_eq!(dependents_of(&blocks, 2), vec![2, 3]);
    }

    #[test]
    fn documents_without_chapters_behave_exactly_as_before() {
        // scope=0 para todos (el valor por defecto de SheetBlock::new):
        // ni un documento sin capítulos ni las pruebas de arriba cambian.
        let r = sheet(&["R := 4.7", "V := R * 2"]);
        assert_eq!(val(&r[1]), 9.4);
    }
}
