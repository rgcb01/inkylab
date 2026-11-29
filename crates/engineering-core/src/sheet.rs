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
//! capítulos todavía, el caso de antes). Marcar un bloque **global**
//! (`Visibility::Global`) la hace visible desde cualquier capítulo que no
//! tenga su propia definición local de ese nombre.
//!
//! **Visibilidad "pública" y página** (cuarta porción, ADR-0007 §3): dentro
//! de un capítulo, cada bloque pertenece además a una página (`page`, un
//! índice — 0 si no hay marca de página antes de él, igual que `scope` con
//! los capítulos). Tres niveles, del más amplio al más estrecho
//! (`Visibility`):
//!
//! - **Global**: visible desde cualquier capítulo.
//! - **Pública** (el valor por defecto — el comportamiento de antes de esta
//!   porción, sin cambios): visible desde todo su capítulo, sus páginas
//!   incluidas (documento maestro: "capítulo propietario y sus
//!   descendientes" — hoy la única jerarquía bajo un capítulo son sus
//!   páginas, ADR-0008; no hay todavía subcapítulos).
//! - **Privada**: visible solo desde su propia página (o, si no está dentro
//!   de ninguna, solo desde el resto del capítulo que tampoco lo está —
//!   misma idea que "un documento sin capítulos es un único capítulo" o "un
//!   capítulo sin páginas es una sola página implícita", ya usada en
//!   ADR-0008: sin páginas, privada y pública dan el mismo resultado).
//!
//! El ámbito más interno gana siempre (sombreado permitido, sin marcar
//! nada): una privada oculta a una pública del mismo nombre en su misma
//! página, y una pública oculta a una global — así dos capítulos (o dos
//! páginas de un mismo capítulo) pueden repetir `V` y `R` y dar resultados
//! independientes, la prueba de aceptación del documento maestro. Dos
//! definiciones del mismo nombre que compiten desde el mismo punto de vista
//! (misma página si son privadas, mismo capítulo si son públicas, o
//! globales de capítulos distintos) son `Duplicate`; una privada y una
//! pública del mismo nombre en el mismo capítulo NO compiten entre sí (es
//! sombreado, no conflicto), igual que hoy una pública y una global no
//! compiten. Con un solo capítulo y sin páginas (el caso de antes) el
//! comportamiento es idéntico al de antes, probado.
//!
//! Borrar una definición nunca reasigna en silencio: dentro de su alcance no
//! hay otra definición a la que caer (un duplicado es error). Las
//! referencias se resuelven por nombre en cada evaluación, ya con la regla
//! de alcance de arriba.
//!
//! **Referencias por id** (tercera porción, ADR-0007 §2): un bloque puede
//! mandar, junto a su texto, qué id resolvió la última vez cada nombre que
//! usa (`SheetBlock::refs`, aprendido en la evaluación anterior — no se
//! guarda en el archivo, solo dura la sesión de edición). Si un nombre deja
//! de resolver por sí solo (porque el bloque que lo definía cambió de
//! nombre) pero ese id sigue siendo un definidor visible desde el mismo
//! alcance, la referencia **sobrevive al renombrado**: se sigue evaluando
//! con su valor y el resultado dice qué nombre nuevo debería escribirse en
//! su lugar (`BlockResult::renamed`), para que el frontend reescriba el
//! texto. Si el id ya no existe o ya no es visible (p. ej. se borró, o el
//! bloque se movió a otro capítulo privado), no hay a qué cosa caer: es
//! "no definida", nunca una reasignación muda a otra definición distinta
//! que por casualidad comparte el nombre — eso (sobrevivir a un *traslado*
//! entre capítulos) sigue sin decidirse y queda fuera de esta porción.
//!
//! Recalcular solo lo afectado: `dependents_of` da los bloques que cambian
//! cuando cambia uno; la evaluación completa es determinista, así que un
//! bloque que no depende del cambio da siempre el mismo resultado.
//!
//! **Referencia calificada** (quinta porción, ADR-0007 §3): `capítulo.nombre`
//! (`expression.rs` la tokeniza como un único nombre opaco) nombra
//! explícitamente la **pública** de un capítulo que no es ni el propio ni
//! una global — para eso, no hace falta marcar nada `Global`. `capítulo` es
//! el título del capítulo, SOLO si ese título es él solo un nombre válido
//! (`is_valid_name`); dos capítulos con el mismo título calificable hacen
//! ambiguo ese calificador. Nunca alcanza una **privada** de ese capítulo
//! (la visibilidad privada no se viola con una referencia, documento
//! maestro §03). Se resuelve siempre de nuevo por calificador+nombre, sin
//! participar todavía de las referencias por id (§2) ni del sombreado por
//! página — eso queda para cuando haya un caso real que lo pida.
//!
//! Fuera de esta porción (documentado como pendiente, ADR-0007): la
//! mutabilidad `constante | variable` (cada nombre tiene una única
//! definición autoritativa, como en una hoja de cálculo — no hay
//! reasignación secuencial en el tiempo).

use crate::expression::{is_reserved, is_valid_name, parse, EvalError, Expr, Lang};
use crate::math_latex::{parse_latex, LatexAst, LatexError};
use crate::units::{is_unit, Quantity};
use std::collections::{HashMap, HashSet, VecDeque};

/// Visibilidad de una definición (documento maestro §03; ver el comentario
/// del módulo). El orden de las variantes es el de sombreado: la primera
/// que define un nombre desde un punto dado gana.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum Visibility {
    Private,
    #[default]
    Public,
    Global,
}

