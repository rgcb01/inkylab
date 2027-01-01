// Comando real que expone el core de ingeniería (engineering-core) a la UI.
// Demuestra que el frontend consume el core de Rust en vez de duplicar
// lógica — ver docs/ARCHITECTURE.md y ADR-0001.
#[tauri::command]
fn file_schema_version() -> u32 {
    engineering_core::FILE_SCHEMA_VERSION
}

// ADR-0096: fórmulas en tablas (`=SUMA(ARRIBA)`). El frontend manda cada
// tabla como cuadrícula (una celda combinada repite su `key`) y sus
// fórmulas; el core de Rust (`table_formula.rs`) las entiende, las evalúa
// en orden de dependencias y da el valor como se muestra, el diagnóstico
// en el idioma de la interfaz y el código de campo de Word.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct TableCellDto {
    key: u32,
    /// El texto de la celda, si no es una fórmula.
    #[serde(default)]
    text: Option<String>,
    /// Índice de la fórmula de la celda, si lo es.
    #[serde(default)]
    formula: Option<usize>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct TableFormulaDto {
    id: String,
    row: usize,
    col: usize,
    source: String,
    #[serde(default)]
    decimals: Option<u8>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct TableRequestDto {
    cells: Vec<Vec<TableCellDto>>,
    formulas: Vec<TableFormulaDto>,
}

#[derive(serde::Serialize, Debug)]
#[serde(rename_all = "camelCase")]
struct TableFormulaResultDto {
    id: String,
    shown: Option<String>,
    error: Option<String>,
    word_code: Option<String>,
}

#[tauri::command]
fn evaluate_table_formulas(
    tables: Vec<TableRequestDto>,
    locale: Option<String>,
) -> Vec<TableFormulaResultDto> {
    use engineering_core::expression::Lang;
    use engineering_core::table_formula::{CellInput, GridCell, TableFormula, evaluate_table};
    let lang = locale.as_deref().map(Lang::from_tag).unwrap_or_default();
    let mut out = Vec::new();
    for table in tables {
        let count = table.formulas.len();
        let grid: Vec<Vec<GridCell>> = table
            .cells
            .into_iter()
            .map(|row| {
                row.into_iter()
                    .map(|c| GridCell {
                        key: c.key,
                        content: match c.formula {
                            // Un índice que no existe es texto vacío, nunca un pánico.
                            Some(i) if i < count => CellInput::Formula(i),
                            _ => CellInput::Text(c.text.unwrap_or_default()),
                        },
                    })
                    .collect()
            })
            .collect();
        let formulas: Vec<TableFormula> = table
            .formulas
            .iter()
            .map(|f| TableFormula {
                row: f.row,
                col: f.col,
                source: f.source.clone(),
                decimals: f.decimals,
            })
            .collect();
        for (f, r) in table
            .formulas
            .into_iter()
            .zip(evaluate_table(&grid, &formulas))
        {
            out.push(TableFormulaResultDto {
                id: f.id,
                shown: r.shown,
                error: r.value.err().map(|e| e.message(lang)),
                word_code: r.word_code,
            });
        }
    }
    out
}

// M08 + ADR-0007: cálculo vivo del documento. El frontend manda todos los
// bloques de cálculo (id estable y texto) y recibe un resultado por bloque;
// definiciones, dependencias, orden y diagnósticos se resuelven en el core
// de Rust (`crates/engineering-core/src/sheet.rs`), nunca en TypeScript
// (ADR-0001, CLAUDE.md). Mensajes en el idioma de la interfaz (ADR-0009).
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct SheetBlockDto {
    id: String,
    source: String,
    #[serde(default)]
    latex: bool,
    /// Capítulo al que pertenece (ADR-0007/0008); 0 si el documento no
    /// tiene capítulos todavía.
    #[serde(default)]
    scope: usize,
    /// Página (dentro de su capítulo) a la que pertenece; 0 si no hay marca
    /// de página antes de él. Solo importa si `visibility` es "private".
    #[serde(default)]
    page: usize,
    /// "private" | "public" (por defecto) | "global" — ADR-0007 §3.
    #[serde(default = "default_visibility")]
    visibility: String,
    /// Título del capítulo al que pertenece, si tiene uno (ADR-0007 §3,
    /// referencia calificada `capítulo.nombre`).
    #[serde(default)]
    chapter_title: Option<String>,
    /// A qué id resolvió este bloque cada nombre que usa la última vez
    /// (ADR-0007 §2: referencias por id, para sobrevivir a un renombrado o
    /// a un traslado). Solo dura la sesión de edición: el frontend lo
    /// aprende de `resolved_refs` y lo manda de vuelta, nunca se guarda en
    /// el archivo.
    #[serde(default)]
    refs: std::collections::HashMap<String, String>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct BlockResultDto {
    id: String,
    defines: Option<String>,
    uses: Vec<String>,
    /// Valor en SI.
    value: Option<f64>,
    /// Valor en la unidad mostrada y esa unidad (`29.375`, `mW`); la unidad
    /// es "" si no tiene dimensión.
    display_value: Option<f64>,
    unit: String,
    /// Dimensión en unidades base SI (`kg·m²/s³`), para el inspector.
    dimension: String,
    error: Option<String>,
    /// A qué id resolvió cada nombre que usa esta vez (para mandarlo de
    /// vuelta como `refs` en la próxima evaluación).
    resolved_refs: std::collections::HashMap<String, String>,
    /// Pares (nombre escrito hoy → nombre nuevo) cuando una referencia
    /// sobrevivió a un renombrado: el frontend reescribe el texto.
    renamed: Vec<(String, String)>,
}

fn default_visibility() -> String {
    "public".to_string()
}

#[tauri::command]
fn evaluate_sheet(blocks: Vec<SheetBlockDto>, locale: Option<String>) -> Vec<BlockResultDto> {
    use engineering_core::expression::Lang;
    use engineering_core::sheet::{SheetBlock, evaluate_sheet};
    use engineering_core::units::format;
    let lang = locale.as_deref().map(Lang::from_tag).unwrap_or_default();
    let blocks: Vec<SheetBlock> = blocks
        .into_iter()
        .map(|b| {
            let mut block = SheetBlock::new(b.id, b.source)
                .with_latex(b.latex)
                .in_chapter(b.scope)
                .in_page(b.page)
                .with_refs(b.refs);
            if let Some(title) = b.chapter_title {
                block = block.with_chapter_title(title);
            }
            match b.visibility.as_str() {
                "global" => block.global(),
                "private" => block.private(),
                _ => block,
            }
        })
        .collect();
    evaluate_sheet(&blocks)
        .into_iter()
        .map(|r| {
            let (value, display_value, unit, dimension, error) = match r.value {
                Ok(q) => {
                    let (shown, unit) = format(q);
                    (Some(q.value), Some(shown), unit, q.dim.to_string(), None)
                }
                Err(e) => (
                    None,
                    None,
                    String::new(),
                    String::new(),
                    Some(e.message(lang)),
                ),
            };
            BlockResultDto {
                id: r.id,
                defines: r.defines,
                uses: r.uses,
                value,
                display_value,
                unit,
                dimension,
                error,
                resolved_refs: r.resolved_refs,
                renamed: r.renamed,
            }
        })
        .collect()
}

// M11: muestreo de funciones para graficarlas. Mismo evaluador del cálculo
// vivo (`engineering_core::plot`, que reusa `expression.rs`), nunca una
// copia en TypeScript (ADR-0001, CLAUDE.md).
//
// Segunda porción (ADR-0010): una gráfica puede referenciar una variable
// definida en un cálculo del documento (`y = R * x`), con la misma regla de
// alcance que un cálculo — así que, igual que `evaluate_sheet`, el
// frontend manda TODOS los cálculos del documento junto con las gráficas a
// evaluar; se resuelve el documento una sola vez (`evaluate_sheet`) y se
// comparte entre todas las gráficas del lote, no una vez por gráfica.
//
// Tercera porción (ADR-0010): `kind == "dataset"` grafica puntos propios
// (`points`, parseados por `engineering_core::plot::parse_points`) en vez de
// muestrear una función — nunca pasa por `sheet.rs` ni por `expression.rs`,
// porque no hay álgebra que resolver, solo números literales.
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct PlotSampleDto {
    x: f64,
    y: Option<f64>,
    error: Option<String>,
    /// Etiqueta de una barra (quinta porción, `kind == "bars"`) — `None`
    /// para una función o un dataset. Sin un `BarResultDto` paralelo: es
    /// la única diferencia real con los otros dos modos.
    label: Option<String>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct PlotRequestDto {
    id: String,
    /// "function" (por defecto) o "dataset" (tercera porción, ADR-0010):
    /// decide si se usa `expression`/`variable`/`from`/`to` o `points`.
    #[serde(default = "default_plot_kind")]
    kind: String,
    expression: String,
    variable: String,
    from: f64,
    to: f64,
    /// Puntos propios de un dataset (`kind == "dataset"`): una línea por
    /// punto, "x, y". Ignorado para una función.
    #[serde(default)]
    points: String,
    /// Punto (capítulo, página) de la gráfica en el documento — de dónde
    /// parte la resolución de alcance de las variables que referencia.
    #[serde(default)]
    scope: usize,
    #[serde(default)]
    page: usize,
}

fn default_plot_kind() -> String {
    "function".into()
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct PlotResultDto {
    id: String,
    samples: Vec<PlotSampleDto>,
    /// Diagnóstico de toda la gráfica (no parsea, o una referencia que no
    /// resuelve): a diferencia de un error de dominio en un punto (que va
    /// en su `Sample`), detiene el muestreo entero — `samples` queda vacío.
    error: Option<String>,
}

#[tauri::command]
fn evaluate_plots(
    blocks: Vec<SheetBlockDto>,
    plots: Vec<PlotRequestDto>,
    steps: usize,
    locale: Option<String>,
) -> Vec<PlotResultDto> {
    use engineering_core::expression::Lang;
    use engineering_core::plot::{parse_bars, parse_points, sample_function, variables_of};
    use engineering_core::sheet::{SheetBlock, resolve_plot_context};
    let lang = locale.as_deref().map(Lang::from_tag).unwrap_or_default();
    let sheet_blocks: Vec<SheetBlock> = blocks
        .into_iter()
        .map(|b| {
            let mut block = SheetBlock::new(b.id, b.source)
                .with_latex(b.latex)
                .in_chapter(b.scope)
                .in_page(b.page)
                .with_refs(b.refs);
            if let Some(title) = b.chapter_title {
                block = block.with_chapter_title(title);
            }
            match b.visibility.as_str() {
                "global" => block.global(),
                "private" => block.private(),
                _ => block,
            }
        })
        .collect();
    plots
        .into_iter()
        .map(|p| {
            if p.kind == "bars" {
                return match parse_bars(&p.points) {
                    Ok(bars) => PlotResultDto {
                        id: p.id,
                        samples: bars
                            .into_iter()
                            .enumerate()
                            .map(|(i, b)| PlotSampleDto {
                                x: i as f64,
                                y: Some(b.value),
                                error: None,
                                label: Some(b.label),
                            })
                            .collect(),
                        error: None,
                    },
                    Err(e) => PlotResultDto {
                        id: p.id,
                        samples: Vec::new(),
                        error: Some(e.message(lang)),
                    },
                };
            }
            if p.kind == "dataset" {
                return match parse_points(&p.points) {
                    Ok(points) => PlotResultDto {
                        id: p.id,
                        samples: points
                            .into_iter()
                            .map(|pt| PlotSampleDto {
                                x: pt.x,
                                y: Some(pt.y),
                                error: None,
                                label: None,
                            })
                            .collect(),
                        error: None,
                    },
                    Err(e) => PlotResultDto {
                        id: p.id,
                        samples: Vec::new(),
                        error: Some(e.message(lang)),
                    },
                };
            }
            let names = match variables_of(&p.expression) {
                Ok(n) => n,
                Err(e) => {
                    return PlotResultDto {
                        id: p.id,
                        samples: Vec::new(),
                        error: Some(e.message(lang)),
                    };
                }
            };
            let context =
                match resolve_plot_context(&sheet_blocks, p.scope, p.page, &p.variable, &names) {
                    Ok(c) => c,
                    Err(e) => {
                        return PlotResultDto {
                            id: p.id,
                            samples: Vec::new(),
                            error: Some(e.message(lang)),
                        };
                    }
                };
            match sample_function(&p.expression, &p.variable, p.from, p.to, steps, &|name| {
                context.get(name).copied()
            }) {
                Ok(samples) => PlotResultDto {
                    id: p.id,
                    samples: samples
                        .into_iter()
                        .map(|s| match s.y {
                            Ok(y) => PlotSampleDto {
                                x: s.x,
                                y: Some(y),
                                error: None,
                                label: None,
                            },
                            Err(e) => PlotSampleDto {
                                x: s.x,
                                y: None,
                                error: Some(e.message(lang)),
                                label: None,
                            },
                        })
                        .collect(),
                    error: None,
                },
                Err(e) => PlotResultDto {
                    id: p.id,
                    samples: Vec::new(),
                    error: Some(e.message(lang)),
                },
            }
        })
        .collect()
}

// M13, segunda porción (ADR-0014 §Pendiente): resolución de circuito serie
// (ley de Ohm). Mismo patrón que evaluate_plots: re-evalúa evaluate_sheet
// una vez y lo comparte entre todos los circuitos del lote — la topología
// (componentes/cables) es propia de cada circuito, pero el valor de cada
// componente ya es una definición más del documento (porción anterior,
// documentSheet.ts). Toda el álgebra (Ohm, topología serie/paralela) vive
// en engineering_core::circuit, nunca aquí ni en TypeScript (ADR-0001).
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct CircuitComponentDto {
    id: String,
    /// "resistor" | "source" | "capacitor" | "inductor" | "acSource".
    kind: String,
    /// Id calificado del valor ya evaluado (`circuit:<circuitId>:<componentId>`,
    /// documentSheet.ts::circuitComponentId) — una sola fuente de verdad
    /// para ese formato, del lado que ya lo calculaba en la porción
    /// anterior; este comando solo busca por esa cadena, nunca la rearma.
    value_id: String,
    /// Nombre del componente (`R1`, `V1`...), tal cual lo ve el usuario —
    /// para los diagnósticos de `circuit::solve_series`, que nunca deben
    /// mostrar `id` (un UUID sin significado para quien lee el mensaje;
    /// hallazgo real de la revisión final de esta porción). Puede venir
    /// vacío (un componente recién agregado, todavía sin nombrar).
    #[serde(default)]
    name: String,
    /// Id calificado de la frecuencia de la fuente AC
    /// (`documentSheet.ts::circuitFrequencyId`) — `None` para cualquier
    /// otro `kind`, incluida la fuente DC (décima-segunda porción,
    /// ADR-0014 §Pendiente). Nunca inferido del `value_id`: es un valor
    /// propio, con su propia unidad (Hz), no una convención posicional.
    #[serde(default)]
    freq_value_id: Option<String>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct TerminalRefDto {
    component_id: String,
    /// "a" | "b"; cualquier otro valor se trata como "a" (el cliente nunca
    /// manda otra cosa).
    terminal: String,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct CircuitWireDto {
    from: TerminalRefDto,
    to: TerminalRefDto,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct CircuitRequestDto {
    id: String,
    components: Vec<CircuitComponentDto>,
    wires: Vec<CircuitWireDto>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct ComponentSolutionDto {
    id: String,
    current: f64,
    current_display: f64,
    current_unit: String,
    /// Fase de la corriente en grados — `None` para un lazo DC
    /// (`solve_series`), `Some` para un lazo con fuente AC
    /// (`solve_series_ac`, décima-segunda porción). La fuente AC es la
    /// referencia (0°); todo lo demás se muestra relativo a ella.
    current_phase_deg: Option<f64>,
    voltage_drop: Option<f64>,
    voltage_drop_display: Option<f64>,
    voltage_drop_unit: Option<String>,
    voltage_drop_phase_deg: Option<f64>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct CircuitResultDto {
    id: String,
    current: Option<f64>,
    current_display: Option<f64>,
    current_unit: Option<String>,
    current_phase_deg: Option<f64>,
    components: Vec<ComponentSolutionDto>,
    error: Option<String>,
}

fn terminal_side(raw: &str) -> engineering_core::circuit::TerminalSide {
    use engineering_core::circuit::TerminalSide;
    match raw {
        "b" => TerminalSide::B,
        _ => TerminalSide::A,
    }
}

#[tauri::command]
fn solve_circuits(
    blocks: Vec<SheetBlockDto>,
    circuits: Vec<CircuitRequestDto>,
    locale: Option<String>,
) -> Vec<CircuitResultDto> {
    use engineering_core::circuit::{
        CircuitError, CircuitSolution, ComponentKind, NodalSolution, PhasorQuantity,
        SeriesComponent, SeriesWire, Terminal2, solve_nodal, solve_series, solve_series_ac,
        solve_series_dc_steady_state,
    };
    use engineering_core::expression::Lang;
    use engineering_core::sheet::{SheetBlock, evaluate_sheet};
    use engineering_core::units::format;
    use std::collections::HashMap;

    let lang = locale.as_deref().map(Lang::from_tag).unwrap_or_default();
    let sheet_blocks: Vec<SheetBlock> = blocks
        .into_iter()
        .map(|b| {
            let mut block = SheetBlock::new(b.id, b.source)
                .with_latex(b.latex)
                .in_chapter(b.scope)
                .in_page(b.page)
                .with_refs(b.refs);
            if let Some(title) = b.chapter_title {
                block = block.with_chapter_title(title);
            }
            match b.visibility.as_str() {
                "global" => block.global(),
                "private" => block.private(),
                _ => block,
            }
        })
        .collect();
    let results = evaluate_sheet(&sheet_blocks);
    let by_id: HashMap<&str, &engineering_core::sheet::BlockResult> =
        results.iter().map(|r| (r.id.as_str(), r)).collect();

    circuits
        .into_iter()
        .map(|req| {
            let components: Vec<SeriesComponent> = req
                .components
                .iter()
                .map(|c| {
                    // Nunca un default silencioso (revisión de la sexta
                    // porción: un "capacitor" sin mapear caía antes en
                    // `Resistor` sin ningún aviso — exactamente el tipo de
                    // resultado "silenciosamente incorrecto" que
                    // scientific-computing prohíbe). Cualquier cadena que
                    // no sea una de las tres conocidas es un error interno
                    // del propio cliente (TypeScript nunca manda otra
                    // cosa), no una entrada de usuario — mapear a
                    // `Resistor` como última opción documentada sigue
                    // siendo mejor que un panic por un valor que no debería
                    // llegar nunca, pero ya no es el camino para
                    // "capacitor".
                    let kind = match c.kind.as_str() {
                        "source" => ComponentKind::Source,
                        "capacitor" => ComponentKind::Capacitor,
                        "inductor" => ComponentKind::Inductor,
                        "acSource" => ComponentKind::AcSource,
                        _ => ComponentKind::Resistor,
                    };
                    let value = match by_id.get(c.value_id.as_str()) {
                        Some(r) => r.value.clone().map_err(|e| e.message(lang)),
                        None => Err(CircuitError::UndefinedComponent.message(lang)),
                    };
                    let label = if c.name.trim().is_empty() {
                        match kind {
                            ComponentKind::Resistor => match lang {
                                Lang::Es => "resistencia".to_string(),
                                Lang::En => "resistor".to_string(),
                            },
                            ComponentKind::Source => match lang {
                                Lang::Es => "fuente".to_string(),
                                Lang::En => "source".to_string(),
                            },
                            ComponentKind::Capacitor => match lang {
                                Lang::Es => "capacitor".to_string(),
                                Lang::En => "capacitor".to_string(),
                            },
                            ComponentKind::Inductor => match lang {
                                Lang::Es => "inductor".to_string(),
                                Lang::En => "inductor".to_string(),
                            },
                            ComponentKind::AcSource => match lang {
                                Lang::Es => "fuente AC".to_string(),
                                Lang::En => "AC source".to_string(),
                            },
                        }
                    } else {
                        c.name.clone()
                    };
                    // Solo la fuente AC lleva frecuencia propia
                    // (décima-segunda porción) — `None` para cualquier
                    // otro `kind`, nunca un valor inferido.
                    let frequency = match (kind, &c.freq_value_id) {
                        (ComponentKind::AcSource, Some(freq_id)) => {
                            Some(match by_id.get(freq_id.as_str()) {
                                Some(r) => r.value.clone().map_err(|e| e.message(lang)),
                                None => Err(CircuitError::UndefinedComponent.message(lang)),
                            })
                        }
                        (ComponentKind::AcSource, None) => {
                            Some(Err(CircuitError::UndefinedComponent.message(lang)))
                        }
                        _ => None,
                    };
                    SeriesComponent {
                        id: c.id.clone(),
                        kind,
                        value,
                        label,
                        frequency,
                    }
                })
                .collect();
            let wires: Vec<SeriesWire> = req
                .wires
                .iter()
                .map(|w| SeriesWire {
                    from: Terminal2 {
                        component_id: w.from.component_id.clone(),
                        terminal: terminal_side(&w.from.terminal),
                    },
                    to: Terminal2 {
                        component_id: w.to.component_id.clone(),
                        terminal: terminal_side(&w.to.terminal),
                    },
                })
                .collect();
            // Décima-segunda porción: cualquier fuente AC en el lazo manda
            // al solver fasorial (`solve_series_ac`), nunca al DC —
            // `solve_series` queda intacto para el resto, incluido el
            // diagnóstico "no soportado" cuando hay capacitor/inductor
            // pero NINGUNA fuente AC (ver doc de `solve_series_ac`).
            let is_ac = components.iter().any(|c| c.kind == ComponentKind::AcSource);
            // Décima-tercera porción: sin fuente AC, pero CON capacitor o
            // inductor, manda al solver de estado estable
            // (`solve_series_dc_steady_state`) en vez de a `solve_series`
            // — que queda intacto para el caso puramente resistivo
            // (`solve_series` y `solve_series_dc_steady_state` comparten
            // tipo de retorno, así que el resto de este `match` se reusa
            // sin cambios para los dos).
            let is_reactive_dc = !is_ac
                && components
                    .iter()
                    .any(|c| matches!(c.kind, ComponentKind::Capacitor | ComponentKind::Inductor));
            // `phasor` convierte una `PhasorQuantity` a la misma terna
            // (valor SI, valor mostrado, unidad) que ya usaba `Quantity`
            // vía `format()` — reutilizado sin cambios: `format()` solo
            // mira la magnitud para elegir una unidad legible, nunca la
            // fase (ADR-0014 §Pendiente).
            let phasor = |p: PhasorQuantity| {
                let (shown, unit) = format(engineering_core::units::Quantity {
                    value: p.magnitude,
                    dim: p.dim,
                });
                (p.magnitude, shown, unit, p.phase_deg)
            };
            let series: Result<CircuitResultDto, CircuitError> = if is_ac {
                match solve_series_ac(&components, &wires) {
                    Ok(sol) => {
                        let (current, current_display, current_unit, current_phase_deg) =
                            phasor(sol.current);
                        let components = sol
                            .components
                            .into_iter()
                            .map(|(id, c)| {
                                let (c_val, c_disp, c_unit, c_phase) = phasor(c.current);
                                let (
                                    voltage_drop,
                                    voltage_drop_display,
                                    voltage_drop_unit,
                                    voltage_drop_phase_deg,
                                ) = match c.voltage_drop {
                                    Some(v) => {
                                        let (val, disp, unit, phase) = phasor(v);
                                        (Some(val), Some(disp), Some(unit), Some(phase))
                                    }
                                    None => (None, None, None, None),
                                };
                                ComponentSolutionDto {
                                    id,
                                    current: c_val,
                                    current_display: c_disp,
                                    current_unit: c_unit,
                                    current_phase_deg: Some(c_phase),
                                    voltage_drop,
                                    voltage_drop_display,
                                    voltage_drop_unit,
                                    voltage_drop_phase_deg,
                                }
                            })
                            .collect();
                        Ok(CircuitResultDto {
                            id: req.id.clone(),
                            current: Some(current),
                            current_display: Some(current_display),
                            current_unit: Some(current_unit),
                            current_phase_deg: Some(current_phase_deg),
                            components,
                            error: None,
                        })
                    }
                    Err(e) => Err(e),
                }
            } else {
                let solve: fn(
                    &[SeriesComponent],
                    &[SeriesWire],
                ) -> Result<CircuitSolution, CircuitError> = if is_reactive_dc {
                    solve_series_dc_steady_state
                } else {
                    solve_series
                };
                match solve(&components, &wires) {
                    Ok(sol) => {
                        let (current_display, current_unit) = format(sol.current);
                        let components = sol
                            .components
                            .into_iter()
                            .map(|(id, c)| {
                                let (voltage_drop, voltage_drop_display, voltage_drop_unit) =
                                    match c.voltage_drop {
                                        Some(v) => {
                                            let (shown, unit) = format(v);
                                            (Some(v.value), Some(shown), Some(unit))
                                        }
                                        None => (None, None, None),
                                    };
                                ComponentSolutionDto {
                                    id,
                                    current: c.current.value,
                                    current_display: {
                                        let (shown, _) = format(c.current);
                                        shown
                                    },
                                    current_unit: {
                                        let (_, unit) = format(c.current);
                                        unit
                                    },
                                    current_phase_deg: None,
                                    voltage_drop,
                                    voltage_drop_display,
                                    voltage_drop_unit,
                                    voltage_drop_phase_deg: None,
                                }
                            })
                            .collect();
                        Ok(CircuitResultDto {
                            id: req.id.clone(),
                            current: Some(sol.current.value),
                            current_display: Some(current_display),
                            current_unit: Some(current_unit),
                            current_phase_deg: None,
                            components,
                            error: None,
                        })
                    }
                    Err(e) => Err(e),
                }
            };
            // Décima-quinta porción (ADR-0014): lo que los solvers serie
            // declaran fuera de su alcance por TOPOLOGÍA (rama paralela,
            // varias fuentes, varios capacitores — que en un circuito con
            // ramas pueden estar en ramas distintas) se reintenta con el
            // análisis nodal general. Cualquier otro diagnóstico (abierto,
            // corto, unidad, signo) queda tal cual: el nodal lo daría
            // igual. Con dos capacitores en el MISMO lazo DC el nodal da
            // `Indeterminate` (el nodo entre ellos flota); ahí se conserva
            // el diagnóstico original, más específico.
            let result = match series {
                Err(
                    original @ (CircuitError::Parallel
                    | CircuitError::MultipleSources
                    | CircuitError::MultipleCapacitors),
                ) => match solve_nodal(&components, &wires) {
                    Ok(NodalSolution::Dc(sol)) => Ok(CircuitResultDto {
                        id: req.id.clone(),
                        // Sin "corriente del lazo": con ramas, cada
                        // componente tiene la suya.
                        current: None,
                        current_display: None,
                        current_unit: None,
                        current_phase_deg: None,
                        components: sol
                            .components
                            .into_iter()
                            .map(|(id, c)| {
                                let (current_display, current_unit) = format(c.current);
                                let (voltage_drop, voltage_drop_display, voltage_drop_unit) =
                                    match c.voltage_drop {
                                        Some(v) => {
                                            let (shown, unit) = format(v);
                                            (Some(v.value), Some(shown), Some(unit))
                                        }
                                        None => (None, None, None),
                                    };
                                ComponentSolutionDto {
                                    id,
                                    current: c.current.value,
                                    current_display,
                                    current_unit,
                                    current_phase_deg: None,
                                    voltage_drop,
                                    voltage_drop_display,
                                    voltage_drop_unit,
                                    voltage_drop_phase_deg: None,
                                }
                            })
                            .collect(),
                        error: None,
                    }),
                    Ok(NodalSolution::Ac(sol)) => Ok(CircuitResultDto {
                        id: req.id.clone(),
                        current: None,
                        current_display: None,
                        current_unit: None,
                        current_phase_deg: None,
                        components: sol
                            .components
                            .into_iter()
                            .map(|(id, c)| {
                                let (c_val, c_disp, c_unit, c_phase) = phasor(c.current);
                                let (
                                    voltage_drop,
                                    voltage_drop_display,
                                    voltage_drop_unit,
                                    voltage_drop_phase_deg,
                                ) = match c.voltage_drop {
                                    Some(v) => {
                                        let (val, disp, unit, phase) = phasor(v);
                                        (Some(val), Some(disp), Some(unit), Some(phase))
                                    }
                                    None => (None, None, None, None),
                                };
                                ComponentSolutionDto {
                                    id,
                                    current: c_val,
                                    current_display: c_disp,
                                    current_unit: c_unit,
                                    current_phase_deg: Some(c_phase),
                                    voltage_drop,
                                    voltage_drop_display,
                                    voltage_drop_unit,
                                    voltage_drop_phase_deg,
                                }
                            })
                            .collect(),
                        error: None,
                    }),
                    Err(CircuitError::Indeterminate)
                        if original == CircuitError::MultipleCapacitors =>
                    {
                        Err(original)
                    }
                    Err(e) => Err(e),
                },
                other => other,
            };
            match result {
                Ok(dto) => dto,
                Err(e) => CircuitResultDto {
                    id: req.id,
                    current: None,
                    current_display: None,
                    current_unit: None,
                    current_phase_deg: None,
                    components: Vec::new(),
                    error: Some(e.message(lang)),
                },
            }
        })
        .collect()
}

// M14, primera porción (ADR-0015): estática de un cuerpo libre (barra
// rígida con fuerzas, pares y apoyos). Mismo patrón que `solve_circuits`:
// los valores (magnitudes, posiciones, largo) son bloques de la hoja del
// documento, evaluados una sola vez por lote; la topología (qué carga y qué
// apoyo hay, y su ángulo) viaja aparte. Toda la estática vive en
// `engineering_core::statics`, nunca aquí ni en TypeScript (ADR-0001).
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct FreeBodyLoadDto {
    id: String,
    /// "force" | "couple" | "distributed".
    kind: String,
    #[serde(default)]
    name: String,
    /// Magnitud (fuerza), momento (par) o intensidad inicial (distribuida).
    value_id: String,
    /// Punto de aplicación, o inicio del tramo de una distribuida.
    position_id: String,
    /// Grados desde +x, antihorario (fuerzas y distribuidas).
    #[serde(default)]
    angle: f64,
    /// Solo distribuida: intensidad final (sin ella, uniforme).
    #[serde(default)]
    end_value_id: Option<String>,
    /// Solo distribuida: fin del tramo.
    #[serde(default)]
    end_position_id: Option<String>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct FreeBodySupportDto {
    id: String,
    /// "pin" | "roller" | "fixed".
    kind: String,
    #[serde(default)]
    name: String,
    position_id: String,
    /// Dirección de la reacción de un rodillo (grados).
    #[serde(default)]
    angle: f64,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct FreeBodyRequestDto {
    id: String,
    length_id: String,
    loads: Vec<FreeBodyLoadDto>,
    supports: Vec<FreeBodySupportDto>,
}

/// Magnitud ya presentada: valor SI, valor mostrado y unidad mostrada.
#[derive(serde::Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
struct ShownQuantityDto {
    value: f64,
    display_value: f64,
    unit: String,
}

#[derive(serde::Serialize, Debug)]
#[serde(rename_all = "camelCase")]
struct FreeBodyReactionDto {
    id: String,
    fx: ShownQuantityDto,
    fy: ShownQuantityDto,
    moment: Option<ShownQuantityDto>,
    normal: Option<ShownQuantityDto>,
}

/// Valor ya presentado de una carga, para su rótulo en el dibujo — un par
/// en N·m (`format_moment`), nunca en J como lo mostraría la hoja. `None`
/// si su definición falló o tiene otra dimensión (el diagnóstico de la
/// estática lo explica). Se devuelve aunque la estática falle.
#[derive(serde::Serialize, Debug)]
#[serde(rename_all = "camelCase")]
struct FreeBodyLoadValueDto {
    id: String,
    value: Option<ShownQuantityDto>,
    /// Solo distribuida: intensidad final ya presentada.
    end_value: Option<ShownQuantityDto>,
}

/// Punto de los diagramas de cortante y momento, en SI (m, N, N·m). Solo
/// para dibujar la forma; los valores que se leen como texto son los
/// extremos, ya presentados por el núcleo.
#[derive(serde::Serialize, Debug)]
#[serde(rename_all = "camelCase")]
struct DiagramPointDto {
    x: f64,
    shear: f64,
    moment: f64,
}

#[derive(serde::Serialize, Debug)]
#[serde(rename_all = "camelCase")]
struct DiagramExtremeDto {
    x: ShownQuantityDto,
    value: ShownQuantityDto,
}

#[derive(serde::Serialize, Debug)]
#[serde(rename_all = "camelCase")]
struct BeamDiagramDto {
    points: Vec<DiagramPointDto>,
    max_shear: DiagramExtremeDto,
    max_moment: DiagramExtremeDto,
    min_moment: DiagramExtremeDto,
}

#[derive(serde::Serialize, Debug)]
#[serde(rename_all = "camelCase")]
struct FreeBodyResultDto {
    id: String,
    loads: Vec<FreeBodyLoadValueDto>,
    reactions: Vec<FreeBodyReactionDto>,
    /// Desequilibrio final (reporte de confiabilidad, SCIENTIFIC_VALIDATION.md).
    residual_force: Option<ShownQuantityDto>,
    residual_moment: Option<ShownQuantityDto>,
    /// Diagramas de cortante y momento (solo con solución).
    diagram: Option<BeamDiagramDto>,
    error: Option<String>,
}

fn to_sheet_blocks(blocks: Vec<SheetBlockDto>) -> Vec<engineering_core::sheet::SheetBlock> {
    use engineering_core::sheet::SheetBlock;
    blocks
        .into_iter()
        .map(|b| {
            let mut block = SheetBlock::new(b.id, b.source)
                .with_latex(b.latex)
                .in_chapter(b.scope)
                .in_page(b.page)
                .with_refs(b.refs);
            if let Some(title) = b.chapter_title {
                block = block.with_chapter_title(title);
            }
            match b.visibility.as_str() {
                "global" => block.global(),
                "private" => block.private(),
                _ => block,
            }
        })
        .collect()
}

#[tauri::command]
fn solve_free_bodies(
    blocks: Vec<SheetBlockDto>,
    bodies: Vec<FreeBodyRequestDto>,
    locale: Option<String>,
) -> Vec<FreeBodyResultDto> {
    use engineering_core::expression::Lang;
    use engineering_core::sheet::evaluate_sheet;
    use engineering_core::statics::{
        Evaluated, Load, LoadKind, RigidBar, Support, SupportKind, solve_rigid_bar,
    };
    use engineering_core::units::{Quantity, format, format_line_load, format_moment};
    use std::collections::HashMap;

    let lang = locale.as_deref().map(Lang::from_tag).unwrap_or_default();
    let results = evaluate_sheet(&to_sheet_blocks(blocks));
    let by_id: HashMap<&str, &engineering_core::sheet::BlockResult> =
        results.iter().map(|r| (r.id.as_str(), r)).collect();
    let undefined = match lang {
        Lang::Es => "no definido",
        Lang::En => "not defined",
    };
    let value_of = |id: &str| -> Evaluated {
        match by_id.get(id) {
            Some(r) => r.value.clone().map_err(|e| e.message(lang)),
            None => Err(undefined.to_string()),
        }
    };
    let shown = |q: Quantity| {
        let (display_value, unit) = format_moment(q).unwrap_or_else(|| format(q));
        ShownQuantityDto {
            value: q.value,
            display_value,
            unit,
        }
    };
    let shown_force = |q: Quantity| {
        let (display_value, unit) = format(q);
        ShownQuantityDto {
            value: q.value,
            display_value,
            unit,
        }
    };

    bodies
        .into_iter()
        .map(|req| {
            let fallback_label = |name: &str, es: &str, en: &str| {
                if name.trim().is_empty() {
                    match lang {
                        Lang::Es => es.to_string(),
                        Lang::En => en.to_string(),
                    }
                } else {
                    name.to_string()
                }
            };
            let loads = req
                .loads
                .iter()
                .map(|l| {
                    let kind = match l.kind.as_str() {
                        "couple" => LoadKind::Couple {
                            moment: value_of(&l.value_id),
                        },
                        "distributed" => LoadKind::Distributed {
                            start_intensity: value_of(&l.value_id),
                            // Sin intensidad final: uniforme.
                            end_intensity: value_of(
                                l.end_value_id.as_deref().unwrap_or(&l.value_id),
                            ),
                            end_position: l
                                .end_position_id
                                .as_deref()
                                .map(&value_of)
                                .unwrap_or_else(|| Err(undefined.to_string())),
                            angle_deg: l.angle,
                        },
                        _ => LoadKind::Force {
                            magnitude: value_of(&l.value_id),
                            angle_deg: l.angle,
                        },
                    };
                    let label = match l.kind.as_str() {
                        "couple" => fallback_label(&l.name, "par", "couple"),
                        "distributed" => {
                            fallback_label(&l.name, "carga distribuida", "distributed load")
                        }
                        _ => fallback_label(&l.name, "fuerza", "force"),
                    };
                    Load {
                        id: l.id.clone(),
                        label,
                        position: value_of(&l.position_id),
                        kind,
                    }
                })
                .collect();
            let supports = req
                .supports
                .iter()
                .map(|s| {
                    // Un tipo desconocido es un error del propio cliente; se
                    // trata como articulación (la vinculación más común),
                    // nunca se descarta en silencio.
                    let kind = match s.kind.as_str() {
                        "roller" => SupportKind::Roller { angle_deg: s.angle },
                        "fixed" => SupportKind::Fixed,
                        _ => SupportKind::Pin,
                    };
                    Support {
                        id: s.id.clone(),
                        label: fallback_label(&s.name, "apoyo", "support"),
                        position: value_of(&s.position_id),
                        kind,
                    }
                })
                .collect();
            let load_values: Vec<FreeBodyLoadValueDto> = req
                .loads
                .iter()
                .map(|l| {
                    let present = |id: &str| {
                        value_of(id).ok().and_then(|q| {
                            let pair = match l.kind.as_str() {
                                "couple" => format_moment(q),
                                "distributed" => format_line_load(q),
                                _ if q.dim
                                    == engineering_core::units::unit("N")
                                        .expect("N registrada")
                                        .dim =>
                                {
                                    Some(format(q))
                                }
                                _ => None,
                            };
                            pair.map(|(display_value, unit)| ShownQuantityDto {
                                value: q.value,
                                display_value,
                                unit,
                            })
                        })
                    };
                    let end_value = if l.kind == "distributed" {
                        present(l.end_value_id.as_deref().unwrap_or(&l.value_id))
                    } else {
                        None
                    };
                    FreeBodyLoadValueDto {
                        id: l.id.clone(),
                        value: present(&l.value_id),
                        end_value,
                    }
                })
                .collect();
            let bar = RigidBar {
                length: value_of(&req.length_id),
                loads,
                supports,
            };
            match solve_rigid_bar(&bar) {
                Ok(sol) => FreeBodyResultDto {
                    id: req.id,
                    loads: load_values,
                    reactions: sol
                        .reactions
                        .into_iter()
                        .map(|(id, r)| FreeBodyReactionDto {
                            id,
                            fx: shown_force(r.fx),
                            fy: shown_force(r.fy),
                            moment: r.moment.map(shown),
                            normal: r.normal.map(shown_force),
                        })
                        .collect(),
                    residual_force: Some(shown_force(sol.residual_force)),
                    residual_moment: Some(shown(sol.residual_moment)),
                    diagram: Some({
                        // La posición en m, sin prefijo: la misma unidad en que
                        // se escriben las posiciones ("0.5 m", no "500 mm").
                        let extreme = |e: engineering_core::statics::Extreme| DiagramExtremeDto {
                            x: ShownQuantityDto {
                                value: e.x,
                                display_value: e.x,
                                unit: "m".into(),
                            },
                            value: shown(e.value),
                        };
                        let d = sol.diagram;
                        BeamDiagramDto {
                            points: d
                                .points
                                .iter()
                                .map(|p| DiagramPointDto {
                                    x: p.x,
                                    shear: p.shear,
                                    moment: p.moment,
                                })
                                .collect(),
                            max_shear: extreme(d.max_shear),
                            max_moment: extreme(d.max_moment),
                            min_moment: extreme(d.min_moment),
                        }
                    }),
                    error: None,
                },
                Err(e) => FreeBodyResultDto {
                    id: req.id,
                    loads: load_values,
                    reactions: Vec::new(),
                    residual_force: None,
                    residual_moment: None,
                    diagram: None,
                    error: Some(e.message(lang)),
                },
            }
        })
        .collect()
}

#[cfg(test)]
mod solve_free_bodies_tests {
    use super::*;

    fn block(id: &str, source: &str) -> SheetBlockDto {
        SheetBlockDto {
            id: id.into(),
            source: source.into(),
            latex: false,
            scope: 0,
            page: 0,
            visibility: "public".into(),
            chapter_title: None,
            refs: Default::default(),
        }
    }
    fn simply_supported() -> (Vec<SheetBlockDto>, FreeBodyRequestDto) {
        let blocks = vec![
            block("len", "4 m"),
            block("pa", "0 m"),
            block("pb", "4 m"),
            block("pf", "1 m"),
            block("vf", "F1 := 10 kN"),
        ];
        let body = FreeBodyRequestDto {
            id: "b1".into(),
            length_id: "len".into(),
            loads: vec![FreeBodyLoadDto {
                id: "f1".into(),
                kind: "force".into(),
                name: "F1".into(),
                value_id: "vf".into(),
                position_id: "pf".into(),
                angle: 270.0,
                end_value_id: None,
                end_position_id: None,
            }],
            supports: vec![
                FreeBodySupportDto {
                    id: "a".into(),
                    kind: "pin".into(),
                    name: "A".into(),
                    position_id: "pa".into(),
                    angle: 0.0,
                },
                FreeBodySupportDto {
                    id: "b".into(),
                    kind: "roller".into(),
                    name: "B".into(),
                    position_id: "pb".into(),
                    angle: 90.0,
                },
            ],
        };
        (blocks, body)
    }

    #[test]
    fn reactions_of_a_simply_supported_bar_come_back_formatted() {
        let (blocks, body) = simply_supported();
        let got = solve_free_bodies(blocks, vec![body], None);
        assert_eq!(got[0].error, None);
        let a = got[0].reactions.iter().find(|r| r.id == "a").unwrap();
        let b = got[0].reactions.iter().find(|r| r.id == "b").unwrap();
        assert!((a.fy.value - 7500.0).abs() < 1e-9);
        assert_eq!(a.fy.unit, "kN");
        assert!((a.fy.display_value - 7.5).abs() < 1e-12);
        assert!((b.normal.as_ref().unwrap().value - 2500.0).abs() < 1e-9);
        assert!(a.moment.is_none());
        assert!(got[0].residual_force.as_ref().unwrap().value < 1e-9);
    }

    #[test]
    fn a_fixed_support_reports_its_moment_in_newton_metres_not_joules() {
        let blocks = vec![
            block("len", "3 m"),
            block("pa", "0 m"),
            block("pf", "3 m"),
            block("vf", "P := 5 kN"),
        ];
        let body = FreeBodyRequestDto {
            id: "b1".into(),
            length_id: "len".into(),
            loads: vec![FreeBodyLoadDto {
                id: "p".into(),
                kind: "force".into(),
                name: "P".into(),
                value_id: "vf".into(),
                position_id: "pf".into(),
                angle: 270.0,
                end_value_id: None,
                end_position_id: None,
            }],
            supports: vec![FreeBodySupportDto {
                id: "a".into(),
                kind: "fixed".into(),
                name: "A".into(),
                position_id: "pa".into(),
                angle: 0.0,
            }],
        };
        let got = solve_free_bodies(blocks, vec![body], None);
        let a = &got[0].reactions[0];
        let m = a.moment.as_ref().unwrap();
        assert_eq!(m.unit, "kN·m");
        assert!((m.display_value - 15.0).abs() < 1e-12);
    }

    #[test]
    fn a_couple_written_with_a_middle_dot_is_accepted() {
        let (mut blocks, mut body) = simply_supported();
        blocks.push(block("vc", "C1 := 12 kN·m"));
        blocks.push(block("pc", "2 m"));
        body.loads = vec![FreeBodyLoadDto {
            id: "c1".into(),
            kind: "couple".into(),
            name: "C1".into(),
            value_id: "vc".into(),
            position_id: "pc".into(),
            angle: 0.0,
            end_value_id: None,
            end_position_id: None,
        }];
        let got = solve_free_bodies(blocks, vec![body], None);
        assert_eq!(got[0].error, None);
        let b = got[0].reactions.iter().find(|r| r.id == "b").unwrap();
        assert!((b.fy.value + 3000.0).abs() < 1e-9);
        // El rótulo del par: N·m, nunca J.
        let c1 = got[0].loads[0].value.as_ref().unwrap();
        assert_eq!((c1.display_value, c1.unit.as_str()), (12.0, "kN·m"));
    }

    #[test]
    fn a_diagnostic_is_localized_and_carries_no_numbers() {
        let (blocks, mut body) = simply_supported();
        body.supports[1].kind = "pin".into();
        let got = solve_free_bodies(blocks, vec![body], Some("en".into()));
        assert!(got[0].reactions.is_empty());
        assert!(got[0].residual_force.is_none());
        // Los rótulos de las cargas siguen llegando aunque la estática falle.
        assert_eq!(got[0].loads[0].value.as_ref().unwrap().unit, "kN");
        assert_eq!(
            got[0].error.as_deref(),
            Some("Statically indeterminate: 4 unknown reactions for 3 equilibrium equations")
        );
    }

    #[test]
    fn a_missing_value_is_undefined_not_zero() {
        let (mut blocks, body) = simply_supported();
        blocks.retain(|b| b.id != "vf");
        let got = solve_free_bodies(blocks, vec![body], None);
        assert_eq!(got[0].error.as_deref(), Some("«F1»: no definido"));
    }

    fn uniform_load_body() -> (Vec<SheetBlockDto>, FreeBodyRequestDto) {
        let (mut blocks, mut body) = simply_supported();
        blocks.push(block("vq", "q1 := 2 kN/m"));
        blocks.push(block("qa", "0 m"));
        blocks.push(block("qb", "4 m"));
        body.loads = vec![FreeBodyLoadDto {
            id: "q1".into(),
            kind: "distributed".into(),
            name: "q1".into(),
            value_id: "vq".into(),
            position_id: "qa".into(),
            angle: 270.0,
            end_value_id: None,
            end_position_id: Some("qb".into()),
        }];
        (blocks, body)
    }

    #[test]
    fn a_uniform_distributed_load_comes_back_with_its_diagrams() {
        let (blocks, body) = uniform_load_body();
        let got = solve_free_bodies(blocks, vec![body], None);
        assert_eq!(got[0].error, None);
        let a = got[0].reactions.iter().find(|r| r.id == "a").unwrap();
        assert!((a.fy.value - 4000.0).abs() < 1e-9);
        let load = &got[0].loads[0];
        let shown = load.value.as_ref().unwrap();
        assert_eq!((shown.display_value, shown.unit.as_str()), (2.0, "kN/m"));
        assert_eq!(load.end_value.as_ref().unwrap().unit, "kN/m");
        let d = got[0].diagram.as_ref().unwrap();
        assert_eq!(d.max_moment.value.unit, "kN·m");
        assert!((d.max_moment.value.display_value - 4.0).abs() < 1e-9);
        assert_eq!(d.max_moment.x.unit, "m");
        assert!((d.max_moment.x.display_value - 2.0).abs() < 1e-9);
        assert_eq!(d.max_shear.value.unit, "kN");
        assert!(d.points.len() > 4);
    }

    #[test]
    fn a_distributed_load_without_an_end_is_diagnosed() {
        let (blocks, mut body) = uniform_load_body();
        body.loads[0].end_position_id = None;
        let got = solve_free_bodies(blocks, vec![body], Some("es".into()));
        assert_eq!(got[0].error.as_deref(), Some("«q1»: no definido"));
        assert!(got[0].diagram.is_none());
        // El rótulo de la carga llega igual.
        assert_eq!(got[0].loads[0].value.as_ref().unwrap().unit, "kN/m");
    }
}

#[cfg(test)]
mod solve_circuits_tests {
    use super::*;

    fn block(id: &str, source: &str) -> SheetBlockDto {
        SheetBlockDto {
            id: id.into(),
            source: source.into(),
            latex: false,
            scope: 0,
            page: 0,
            visibility: "public".into(),
            chapter_title: None,
            refs: Default::default(),
        }
    }
    fn term(component_id: &str, terminal: &str) -> TerminalRefDto {
        TerminalRefDto {
            component_id: component_id.into(),
            terminal: terminal.into(),
        }
    }
    fn component(id: &str, kind: &str, value_id: &str, name: &str) -> CircuitComponentDto {
        CircuitComponentDto {
            id: id.into(),
            kind: kind.into(),
            value_id: value_id.into(),
            name: name.into(),
            freq_value_id: None,
        }
    }
    fn ac_component(
        id: &str,
        value_id: &str,
        freq_value_id: &str,
        name: &str,
    ) -> CircuitComponentDto {
        CircuitComponentDto {
            id: id.into(),
            kind: "acSource".into(),
            value_id: value_id.into(),
            name: name.into(),
            freq_value_id: Some(freq_value_id.into()),
        }
    }
    /// Lazo serie R1(1kΩ)+V1(5V) cerrado con dos cables, para un circuito
    /// con el id dado — mismo circuito en cada lote, bajo un id distinto.
    fn closed_loop_request(circuit_id: &str) -> (Vec<SheetBlockDto>, CircuitRequestDto) {
        let r = format!("circuit:{circuit_id}:r1");
        let v = format!("circuit:{circuit_id}:v1");
        (
            vec![block(&r, "R1 := 1 kΩ"), block(&v, "V1 := 5 V")],
            CircuitRequestDto {
                id: circuit_id.into(),
                components: vec![
                    component("r1", "resistor", &r, "R1"),
                    component("v1", "source", &v, "V1"),
                ],
                wires: vec![
                    CircuitWireDto {
                        from: term("r1", "b"),
                        to: term("v1", "a"),
                    },
                    CircuitWireDto {
                        from: term("v1", "b"),
                        to: term("r1", "a"),
                    },
                ],
            },
        )
    }

    #[test]
    fn a_closed_series_loop_reports_current_and_drop() {
        let (blocks, circuit) = closed_loop_request("c1");
        let got = solve_circuits(blocks, vec![circuit], None);
        assert_eq!(got.len(), 1);
        assert_eq!(got[0].error, None);
        assert!((got[0].current.unwrap() - 0.005).abs() < 1e-9);
        let r1 = got[0].components.iter().find(|c| c.id == "r1").unwrap();
        assert!((r1.voltage_drop.unwrap() - 5.0).abs() < 1e-9);
    }

    #[test]
    fn an_open_loop_reports_a_localized_diagnostic_not_a_number() {
        let blocks = vec![
            block("circuit:c1:r1", "R1 := 1 kΩ"),
            block("circuit:c1:v1", "V1 := 5 V"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("r1", "resistor", "circuit:c1:r1", "R1"),
                component("v1", "source", "circuit:c1:v1", "V1"),
            ],
            wires: vec![CircuitWireDto {
                from: term("r1", "b"),
                to: term("v1", "a"),
            }],
        }];
        let got = solve_circuits(blocks, circuits, None);
        assert_eq!(got[0].current, None);
        assert!(got[0].components.is_empty());
        assert!(got[0].error.is_some());
    }

    #[test]
    fn two_independent_circuits_in_one_batch_do_not_mix_values() {
        // Revisión final (Review Focus del plan, punto 2): un lote con DOS
        // circuitos, cada uno con sus propios bloques de valor — ninguno
        // debe filtrarse al resultado del otro.
        // Nombres DISTINTOS a los del circuito "a" (R2/V2, no R1/V1): dos
        // definiciones públicas con el mismo nombre en el mismo alcance
        // son "nombre duplicado" para `evaluate_sheet` (ADR-0007 §3, ya
        // probado aparte en circuit.spec.ts) — un confundido real que no
        // tiene nada que ver con lo que esta prueba quiere confirmar.
        let (blocks_a, circuit_a) = closed_loop_request("a");
        let blocks_b = vec![
            block("circuit:b:r1", "R2 := 2 kΩ"),
            block("circuit:b:v1", "V2 := 8 V"),
        ];
        let circuit_b = CircuitRequestDto {
            id: "b".into(),
            components: vec![
                component("r1", "resistor", "circuit:b:r1", "R2"),
                component("v1", "source", "circuit:b:v1", "V2"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("r1", "b"),
                    to: term("v1", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("r1", "a"),
                },
            ],
        };
        let mut blocks = blocks_a;
        blocks.extend(blocks_b);
        let got = solve_circuits(blocks, vec![circuit_a, circuit_b], None);
        assert_eq!(got.len(), 2);
        let a = got.iter().find(|r| r.id == "a").unwrap();
        let b = got.iter().find(|r| r.id == "b").unwrap();
        assert!((a.current.unwrap() - 0.005).abs() < 1e-9); // 5V / 1kΩ
        assert!((b.current.unwrap() - 0.004).abs() < 1e-9); // 8V / 2kΩ
    }

    #[test]
    fn a_missing_value_id_is_reported_as_undefined_not_a_silent_zero() {
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("r1", "resistor", "circuit:c1:r1-que-no-existe", "R1"),
                component("v1", "source", "circuit:c1:v1", "V1"),
            ],
            wires: vec![CircuitWireDto {
                from: term("r1", "b"),
                to: term("v1", "a"),
            }],
        }];
        // Sin bloques: ningún `value_id` resuelve — el circuito ya está
        // abierto (un solo cable), así que esto además confirma que un
        // componente sin valor nunca hace `panic!` al construir la
        // topología.
        let got = solve_circuits(vec![], circuits, None);
        assert!(got[0].error.is_some());
    }

    #[test]
    fn locale_en_localizes_the_diagnostic() {
        let blocks = vec![
            block("circuit:c1:r1", "R1 := 1 kΩ"),
            block("circuit:c1:v1", "V1 := 5 V"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("r1", "resistor", "circuit:c1:r1", "R1"),
                component("v1", "source", "circuit:c1:v1", "V1"),
            ],
            wires: vec![CircuitWireDto {
                from: term("r1", "b"),
                to: term("v1", "a"),
            }],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(
            got[0].error.as_deref(),
            Some("Open circuit: some terminal is not connected")
        );
    }

    #[test]
    fn a_capacitor_component_kind_maps_through_and_is_diagnosed_not_defaulted_to_resistor() {
        // Revisión de la sexta porción: antes de este cambio, un `kind`
        // distinto de "source" caía SIEMPRE en `ComponentKind::Resistor`
        // — un capacitor (valor en faradios) se habría tratado como una
        // resistencia del mismo valor numérico, un resultado
        // silenciosamente incorrecto. Décima-tercera porción: un
        // capacitor sin fuente AC ya NO es "no soportado" — se resuelve
        // de verdad (`solve_series_dc_steady_state`, estado estable):
        // bloquea DC por completo, corriente 0 exacto. Si `kind` se
        // hubiera quedado mal mapeado a `Resistor`, la dimensión en
        // faradios habría dado `IncompatibleUnit`, no esta corriente
        // nula — sigue confirmando que llega como capacitor de verdad.
        let blocks = vec![
            block("circuit:c1:c1", "C1 := 10 µF"),
            block("circuit:c1:v1", "V1 := 5 V"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("c1", "capacitor", "circuit:c1:c1", "C1"),
                component("v1", "source", "circuit:c1:v1", "V1"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("c1", "b"),
                    to: term("v1", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("c1", "a"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(got[0].current, Some(0.0));
        assert_eq!(got[0].error, None);
    }

    #[test]
    fn an_inductor_component_kind_maps_through_and_is_diagnosed_not_defaulted_to_resistor() {
        // Décima-tercera porción: un inductor sin fuente AC tampoco es
        // "no soportado" — en estado estable es un cable ideal (0 Ω). Sin
        // ningún resistor en este lazo, la resistencia total es nula:
        // cortocircuito, NUNCA `IncompatibleUnit` (que es lo que daría si
        // `kind` se hubiera quedado mal mapeado a `Resistor`, al no ser
        // su valor en henrios compatible con Ω) — sigue confirmando que
        // llega como inductor de verdad.
        let blocks = vec![
            block("circuit:c1:l1", "L1 := 10 mH"),
            block("circuit:c1:v1", "V1 := 5 V"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("l1", "inductor", "circuit:c1:l1", "L1"),
                component("v1", "source", "circuit:c1:v1", "V1"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("l1", "b"),
                    to: term("v1", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("l1", "a"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(got[0].current, None);
        assert_eq!(got[0].error.as_deref(), Some("Short circuit"));
    }

    /// Décima-tercera porción, ADR-0014 §Pendiente: con un resistor en el
    /// lazo, un inductor sin fuente AC SÍ resuelve una corriente real
    /// (ley de Ohm, el inductor aporta 0 Ω — cable ideal en estado
    /// estable) y su propia caída es 0 V exacto, nunca `None`.
    #[test]
    fn an_inductor_with_a_resistor_resolves_as_an_ideal_wire_in_steady_state() {
        let blocks = vec![
            block("circuit:c1:r1", "R1 := 1 kΩ"),
            block("circuit:c1:l1", "L1 := 10 mH"),
            block("circuit:c1:v1", "V1 := 5 V"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("r1", "resistor", "circuit:c1:r1", "R1"),
                component("l1", "inductor", "circuit:c1:l1", "L1"),
                component("v1", "source", "circuit:c1:v1", "V1"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("r1", "b"),
                    to: term("l1", "a"),
                },
                CircuitWireDto {
                    from: term("l1", "b"),
                    to: term("v1", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("r1", "a"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(got[0].current, Some(0.005));
        assert_eq!(got[0].error, None);
        let l1 = got[0].components.iter().find(|c| c.id == "l1").unwrap();
        assert_eq!(l1.voltage_drop, Some(0.0));
    }

    /// Décima-tercera porción: con un resistor en el lazo, un capacitor
    /// sin fuente AC bloquea DC por completo en estado estable — corriente
    /// 0 exacto en TODO el lazo, y toda la tensión de la fuente cae en el
    /// capacitor (KVL con corriente nula), sin que su capacitancia entre
    /// en la cuenta.
    #[test]
    fn a_capacitor_with_a_resistor_blocks_current_in_steady_state() {
        let blocks = vec![
            block("circuit:c1:r1", "R1 := 1 kΩ"),
            block("circuit:c1:c1", "C1 := 10 µF"),
            block("circuit:c1:v1", "V1 := 5 V"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("r1", "resistor", "circuit:c1:r1", "R1"),
                component("c1", "capacitor", "circuit:c1:c1", "C1"),
                component("v1", "source", "circuit:c1:v1", "V1"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("r1", "b"),
                    to: term("c1", "a"),
                },
                CircuitWireDto {
                    from: term("c1", "b"),
                    to: term("v1", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("r1", "a"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(got[0].current, Some(0.0));
        assert_eq!(got[0].error, None);
        let r1 = got[0].components.iter().find(|c| c.id == "r1").unwrap();
        assert_eq!(r1.voltage_drop, Some(0.0));
        let c1 = got[0].components.iter().find(|c| c.id == "c1").unwrap();
        assert_eq!(c1.voltage_drop, Some(5.0));
    }

    /// Décima-segunda porción, ADR-0014 §Pendiente: a diferencia de
    /// capacitor/inductor (que siguen "no soportado" porque nunca hay una
    /// fuente AC junto a ellos en esos dos tests), una fuente AC real —
    /// con su frecuencia resuelta — SÍ se resuelve, vía `solve_series_ac`
    /// (`is_ac` detecta el `kind` y despacha), con fase 0° (es la
    /// referencia) para una carga puramente resistiva.
    #[test]
    fn an_ac_source_with_resistor_resolves_through_the_phasor_solver() {
        let blocks = vec![
            block("circuit:c1:r1", "R1 := 1 kΩ"),
            block("circuit:c1:v1", "V1 := 5 V"),
            block("circuit:c1:v1-freq", "V1_f := 60 Hz"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("r1", "resistor", "circuit:c1:r1", "R1"),
                ac_component("v1", "circuit:c1:v1", "circuit:c1:v1-freq", "V1"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("r1", "b"),
                    to: term("v1", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("r1", "a"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(got[0].error, None);
        assert!((got[0].current.unwrap() - 0.005).abs() < 1e-9);
        assert!(got[0].current_phase_deg.unwrap().abs() < 1e-9);
        let r1 = got[0].components.iter().find(|c| c.id == "r1").unwrap();
        assert!((r1.voltage_drop.unwrap() - 5.0).abs() < 1e-9);
        assert!(r1.voltage_drop_phase_deg.unwrap().abs() < 1e-9);
    }

    /// Sin `freqValueId` (un cliente que todavía no manda la frecuencia,
    /// o la manda a un id que no resuelve) — nunca se trata como DC, se
    /// diagnostica igual que cualquier otro valor no definido.
    #[test]
    fn an_ac_source_without_its_frequency_value_is_diagnosed_not_treated_as_dc() {
        let blocks = vec![
            block("circuit:c1:r1", "R1 := 1 kΩ"),
            block("circuit:c1:v1", "V1 := 5 V"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("r1", "resistor", "circuit:c1:r1", "R1"),
                component("v1", "acSource", "circuit:c1:v1", "V1"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("r1", "b"),
                    to: term("v1", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("r1", "a"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(got[0].current, None);
        assert!(got[0].error.is_some());
    }

    /// Décima-quinta porción: una rama en paralelo ya no es "no
    /// soportado" — el despachador reintenta con `solve_nodal`. Sin
    /// corriente de lazo (cada componente lleva la suya).
    #[test]
    fn a_parallel_branch_falls_back_to_nodal_analysis() {
        let blocks = vec![
            block("circuit:c1:v1", "V1 := 10 V"),
            block("circuit:c1:r1", "R1 := 1 kΩ"),
            block("circuit:c1:r2", "R2 := 2 kΩ"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("v1", "source", "circuit:c1:v1", "V1"),
                component("r1", "resistor", "circuit:c1:r1", "R1"),
                component("r2", "resistor", "circuit:c1:r2", "R2"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("v1", "a"),
                    to: term("r1", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "a"),
                    to: term("r2", "a"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("r1", "b"),
                },
                CircuitWireDto {
                    from: term("v1", "b"),
                    to: term("r2", "b"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, None);
        assert_eq!(got[0].error, None);
        assert_eq!(got[0].current, None);
        let find = |id: &str| got[0].components.iter().find(|c| c.id == id).unwrap();
        assert!((find("r1").current - 0.010).abs() < 1e-12);
        assert!((find("r2").current - 0.005).abs() < 1e-12);
        assert!((find("v1").current - 0.015).abs() < 1e-12);
        assert_eq!(find("r1").current_unit, "mA");
        assert!((find("r2").voltage_drop.unwrap() - 10.0).abs() < 1e-9);
        assert_eq!(find("v1").voltage_drop, None);
        assert_eq!(find("r1").current_phase_deg, None);
    }

    #[test]
    fn two_sources_in_one_loop_fall_back_to_nodal_analysis() {
        let blocks = vec![
            block("circuit:c1:v1", "V1 := 5 V"),
            block("circuit:c1:v2", "V2 := 3 V"),
            block("circuit:c1:r1", "R1 := 1 kΩ"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("v1", "source", "circuit:c1:v1", "V1"),
                component("v2", "source", "circuit:c1:v2", "V2"),
                component("r1", "resistor", "circuit:c1:r1", "R1"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("v1", "a"),
                    to: term("v2", "b"),
                },
                CircuitWireDto {
                    from: term("v2", "a"),
                    to: term("r1", "a"),
                },
                CircuitWireDto {
                    from: term("r1", "b"),
                    to: term("v1", "b"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, None);
        assert_eq!(got[0].error, None);
        let r1 = got[0].components.iter().find(|c| c.id == "r1").unwrap();
        assert!((r1.current - 0.008).abs() < 1e-12);
    }

    #[test]
    fn two_capacitors_in_the_same_dc_loop_keep_their_specific_diagnostic() {
        // El nodal da `Indeterminate` (nodo flotante entre capacitores);
        // el despachador conserva el diagnóstico original, más claro.
        let blocks = vec![
            block("circuit:c1:v1", "V1 := 5 V"),
            block("circuit:c1:c1", "C1 := 1 µF"),
            block("circuit:c1:c2", "C2 := 2 µF"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("v1", "source", "circuit:c1:v1", "V1"),
                component("c1", "capacitor", "circuit:c1:c1", "C1"),
                component("c2", "capacitor", "circuit:c1:c2", "C2"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("v1", "a"),
                    to: term("c1", "a"),
                },
                CircuitWireDto {
                    from: term("c1", "b"),
                    to: term("c2", "a"),
                },
                CircuitWireDto {
                    from: term("c2", "b"),
                    to: term("v1", "b"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(
            got[0].error.as_deref(),
            Some("Not supported yet: more than one capacitor in the same loop")
        );
    }

    #[test]
    fn a_dc_and_an_ac_source_together_is_a_specific_diagnostic() {
        let blocks = vec![
            block("circuit:c1:v1", "V1 := 5 V"),
            block("circuit:c1:v2", "V2 := 5 V"),
            block("circuit:c1:v2:freq", "50 Hz"),
            block("circuit:c1:r1", "R1 := 1 kΩ"),
        ];
        let circuits = vec![CircuitRequestDto {
            id: "c1".into(),
            components: vec![
                component("v1", "source", "circuit:c1:v1", "V1"),
                ac_component("v2", "circuit:c1:v2", "circuit:c1:v2:freq", "V2"),
                component("r1", "resistor", "circuit:c1:r1", "R1"),
            ],
            wires: vec![
                CircuitWireDto {
                    from: term("v1", "a"),
                    to: term("v2", "b"),
                },
                CircuitWireDto {
                    from: term("v2", "a"),
                    to: term("r1", "a"),
                },
                CircuitWireDto {
                    from: term("r1", "b"),
                    to: term("v1", "b"),
                },
            ],
        }];
        let got = solve_circuits(blocks, circuits, Some("en".into()));
        assert_eq!(
            got[0].error.as_deref(),
            Some("Not supported yet: DC and AC sources in the same circuit")
        );
    }
}

// M10.3b.1 — puente IPC del inspector de datasets. La interpretación
// científica vive exclusivamente en engineering-core::dataset.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct DatasetColumnDto {
    id: String,
    label: String,
    kind: DatasetColumnKindDto,
}

#[derive(serde::Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum DatasetColumnKindDto {
    Text,
    Number {
        unit: String,
        decimal: DatasetDecimalDto,
    },
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
enum DatasetDecimalDto {
    Dot,
    Comma,
}

#[derive(serde::Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum DatasetCellDto {
    Missing,
    Text {
        text: String,
    },
    Number {
        #[serde(rename = "valueSi")]
        value_si: f64,
        dimension: String,
    },
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct DatasetDiagnosticDto {
    code: &'static str,
    row: Option<usize>,
    column: Option<usize>,
}

#[derive(serde::Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
enum DatasetValidationDto {
    Valid { cells: Vec<Vec<DatasetCellDto>> },
    Invalid { error: DatasetDiagnosticDto },
}

#[tauri::command]
fn validate_dataset(
    columns: Vec<DatasetColumnDto>,
    rows: Vec<Vec<String>>,
) -> DatasetValidationDto {
    use engineering_core::dataset::{
        Cell, Column, ColumnKind, DatasetError, DecimalSeparator, validate,
    };

    let columns: Vec<Column> = columns
        .into_iter()
        .map(|column| Column {
            id: column.id,
            label: column.label,
            kind: match column.kind {
                DatasetColumnKindDto::Text => ColumnKind::Text,
                DatasetColumnKindDto::Number { unit, decimal } => ColumnKind::Number {
                    unit,
                    decimal: match decimal {
                        DatasetDecimalDto::Dot => DecimalSeparator::Dot,
                        DatasetDecimalDto::Comma => DecimalSeparator::Comma,
                    },
                },
            },
        })
        .collect();

    match validate(&columns, &rows) {
        Ok(cells) => DatasetValidationDto::Valid {
            cells: cells
                .into_iter()
                .map(|row| {
                    row.into_iter()
                        .map(|cell| match cell {
                            Cell::Missing => DatasetCellDto::Missing,
                            Cell::Text(text) => DatasetCellDto::Text { text },
                            Cell::Number(quantity) => DatasetCellDto::Number {
                                value_si: quantity.value,
                                dimension: quantity.dim.to_string(),
                            },
                        })
                        .collect()
                })
                .collect(),
        },
        Err(error) => {
            let (code, row, column) = match error {
                DatasetError::EmptyColumns => ("emptyColumns", None, None),
                DatasetError::InvalidColumnId(column) => ("invalidColumnId", None, Some(column)),
                DatasetError::DuplicateColumnId(column) => {
                    ("duplicateColumnId", None, Some(column))
                }
                DatasetError::UnknownUnit(column) => ("unknownUnit", None, Some(column)),
                DatasetError::WrongWidth(row) => ("wrongWidth", Some(row), None),
                DatasetError::InvalidNumber { row, column } => {
                    ("invalidNumber", Some(row), Some(column))
                }
                DatasetError::OutOfRange { row, column } => ("outOfRange", Some(row), Some(column)),
            };
            DatasetValidationDto::Invalid {
                error: DatasetDiagnosticDto { code, row, column },
            }
        }
    }
}

#[cfg(test)]
mod dataset_ipc_tests {
    use super::{DatasetColumnDto, validate_dataset};
    use serde_json::{Value, json};

    fn columns() -> Vec<DatasetColumnDto> {
        serde_json::from_value(json!([
            {"id": "sample", "label": "Sample", "kind": {"type": "text"}},
            {"id": "current", "label": "Current", "kind": {
                "type": "number", "unit": "mA", "decimal": "comma"
            }}
        ]))
        .unwrap()
    }

    #[test]
    fn serializes_si_values_and_missing_cells_separately() {
        let result = validate_dataset(
            columns(),
            vec![
                vec![" A ".into(), "2,5".into()],
                vec!["B".into(), "".into()],
            ],
        );
        let value = serde_json::to_value(result).unwrap();
        assert_eq!(value["status"], "valid");
        assert_eq!(value["cells"][0][0], json!({"kind": "text", "text": " A "}));
        assert_eq!(value["cells"][0][1]["kind"], "number");
        assert_eq!(value["cells"][0][1]["valueSi"].as_f64(), Some(0.0025));
        assert!(value["cells"][0][1]["dimension"].is_string());
        assert_eq!(value["cells"][1][1], json!({"kind": "missing"}));
    }

    #[test]
    fn diagnostic_keeps_one_based_coordinates_and_no_partial_data() {
        let result = validate_dataset(
            columns(),
            vec![
                vec!["A".into(), "1".into()],
                vec!["B".into(), "=2+2".into()],
            ],
        );
        let value = serde_json::to_value(result).unwrap();
        assert_eq!(
            value,
            json!({
                "status": "invalid",
                "error": {"code": "invalidNumber", "row": 2, "column": 2}
            })
        );
    }

    #[test]
    fn rejects_unknown_decimal_policy_at_the_boundary() {
        let value: Value = json!({
            "id": "x", "label": "X",
            "kind": {"type": "number", "unit": "V", "decimal": "auto"}
        });
        assert!(serde_json::from_value::<DatasetColumnDto>(value).is_err());
    }
}

// M07, continuación (ADR-0012): traduce el LaTeX de una ecuación a su AST
// (`engineering_core::math_latex`, que reutiliza el mismo `Expr` de
// `evaluate_sheet`/`evaluate_plots` en vez de uno nuevo). Sin UI todavía
// que llame a este comando — ver ADR-0012 "Por qué".
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct MathLatexResultDto {
    /// "expression" | "equation", o "" si `error` no es `None`.
    kind: String,
    variables: Vec<String>,
    error: Option<String>,
}

#[tauri::command]
fn parse_math_latex(latex: String, locale: Option<String>) -> MathLatexResultDto {
    use engineering_core::expression::Lang;
    use engineering_core::math_latex::{LatexAst, parse_latex};
    let lang = locale.as_deref().map(Lang::from_tag).unwrap_or_default();
    match parse_latex(&latex) {
        Ok(ast) => {
            let kind = match &ast {
                LatexAst::Expr(_) => "expression",
                LatexAst::Equation { .. } => "equation",
            };
            MathLatexResultDto {
                kind: kind.to_string(),
                variables: ast.variables(),
                error: None,
            }
        }
        Err(e) => MathLatexResultDto {
            kind: String::new(),
            variables: Vec::new(),
            error: Some(e.message(lang)),
        },
    }
}

#[cfg(test)]
mod parse_math_latex_tests {
    // `#[tauri::command]` deja la función invocable directamente, sin IPC
    // — se llama igual que cualquier función de Rust (hallazgo de la
    // revisión final de la rama: la ADR/docs decían "probado de punta a
    // punta" sin que existiera esta prueba).
    use super::parse_math_latex;

    #[test]
    fn a_plain_expression_reports_its_kind_and_variables() {
        let got = parse_math_latex("V \\cdot I".into(), None);
        assert_eq!(got.kind, "expression");
        assert_eq!(got.variables, vec!["V".to_string(), "I".to_string()]);
        assert_eq!(got.error, None);
    }

    #[test]
    fn an_equation_reports_kind_equation_and_merged_variables() {
        let got = parse_math_latex("V=I\\cdot R".into(), None);
        assert_eq!(got.kind, "equation");
        assert_eq!(
            got.variables,
            vec!["V".to_string(), "I".to_string(), "R".to_string()]
        );
        assert_eq!(got.error, None);
    }

    #[test]
    fn an_unsupported_construct_reports_a_localized_error_and_empty_fields() {
        let es = parse_math_latex("\\pm".into(), None);
        assert_eq!(es.kind, "");
        assert_eq!(es.variables, Vec::<String>::new());
        assert_eq!(
            es.error,
            Some("«\\pm» no está soportado todavía en una ecuación".to_string())
        );
        let en = parse_math_latex("\\pm".into(), Some("en".into()));
        assert_eq!(
            en.error,
            Some("'\\pm' is not supported in an equation yet".to_string())
        );
    }
}

// M05 — Exportar a PDF: imprime la vista actual (disposición de impresión
// que el frontend prepara antes, ver printLayout.svelte.ts y print.css) a un
// PDF vectorial con PrintToPdf de WebView2, al tamaño exacto del papel del
// documento y sin márgenes ni encabezados del navegador (los del documento
// ya están en cada hoja). Medidas en pulgadas, como pide la API.
#[tauri::command]
async fn export_pdf(
    window: tauri::WebviewWindow,
    path: String,
    width_in: f64,
    height_in: f64,
) -> Result<(), String> {
    #[cfg(windows)]
    {
        let (tx, rx) = std::sync::mpsc::channel::<Result<bool, String>>();
        window
            .with_webview(move |webview| {
                let tx_err = tx.clone();
                let started = (|| -> windows::core::Result<()> {
                    use webview2_com::Microsoft::Web::WebView2::Win32::{
                        ICoreWebView2_2, ICoreWebView2_7, ICoreWebView2Environment6,
                    };
                    use webview2_com::PrintToPdfCompletedHandler;
                    use windows::core::{HSTRING, Interface};
                    unsafe {
                        let core = webview.controller().CoreWebView2()?;
                        let core7: ICoreWebView2_7 = core.cast()?;
                        let env: ICoreWebView2Environment6 =
                            core.cast::<ICoreWebView2_2>()?.Environment()?.cast()?;
                        let settings = env.CreatePrintSettings()?;
                        settings.SetPageWidth(width_in)?;
                        settings.SetPageHeight(height_in)?;
                        settings.SetMarginTop(0.0)?;
                        settings.SetMarginBottom(0.0)?;
                        settings.SetMarginLeft(0.0)?;
                        settings.SetMarginRight(0.0)?;
                        settings.SetScaleFactor(1.0)?;
                        settings.SetShouldPrintBackgrounds(true)?;
                        settings.SetShouldPrintHeaderAndFooter(false)?;
                        let handler =
                            PrintToPdfCompletedHandler::create(Box::new(move |result, ok| {
                                let _ = tx.send(result.map(|_| ok).map_err(|e| e.to_string()));
                                Ok(())
                            }));
                        core7.PrintToPdf(&HSTRING::from(path.as_str()), &settings, &handler)?;
                    }
                    Ok(())
                })();
                if let Err(e) = started {
                    let _ = tx_err.send(Err(e.to_string()));
                }
            })
            .map_err(|e| e.to_string())?;
        // El aviso de fin llega por el bucle de mensajes del hilo principal;
        // aquí se espera fuera de él para no bloquearlo.
        let result = tauri::async_runtime::spawn_blocking(move || rx.recv())
            .await
            .map_err(|e| e.to_string())?
            .map_err(|_| "WebView2 no respondió al exportar el PDF".to_string())?;
        match result {
            Ok(true) => Ok(()),
            Ok(false) => Err("WebView2 no pudo escribir el PDF".to_string()),
            Err(e) => Err(e),
        }
    }
    #[cfg(not(windows))]
    {
        let _ = (window, path, width_in, height_in);
        Err("Exportar a PDF todavía solo está disponible en Windows".to_string())
    }
}

// D05 — la ventana debe caber en la pantalla real. Su tamaño inicial
// (1280×800) está en px lógicos: con 1920×1080 al 200 % la pantalla mide
// 960×540 lógicos, y en una de 1024×600 al 100 % la barra de tareas y la
// de título dejan menos de 600 de alto. Si el tamaño exterior no cabe en
// el área de trabajo del monitor (sin la barra de tareas), se maximiza,
// como hacen las aplicaciones de Office en pantallas pequeñas.
fn fit_main_window_to_monitor(app: &tauri::App) {
    use tauri::Manager;
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let (Ok(Some(monitor)), Ok(outer)) = (window.current_monitor(), window.outer_size()) else {
        return;
    };
    let work = monitor.work_area().size;
    if outer.width > work.width || outer.height > work.height {
        let _ = window.maximize();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            fit_main_window_to_monitor(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            file_schema_version,
            evaluate_sheet,
            evaluate_table_formulas,
            validate_dataset,
            evaluate_plots,
            solve_circuits,
            solve_free_bodies,
            parse_math_latex,
            export_pdf
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[test]
fn table_formulas_come_back_shown_localized_and_with_their_word_code() {
    let cell = |key: u32, text: &str| crate::TableCellDto {
        key,
        text: Some(text.into()),
        formula: None,
    };
    let request = crate::TableRequestDto {
        cells: vec![
            vec![cell(1, "Masa")],
            vec![cell(2, "0.1")],
            vec![cell(3, "0.2")],
            vec![crate::TableCellDto {
                key: 4,
                text: None,
                formula: Some(0),
            }],
            vec![crate::TableCellDto {
                key: 5,
                text: None,
                formula: Some(1),
            }],
        ],
        formulas: vec![
            crate::TableFormulaDto {
                id: "f1".into(),
                row: 3,
                col: 0,
                source: "=SUMA(ARRIBA)".into(),
                decimals: Some(2),
            },
            crate::TableFormulaDto {
                id: "f2".into(),
                row: 4,
                col: 0,
                source: "=A1*2".into(),
                decimals: None,
            },
        ],
    };
    let out = crate::evaluate_table_formulas(vec![request], Some("es".into()));
    assert_eq!(out[0].id, "f1");
    assert_eq!(out[0].shown.as_deref(), Some("0.30"));
    assert_eq!(
        out[0].word_code.as_deref(),
        Some("=SUM(ABOVE) \\# \"0.00\"")
    );
    assert_eq!(out[1].shown, None);
    assert_eq!(
        out[1].error.as_deref(),
        Some("La celda A1 no tiene un número")
    );
}