/// Un bloque de cálculo tal como está en el documento.
#[derive(Debug, Clone, PartialEq)]
pub struct SheetBlock {
    pub id: String,
    pub source: String,
    /// Entrada visual LaTeX, activada explícitamente por el usuario.
    pub latex: bool,
    /// Capítulo al que pertenece (índice; 0 si el documento no tiene
    /// capítulos — equivalente a un solo ámbito, el comportamiento de antes).
    pub scope: usize,
    /// Página (dentro de su capítulo) a la que pertenece (índice; 0 si no
    /// hay marca de página antes de él). Solo importa para `Visibility::Private`.
    pub page: usize,
    pub visibility: Visibility,
    /// Título del capítulo al que pertenece (`scope`), si tiene uno. Es el
    /// calificador de una referencia explícita (`capA.V`, ADR-0007 §3) SOLO
    /// cuando es, él solo, un nombre válido (`is_valid_name`) — un título
    /// con espacios u otra puntuación simplemente no se puede calificar
    /// (no se inventa una conversión a partir de él).
    pub chapter_title: Option<String>,
    /// A qué id resolvió este bloque cada nombre que usa, la última vez que
    /// se evaluó (aprendido de `BlockResult::resolved_refs`; vacío si nunca
    /// se evaluó, p. ej. recién abierto el documento). Permite sobrevivir a
    /// un renombrado — ver el comentario del módulo.
    pub refs: HashMap<String, String>,
}

impl SheetBlock {
    pub fn new(id: impl Into<String>, source: impl Into<String>) -> Self {
        Self {
            id: id.into(),
            source: source.into(),
            latex: false,
            scope: 0,
            page: 0,
            visibility: Visibility::Public,
            chapter_title: None,
            refs: HashMap::new(),
        }
    }

    /// Usa el AST de LaTeX sin convertirlo a una expresión de texto.
    pub fn with_latex(mut self, latex: bool) -> Self {
        self.latex = latex;
        self
    }

    /// Pertenece al capítulo `scope` (0 = sin capítulos / el implícito).
    pub fn in_chapter(mut self, scope: usize) -> Self {
        self.scope = scope;
        self
    }

    /// Título del capítulo al que pertenece (ver el campo `chapter_title`).
    pub fn with_chapter_title(mut self, title: impl Into<String>) -> Self {
        self.chapter_title = Some(title.into());
        self
    }

    /// Pertenece a la página `page` de su capítulo (0 = sin marca de página
    /// / la implícita). Solo afecta a una definición `Visibility::Private`.
    pub fn in_page(mut self, page: usize) -> Self {
        self.page = page;
        self
    }

    /// Visible desde cualquier capítulo, no solo el suyo.
    pub fn global(mut self) -> Self {
        self.visibility = Visibility::Global;
        self
    }

    /// Visible solo desde su propia página (o el resto de su capítulo que
    /// tampoco está en ninguna), no desde el resto del capítulo.
    pub fn private(mut self) -> Self {
        self.visibility = Visibility::Private;
        self
    }

    /// Últimas referencias conocidas (nombre usado → id de su definidor).
    pub fn with_refs(mut self, refs: HashMap<String, String>) -> Self {
        self.refs = refs;
        self
    }
}

/// Diagnóstico de un bloque.
#[derive(Debug, Clone, PartialEq)]
pub enum SheetError {
    /// Error de la propia expresión (sintaxis, división por cero…).
    Expr(EvalError),
    /// La notación no pertenece al subconjunto de LaTeX evaluable.
    Latex(LatexError),
    /// Una igualdad activa solo puede definir un nombre simple.
    InvalidLatexDefinition,
    /// Lo que va antes de `:=` no es un nombre.
    InvalidName(String),
    /// Intenta redefinir una constante o función.
    Reserved(String),
    /// El nombre compite con otra definición visible desde el mismo punto
    /// (mismo capítulo, o global de otro capítulo): todas lo indican.
    Duplicate(String),
    /// Usa un nombre que ningún bloque visible define.
    Undefined(String),
    /// La parte de capítulo de una referencia calificada (`capítulo.nombre`)
    /// no corresponde a un único capítulo con ese título (ninguno, o más de
    /// uno repiten el mismo título calificable).
    UnknownChapter(String),
    /// Forma parte de una definición circular: los nombres del ciclo.
    Cycle(Vec<String>),
    /// Usa un nombre cuya definición tiene un error.
    Dependency(String),
}

impl SheetError {
    pub fn message(&self, lang: Lang) -> String {
        match (lang, self) {
            (l, SheetError::Expr(e)) => e.message(l),
            (l, SheetError::Latex(e)) => e.message(l),
            (Lang::Es, SheetError::InvalidLatexDefinition) => {
                "Una igualdad de cálculo vivo necesita un nombre a la izquierda".into()
            }
            (Lang::En, SheetError::InvalidLatexDefinition) => {
                "A live equation needs a name on the left-hand side".into()
            }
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
            (Lang::Es, SheetError::UnknownChapter(q)) => {
                format!("«{q}» no corresponde a un único capítulo")
            }
            (Lang::En, SheetError::UnknownChapter(q)) => {
                format!("'{q}' does not match a single chapter")
            }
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

impl crate::contract::Diagnostic for SheetError {
    // Los métodos inherentes ganan siempre sobre los de un trait con el
    // mismo nombre: esto llama al `message` de arriba, no se recursiona.
    fn message(&self, lang: Lang) -> String {
        self.message(lang)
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
    /// A qué id resolvió cada nombre que usa esta vez (para que el llamador
    /// lo mande de vuelta como `SheetBlock::refs` en la próxima evaluación).
    pub resolved_refs: HashMap<String, String>,
    /// Pares (nombre escrito hoy en el texto → nombre nuevo de su
    /// definidor) cuando una referencia sobrevivió a un renombrado: el
    /// texto de este bloque debería reescribirse para usar el nombre nuevo.
    pub renamed: Vec<(String, String)>,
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

fn parse_latex_block(source: &str) -> Parsed {
    match parse_latex(source) {
        Ok(LatexAst::Expr(expr)) => Parsed {
            defines: None,
            expr: Ok(expr),
        },
        Ok(LatexAst::Equation { lhs, rhs }) => match lhs {
            Expr::Var(name) if is_valid_name(&name) && !is_reserved(&name) => Parsed {
                defines: Some(name),
                expr: Ok(rhs),
            },
            Expr::Var(name) if is_reserved(&name) => Parsed {
                defines: None,
                expr: Err(SheetError::Reserved(name)),
            },
            _ => Parsed {
                defines: None,
                expr: Err(SheetError::InvalidLatexDefinition),
            },
        },
        Err(error) => Parsed {
            defines: None,
            expr: Err(SheetError::Latex(error)),
        },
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
    /// Para cada bloque, el id de definidor que resolvió cada nombre esta
    /// vez (clave = nombre que debería quedar escrito, ver el comentario del
    /// módulo sobre referencias por id).
    resolved_refs: Vec<HashMap<String, String>>,
    /// Para cada bloque, pares (nombre escrito hoy → nombre nuevo) cuando
    /// una referencia sobrevivió a un renombrado.
    renamed: Vec<Vec<(String, String)>>,
}

fn build_graph(blocks: &[SheetBlock]) -> Graph {
    let n = blocks.len();
    let parsed: Vec<Parsed> = blocks
        .iter()
        .map(|b| {
            if b.latex {
                parse_latex_block(&b.source)
            } else {
                parse_block(&b.source)
            }
        })
        .collect();
    let uses: Vec<Vec<String>> = parsed
        .iter()
        .map(|p| p.expr.as_ref().map(Expr::variables).unwrap_or_default())
        .collect();

    // Quién define cada nombre, un mapa por nivel de visibilidad: privada
    // por (capítulo, página, nombre), pública por (capítulo, nombre) y
    // global por nombre solo. Una privada y una pública (o una pública y una
    // global) del mismo nombre NO compiten entre sí — es sombreado, no
    // conflicto — así que viven en mapas separados; solo dos definiciones
    // del MISMO nivel y mismo punto chocan.
    let mut private_definers: HashMap<(usize, usize, &str), Vec<usize>> = HashMap::new();
    let mut public_definers: HashMap<(usize, &str), Vec<usize>> = HashMap::new();
    let mut global_definers: HashMap<&str, Vec<usize>> = HashMap::new();
    for (i, p) in parsed.iter().enumerate() {
        if let Some(name) = &p.defines {
            match blocks[i].visibility {
                Visibility::Private => {
                    private_definers
                        .entry((blocks[i].scope, blocks[i].page, name.as_str()))
                        .or_default()
                        .push(i);
                }
                Visibility::Public => {
                    public_definers
                        .entry((blocks[i].scope, name.as_str()))
                        .or_default()
                        .push(i);
                }
                Visibility::Global => {
                    global_definers.entry(name.as_str()).or_default().push(i);
                }
            }
        }
    }

    // Capítulo al que apunta cada calificador posible (ADR-0007 §3): el
    // título de un capítulo, SOLO si ese título es él solo un nombre válido
    // (nunca una conversión inventada a partir de un título con espacios).
    // Dos capítulos distintos con el mismo título calificable hacen que ese
    // calificador sea ambiguo (más de un capítulo en el conjunto).
    let mut qualifier_to_chapter: HashMap<&str, HashSet<usize>> = HashMap::new();
    for b in blocks {
        if let Some(title) = &b.chapter_title {
            let title = title.trim();
            if is_valid_name(title) {
                qualifier_to_chapter
                    .entry(title)
                    .or_default()
                    .insert(b.scope);
            }
        }
    }

    let mut value: Vec<Option<Result<Quantity, SheetError>>> = vec![None; n];

    // Errores que no dependen de nadie: sintaxis, nombres, duplicados.
    for (i, p) in parsed.iter().enumerate() {
        if let Err(e) = &p.expr {
            value[i] = Some(Err(e.clone()));
        } else if let Some(name) = &p.defines {
            let conflict = match blocks[i].visibility {
                Visibility::Private => {
                    private_definers[&(blocks[i].scope, blocks[i].page, name.as_str())].len() > 1
                }
                Visibility::Public => public_definers[&(blocks[i].scope, name.as_str())].len() > 1,
                Visibility::Global => global_definers[name.as_str()].len() > 1,
            };
            if conflict {
                value[i] = Some(Err(SheetError::Duplicate(name.clone())));
            }
        }
    }

    let id_to_index: HashMap<&str, usize> = blocks
        .iter()
        .enumerate()
        .map(|(i, b)| (b.id.as_str(), i))
        .collect();
    // Visible desde (scope, page): su propia página si es privada, todo su
    // capítulo si es pública, o cualquiera si es global.
    let visible_from = |d: usize, scope: usize, page: usize| match blocks[d].visibility {
        Visibility::Global => true,
        Visibility::Public => blocks[d].scope == scope,
        Visibility::Private => blocks[d].scope == scope && blocks[d].page == page,
    };

    // Grafo: arista definidor → usuario. El propio capítulo gana siempre
    // (sombreado); si no define el nombre, se busca una global única de
    // cualquier capítulo. Ambiguo (local o global) es un diagnóstico
    // inmediato (no hay a quién esperar).
    //
    // Antes de resolver por nombre, si hay una referencia guardada para ese
    // nombre (sobrevive a un renombrado o a un traslado — ver el comentario
    // del módulo) se decide SOLO con ella, sin mirar siquiera si el nombre
    // resolvería por sí solo a otra cosa: si el id sigue siendo un
    // definidor visible, gana ella (aunque el nombre haya cambiado); si ya
    // no existe o ya no es visible, es "no definida" — nunca se cae a lo
    // que el nombre encuentre ahora por su cuenta (eso sería la reasignación
    // silenciosa que esto existe para evitar). Sin referencia guardada para
    // ese nombre, se resuelve por nombre exactamente como antes.
    let mut deps: Vec<Vec<usize>> = vec![Vec::new(); n];
    let mut users: Vec<Vec<usize>> = vec![Vec::new(); n];
    let mut resolved: Vec<HashMap<String, usize>> = vec![HashMap::new(); n];
    let mut resolved_refs: Vec<HashMap<String, String>> = vec![HashMap::new(); n];
    let mut renamed: Vec<Vec<(String, String)>> = vec![Vec::new(); n];
    'blocks: for i in 0..n {
        if value[i].is_some() {
            continue;
        }
        let scope = blocks[i].scope;
        let page = blocks[i].page;
        for u in &uses[i] {
            // Referencia calificada (`capítulo.nombre`, ADR-0007 §3): se
            // resuelve aparte, siempre de nuevo por calificador+nombre —
            // todavía no participa de las referencias por id (§2) ni del
            // sombreado por página/capítulo, que son del ámbito propio.
            // Nunca alcanza una privada de ese capítulo (la visibilidad
            // privada no se puede violar con una referencia, documento
            // maestro §03): solo busca entre sus públicas.
            if let Some((qualifier, name)) = u.split_once('.') {
                let chapters = qualifier_to_chapter.get(qualifier);
                let target = match chapters {
                    Some(s) if s.len() == 1 => *s.iter().next().unwrap(),
                    _ => {
                        value[i] = Some(Err(SheetError::UnknownChapter(qualifier.to_string())));
                        continue 'blocks;
                    }
                };
                match public_definers.get(&(target, name)) {
                    Some(v) if v.len() == 1 => {
                        let d = v[0];
                        // Deliberadamente sin `resolved_refs[i]` aquí: la
                        // referencia calificada no participa todavía de las
                        // referencias por id (§2, ver el comentario de
                        // arriba) — nada la leería de vuelta.
                        resolved[i].insert(u.clone(), d);
                        if !deps[i].contains(&d) {
                            deps[i].push(d);
                            users[d].push(i);
                        }
                    }
                    Some(_) => {
                        value[i] = Some(Err(SheetError::Dependency(u.clone())));
                        continue 'blocks;
                    }
                    None => {
                        value[i] = Some(Err(SheetError::Undefined(u.clone())));
                        continue 'blocks;
                    }
                }
                continue;
            }
            if let Some(stored_id) = blocks[i].refs.get(u) {
                let valid = id_to_index
                    .get(stored_id.as_str())
                    .copied()
                    .filter(|&d| visible_from(d, scope, page))
                    .filter(|&d| parsed[d].defines.is_some());
                match valid {
                    Some(d) => {
                        let new_name = parsed[d].defines.as_deref().unwrap();
                        if new_name != u {
                            renamed[i].push((u.clone(), new_name.to_string()));
                        }
                        resolved_refs[i].insert(new_name.to_string(), blocks[d].id.clone());
                        resolved[i].insert(u.clone(), d);
                        if !deps[i].contains(&d) {
                            deps[i].push(d);
                            users[d].push(i);
                        }
                        continue;
                    }
                    None => {
                        value[i] = Some(Err(SheetError::Undefined(u.clone())));
                        continue 'blocks;
                    }
                }
            }
            // El ámbito más interno gana: privada de la propia página,
            // luego pública del propio capítulo, luego global.
            let definer = match private_definers.get(&(scope, page, u.as_str())) {
                Some(v) if v.len() == 1 => Some(Some(v[0])),
                Some(_) => Some(None), // ambiguo en la propia página
                None => match public_definers.get(&(scope, u.as_str())) {
                    Some(v) if v.len() == 1 => Some(Some(v[0])),
                    Some(_) => Some(None), // ambiguo en el propio capítulo
                    None => match global_definers.get(u.as_str()) {
                        Some(v) if v.len() == 1 => Some(Some(v[0])),
                        Some(_) => Some(None), // ambiguo entre globales
                        None => None,          // nadie lo define por nombre
                    },
                },
            };
            match definer {
                Some(Some(d)) => {
                    let name = parsed[d].defines.clone().unwrap_or_else(|| u.clone());
                    resolved_refs[i].insert(name, blocks[d].id.clone());
                    resolved[i].insert(u.clone(), d);
                    if !deps[i].contains(&d) {
                        deps[i].push(d);
                        users[d].push(i);
                    }
                }
                Some(None) => {
                    value[i] = Some(Err(SheetError::Dependency(u.clone())));
                    continue 'blocks;
                }
                None if is_unit(u) => {} // `s` en `m/s`: la unidad, no una variable
                None => {
                    value[i] = Some(Err(SheetError::Undefined(u.clone())));
                    continue 'blocks;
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
        resolved_refs,
        renamed,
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
        mut resolved_refs,
        mut renamed,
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
            resolved_refs: std::mem::take(&mut resolved_refs[i]),
            renamed: std::mem::take(&mut renamed[i]),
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

/// Resuelve, para una gráfica (M11, segunda porción — ADR-0010), el valor
/// de cada nombre de `names` salvo `sweep_name` (la variable que la gráfica
/// recorre ella misma, nunca una definición del documento) contra los
/// bloques de cálculo del documento, con la MISMA regla de alcance que un
/// bloque de cálculo (privada de su página > pública de su capítulo >
/// global) desde el punto (`scope`, `page`) de la gráfica — así `y = R * x`
/// ve el `R` visible desde donde está la gráfica, exactamente como lo vería
/// un cálculo puesto en su lugar.
///
/// Para una gráfica basta con poder evaluarla o no (no hay "depende de" por
/// bloque, como con un cálculo): el primer nombre que no resuelve detiene
/// la resolución y es el diagnóstico de toda la gráfica — nunca una
/// reasignación ni un valor parcial. Deliberadamente fuera de esta porción
/// (seguirán dando "no definida" aunque existan en el documento, ver el
/// comentario del módulo): la referencia calificada por capítulo
/// (`capítulo.nombre`, §3) y las referencias por id que sobreviven a un
/// renombrado (§2) — ninguna tiene todavía un caso real que la pida desde
/// una gráfica.
pub fn resolve_plot_context(
    blocks: &[SheetBlock],
    scope: usize,
    page: usize,
    sweep_name: &str,
    names: &[String],
) -> Result<HashMap<String, Quantity>, SheetError> {
    let results = evaluate_sheet(blocks);
    let mut private_definers: HashMap<(usize, usize, &str), Vec<usize>> = HashMap::new();
    let mut public_definers: HashMap<(usize, &str), Vec<usize>> = HashMap::new();
    let mut global_definers: HashMap<&str, Vec<usize>> = HashMap::new();
    for (i, r) in results.iter().enumerate() {
        if let Some(name) = &r.defines {
            match blocks[i].visibility {
                Visibility::Private => private_definers
                    .entry((blocks[i].scope, blocks[i].page, name.as_str()))
                    .or_default()
                    .push(i),
                Visibility::Public => public_definers
                    .entry((blocks[i].scope, name.as_str()))
                    .or_default()
                    .push(i),
                Visibility::Global => global_definers.entry(name.as_str()).or_default().push(i),
            }
        }
    }
    let mut out = HashMap::new();
    for name in names {
        if name == sweep_name {
            continue;
        }
        // El ámbito más interno gana, igual que en `build_graph`: privada de
        // la propia página, luego pública del propio capítulo, luego global.
        // Ambiguo en cualquier nivel detiene la cascada (no cae al próximo
        // nivel): es "depende de", igual que un cálculo con esa misma duda.
        let definer = match private_definers.get(&(scope, page, name.as_str())) {
            Some(v) if v.len() == 1 => Some(v[0]),
            Some(_) => return Err(SheetError::Dependency(name.clone())),
            None => match public_definers.get(&(scope, name.as_str())) {
                Some(v) if v.len() == 1 => Some(v[0]),
                Some(_) => return Err(SheetError::Dependency(name.clone())),
                None => match global_definers.get(name.as_str()) {
                    Some(v) if v.len() == 1 => Some(v[0]),
                    Some(_) => return Err(SheetError::Dependency(name.clone())),
                    None => None,
                },
            },
        };
        match definer {
            Some(d) => match &results[d].value {
                Ok(q) => {
                    out.insert(name.clone(), *q);
                }
                Err(_) => return Err(SheetError::Dependency(name.clone())),
            },
            None => return Err(SheetError::Undefined(name.clone())),
        }
    }
    Ok(out)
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

    // ── Visibilidad pública y página (ADR-0007 §3, cuarta porción) ───────

    #[test]
    fn a_public_definition_is_visible_from_any_page_of_its_own_chapter_but_not_other_chapters() {
        let blocks = vec![
            SheetBlock::new("r", "R := 4.7").in_chapter(0).in_page(0),
            SheetBlock::new("use-same-page", "R * 2")
                .in_chapter(0)
                .in_page(0),
            SheetBlock::new("use-other-page", "R * 3")
                .in_chapter(0)
                .in_page(1),
            SheetBlock::new("use-other-chapter", "R * 4")
                .in_chapter(1)
                .in_page(0),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(val(&r[1]), 9.4);
        assert!((val(&r[2]) - 14.1).abs() < 1e-9); // otra página, mismo capítulo: la ve igual
        assert_eq!(r[3].value, Err(SheetError::Undefined("R".into())));
    }

    #[test]
    fn a_private_definition_is_visible_only_from_its_own_page() {
        let blocks = vec![
            SheetBlock::new("r", "R := 4.7")
                .in_chapter(0)
                .in_page(0)
                .private(),
            SheetBlock::new("use-same-page", "R * 2")
                .in_chapter(0)
                .in_page(0),
            SheetBlock::new("use-other-page", "R * 3")
                .in_chapter(0)
                .in_page(1),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(val(&r[1]), 9.4);
        assert_eq!(r[2].value, Err(SheetError::Undefined("R".into())));
    }

    #[test]
    fn a_private_definition_shadows_a_public_one_in_its_own_page_without_conflict() {
        // Ninguna de las dos es Duplicate: no compiten, es sombreado, igual
        // que una pública sombrea a una global sin pedirlo.
        let blocks = vec![
            SheetBlock::new("pub-r", "R := 100")
                .in_chapter(0)
                .in_page(0),
            SheetBlock::new("priv-r", "R := 5")
                .in_chapter(0)
                .in_page(1)
                .private(),
            SheetBlock::new("use-page0", "R * 2")
                .in_chapter(0)
                .in_page(0),
            SheetBlock::new("use-page1", "R * 2")
                .in_chapter(0)
                .in_page(1),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(val(&r[0]), 100.0);
        assert_eq!(val(&r[1]), 5.0);
        assert_eq!(val(&r[2]), 200.0); // ve la pública: no hay privada en su página
        assert_eq!(val(&r[3]), 10.0); // su propia privada, no la pública
    }

    #[test]
    fn two_private_definitions_with_the_same_name_in_different_pages_are_independent() {
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7")
                .in_chapter(0)
                .in_page(0)
                .private(),
            SheetBlock::new("a-v", "R * 2").in_chapter(0).in_page(0),
            SheetBlock::new("b-r", "R := 10")
                .in_chapter(0)
                .in_page(1)
                .private(),
            SheetBlock::new("b-v", "R * 2").in_chapter(0).in_page(1),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(val(&r[1]), 9.4);
        assert_eq!(val(&r[3]), 20.0);
    }

    #[test]
    fn two_private_definitions_with_the_same_name_in_the_same_page_are_an_ambiguous_duplicate() {
        let blocks = vec![
            SheetBlock::new("a", "V := 1")
                .in_chapter(0)
                .in_page(0)
                .private(),
            SheetBlock::new("b", "V := 2")
                .in_chapter(0)
                .in_page(0)
                .private(),
            SheetBlock::new("use", "V * 2").in_chapter(0).in_page(0),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(r[0].value, Err(SheetError::Duplicate("V".into())));
        assert_eq!(r[1].value, Err(SheetError::Duplicate("V".into())));
        assert_eq!(r[2].value, Err(SheetError::Dependency("V".into())));
    }

    #[test]
    fn without_page_marks_private_and_public_behave_the_same() {
        // Sin páginas, todo está en la página 0 (el valor por defecto de
        // `SheetBlock::new`): privada y pública dan el mismo resultado,
        // igual que un documento sin capítulos es un único capítulo.
        let r = sheet(&["R := 4.7", "R * 2"]);
        assert_eq!(val(&r[1]), 9.4);
        let private_blocks = vec![
            SheetBlock::new("r", "R := 4.7").private(),
            SheetBlock::new("v", "R * 2"),
        ];
        let r = sheet_scoped(private_blocks);
        assert_eq!(val(&r[1]), 9.4);
    }

    #[test]
    fn a_stored_ref_to_a_private_definer_no_longer_on_its_page_does_not_silently_reassign() {
        // Misma idea que con capítulos: una referencia guardada a una
        // privada que ya no es visible desde la página actual es "no
        // definida", nunca una reasignación a otra cosa.
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7")
                .in_chapter(0)
                .in_page(0)
                .private(),
            SheetBlock::new("v", "V := R * 2")
                .in_chapter(0)
                .in_page(1)
                .with_refs(HashMap::from([("R".into(), "a-r".into())])),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(out[1].value, Err(SheetError::Undefined("R".into())));
    }

    // ── Referencia calificada (ADR-0007 §3, quinta porción) ──────────────

    #[test]
    fn a_qualified_reference_reaches_a_public_definition_of_another_chapter() {
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7")
                .in_chapter(0)
                .with_chapter_title("EnsayoA"),
            SheetBlock::new("b-r", "R := 10")
                .in_chapter(1)
                .with_chapter_title("EnsayoB"),
            SheetBlock::new("b-use", "ambas := EnsayoA.R + R")
                .in_chapter(1)
                .with_chapter_title("EnsayoB"),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(val(&r[2]), 14.7); // 4.7 (capítulo A, calificada) + 10 (propia)
    }

    #[test]
    fn a_chapter_title_that_is_not_a_single_valid_name_cannot_be_qualified() {
        // "Ensayo A" tiene un espacio: no es, él solo, un nombre válido, así
        // que ese capítulo no se puede calificar (sin inventar una
        // conversión a partir del título).
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7")
                .in_chapter(0)
                .with_chapter_title("Ensayo A"),
            SheetBlock::new("use", "EnsayoA.R * 2").in_chapter(1),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(
            out[1].value,
            Err(SheetError::UnknownChapter("EnsayoA".into()))
        );
    }

    #[test]
    fn an_unknown_qualifier_is_a_diagnostic() {
        let blocks = vec![SheetBlock::new("v", "V := NoExiste.R * 2")];
        let out = evaluate_sheet(&blocks);
        assert_eq!(
            out[0].value,
            Err(SheetError::UnknownChapter("NoExiste".into()))
        );
    }

    #[test]
    fn two_chapters_with_the_same_qualifiable_title_make_it_ambiguous() {
        let blocks = vec![
            SheetBlock::new("a-r", "R := 1")
                .in_chapter(0)
                .with_chapter_title("Cap"),
            SheetBlock::new("b-r", "R := 2")
                .in_chapter(1)
                .with_chapter_title("Cap"),
            SheetBlock::new("use", "Cap.R * 2").in_chapter(2),
        ];
        let r = sheet_scoped(blocks);
        assert_eq!(r[2].value, Err(SheetError::UnknownChapter("Cap".into())));
    }

    #[test]
    fn a_qualified_reference_never_reaches_a_private_definition() {
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7")
                .in_chapter(0)
                .with_chapter_title("Cap")
                .private(),
            SheetBlock::new("use", "Cap.R * 2").in_chapter(1),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(out[1].value, Err(SheetError::Undefined("Cap.R".into())));
    }

    #[test]
    fn a_qualified_reference_to_a_name_the_chapter_does_not_define_is_undefined() {
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7")
                .in_chapter(0)
                .with_chapter_title("Cap"),
            SheetBlock::new("use", "Cap.NoExiste * 2").in_chapter(1),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(
            out[1].value,
            Err(SheetError::Undefined("Cap.NoExiste".into()))
        );
    }

    #[test]
    fn a_global_definition_does_not_need_qualifying_and_is_not_reachable_through_a_chapter_qualifier(
    ) {
        // La calificación es para nombrar una pública ajena, no una global
        // (que ya se ve por su nombre solo desde cualquier capítulo).
        let blocks = vec![
            SheetBlock::new("g", "Vref := 5")
                .in_chapter(0)
                .with_chapter_title("Cap")
                .global(),
            SheetBlock::new("use", "Cap.Vref * 2").in_chapter(1),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(out[1].value, Err(SheetError::Undefined("Cap.Vref".into())));
    }

    // ── Referencias por id (ADR-0007 §2, tercera porción) ────────────────

    #[test]
    fn every_successful_resolution_is_reported_so_the_caller_can_remember_it() {
        // Sin `refs` todavía (documento recién abierto): se resuelve por
        // nombre como siempre, y además se informa a qué id resolvió, listo
        // para que el llamador lo mande de vuelta la próxima vez.
        let blocks = vec![
            SheetBlock::new("r", "R := 4.7"),
            SheetBlock::new("v", "V := R * 2"),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(out[1].resolved_refs.get("R").map(String::as_str), Some("r"));
        assert!(out[1].renamed.is_empty());
    }

    #[test]
    fn a_rename_is_undefined_without_a_stored_ref() {
        // Sin referencia guardada (el caso de antes de esta porción):
        // renombrar el definidor rompe a quien lo usaba, como siempre.
        let blocks = vec![
            SheetBlock::new("r", "Rload := 4.7"),
            SheetBlock::new("v", "V := R * 2"),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(out[1].value, Err(SheetError::Undefined("R".into())));
    }

    #[test]
    fn a_stored_ref_survives_a_rename_of_its_definer() {
        // "v" ya sabía (de una evaluación anterior) que su "R" resolvía al
        // bloque "r". Si "r" ahora define "Rload" en vez de "R", "v" sigue
        // evaluando con su valor (no "no definida") y dice que debería
        // reescribirse para decir "Rload".
        let blocks = vec![
            SheetBlock::new("r", "Rload := 4.7"),
            SheetBlock::new("v", "V := R * 2").with_refs(HashMap::from([("R".into(), "r".into())])),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(val(&out[1]), 9.4);
        assert_eq!(out[1].renamed, vec![("R".to_string(), "Rload".to_string())]);
        assert_eq!(
            out[1].resolved_refs.get("Rload").map(String::as_str),
            Some("r")
        );
    }

    #[test]
    fn a_stored_ref_to_a_deleted_block_is_simply_undefined() {
        // "v" recordaba un id que ya no existe en el documento (se borró el
        // bloque que lo definía): no hay a qué caer, nunca una reasignación
        // muda a otra definición distinta.
        let blocks = vec![SheetBlock::new("v", "V := R * 2")
            .with_refs(HashMap::from([("R".into(), "ya-no-existe".into())]))];
        let out = evaluate_sheet(&blocks);
        assert_eq!(out[0].value, Err(SheetError::Undefined("R".into())));
    }

    #[test]
    fn a_stored_ref_no_longer_visible_from_this_scope_does_not_silently_reassign() {
        // "v" (capítulo 1) recordaba el "R" del capítulo 0 (id "a-r"), de
        // cuando compartían capítulo. Si "v" se traslada al capítulo 1, que
        // tiene su propio "R" privado (id "b-r"), la referencia guardada ya
        // no es visible desde ahí: el resultado es "no definida", NUNCA una
        // reasignación silenciosa al "R" (distinto) del capítulo 1 — eso
        // (sobrevivir a un traslado) sigue fuera de esta porción.
        let blocks = vec![
            SheetBlock::new("a-r", "R := 4.7").in_chapter(0),
            SheetBlock::new("b-r", "R := 10").in_chapter(1),
            SheetBlock::new("v", "V := R * 2")
                .in_chapter(1)
                .with_refs(HashMap::from([("R".into(), "a-r".into())])),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(out[2].value, Err(SheetError::Undefined("R".into())));
    }

    #[test]
    fn a_global_reference_survives_both_a_move_and_a_rename_together() {
        // El definidor es global (visible desde cualquier capítulo) y se
        // traslada de capítulo 0 a capítulo 2 a la vez que se renombra: el
        // id sigue siendo visible (global), así que la referencia sigue
        // funcionando y avisa del nombre nuevo.
        let blocks = vec![
            SheetBlock::new("v", "V := Vref * 2")
                .in_chapter(1)
                .with_refs(HashMap::from([("Vref".into(), "g".into())])),
            SheetBlock::new("g", "VrefNew := 5").in_chapter(2).global(),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(val(&out[0]), 10.0);
        assert_eq!(
            out[0].renamed,
            vec![("Vref".to_string(), "VrefNew".to_string())]
        );
    }

    // ── Contexto para una gráfica (ADR-0010, segunda porción) ────────────

    #[test]
    fn a_plot_sees_a_public_definition_of_its_own_chapter() {
        let blocks = vec![SheetBlock::new("r", "R := 4.7").in_chapter(0)];
        let ctx = resolve_plot_context(&blocks, 0, 0, "x", &["R".into(), "x".into()]).unwrap();
        assert_eq!(ctx.get("R").unwrap().value, 4.7);
        // "x" es la variable que recorre la gráfica: nunca se resuelve aquí.
        assert!(!ctx.contains_key("x"));
    }

    #[test]
    fn a_plot_does_not_see_a_private_definition_of_another_page() {
        let blocks = vec![SheetBlock::new("r", "R := 4.7")
            .in_chapter(0)
            .in_page(0)
            .private()];
        let err = resolve_plot_context(&blocks, 0, 1, "x", &["R".into()]).unwrap_err();
        assert_eq!(err, SheetError::Undefined("R".into()));
    }

    #[test]
    fn a_plot_sees_a_global_definition_from_any_chapter() {
        let blocks = vec![SheetBlock::new("g", "Vref := 5").in_chapter(0).global()];
        let ctx = resolve_plot_context(&blocks, 7, 0, "x", &["Vref".into()]).unwrap();
        assert_eq!(ctx.get("Vref").unwrap().value, 5.0);
    }

    #[test]
    fn a_plot_referencing_an_undefined_name_fails_as_a_whole() {
        let blocks: Vec<SheetBlock> = vec![];
        let err = resolve_plot_context(&blocks, 0, 0, "x", &["R".into()]).unwrap_err();
        assert_eq!(err, SheetError::Undefined("R".into()));
    }

    #[test]
    fn a_plot_referencing_a_block_with_an_error_reports_dependency() {
        let blocks = vec![SheetBlock::new("k", "k := 1 / 0")];
        let err = resolve_plot_context(&blocks, 0, 0, "x", &["k".into()]).unwrap_err();
        assert_eq!(err, SheetError::Dependency("k".into()));
    }

    #[test]
    fn a_plot_referencing_a_duplicate_name_reports_dependency() {
        let blocks = vec![
            SheetBlock::new("a", "V := 1"),
            SheetBlock::new("b", "V := 2"),
        ];
        let err = resolve_plot_context(&blocks, 0, 0, "x", &["V".into()]).unwrap_err();
        assert_eq!(err, SheetError::Dependency("V".into()));
    }

    #[test]
    fn a_plot_with_units_gets_the_quantity_in_si_units_too() {
        use crate::units::unit;
        let blocks = vec![SheetBlock::new("r", "R := 4.7 kΩ")];
        let ctx = resolve_plot_context(&blocks, 0, 0, "x", &["R".into()]).unwrap();
        let r = ctx.get("R").unwrap();
        assert!((r.value - 4700.0).abs() < 1e-9);
        assert_eq!(r.dim, unit("Ω").unwrap().dim);
    }

    #[test]
    fn a_rename_into_a_global_still_requires_visibility() {
        // El id guardado sigue siendo un definidor real, pero ya no es
        // global y el usuario está en otro capítulo: tampoco es visible.
        let blocks = vec![
            SheetBlock::new("g", "Rnew := 4.7").in_chapter(0), // ya no global
            SheetBlock::new("v", "V := R * 2")
                .in_chapter(1)
                .with_refs(HashMap::from([("R".into(), "g".into())])),
        ];
        let out = evaluate_sheet(&blocks);
        assert_eq!(out[1].value, Err(SheetError::Undefined("R".into())));
    }
}

#[cfg(test)]
mod live_latex_tests {
    use super::*;

    fn live(id: &str, source: &str) -> SheetBlock {
        SheetBlock::new(id, source).with_latex(true)
    }

    #[test]
    fn visual_and_text_blocks_share_dependencies_and_units() {
        let mut blocks = vec![
            SheetBlock::new("r", "R := 2 kΩ"),
            live("v", r"V=I\cdot R"),
            SheetBlock::new("i", "I := 3 mA"),
            live("power", r"V\cdot I"),
            SheetBlock::new("out", "V / R"),
        ];
        let first = evaluate_sheet(&blocks);
        let v = first[1].value.as_ref().unwrap();
        assert!((v.value - 6.0).abs() < 1e-10);
        assert!((first[3].value.as_ref().unwrap().value - 0.018).abs() < 1e-10);
        assert!((first[4].value.as_ref().unwrap().value - 0.003).abs() < 1e-10);
        assert_eq!(first[1].defines.as_deref(), Some("V"));
        blocks[2].source = "I := 4 mA".into();
        let next = evaluate_sheet(&blocks);
        assert!((next[1].value.as_ref().unwrap().value - 8.0).abs() < 1e-10);
        assert!((next[3].value.as_ref().unwrap().value - 0.032).abs() < 1e-10);
        assert_eq!(first[0].value, next[0].value);
    }

    #[test]
    fn mixed_cycles_and_invalid_latex_are_diagnostics() {
        let blocks = [
            live("a", "a=b+1"),
            SheetBlock::new("b", "b := a+1"),
            live("invalid", "x+1=2"),
            live("unsupported", r"\pm"),
            live("ok", r"\frac{1}{2}"),
        ];
        let results = evaluate_sheet(&blocks);
        assert!(matches!(&results[0].value, Err(SheetError::Cycle(_))));
        assert!(matches!(&results[1].value, Err(SheetError::Cycle(_))));
        assert_eq!(results[2].value, Err(SheetError::InvalidLatexDefinition));
        assert!(matches!(&results[3].value, Err(SheetError::Latex(_))));
        assert!((results[4].value.as_ref().unwrap().value - 0.5).abs() < 1e-10);
    }

    #[test]
    fn visual_definitions_follow_existing_chapter_scopes() {
        let blocks = [
            live("a", "R=2").in_chapter(1),
            live("b", "R=3").in_chapter(2),
            live("x", "R^2").in_chapter(1),
            SheetBlock::new("y", "R^2").in_chapter(2),
        ];
        let results = evaluate_sheet(&blocks);
        assert!((results[2].value.as_ref().unwrap().value - 4.0).abs() < 1e-10);
        assert!((results[3].value.as_ref().unwrap().value - 9.0).abs() < 1e-10);
    }
}
