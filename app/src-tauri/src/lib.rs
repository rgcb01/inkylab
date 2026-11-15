// Comando real que expone el core de ingeniería (engineering-core) a la UI.
// Demuestra que el frontend consume el core de Rust en vez de duplicar
// lógica — ver docs/ARCHITECTURE.md y ADR-0001.
#[tauri::command]
fn file_schema_version() -> u32 {
    engineering_core::FILE_SCHEMA_VERSION
}

// Primera porción real de M08 (motor de expresiones científicas): evalúa
// una expresión aritmética en el core de Rust, nunca en TypeScript (ver
// ADR-0001 y CLAUDE.md, "nunca duplicar lógica científica/de negocio en
// TypeScript"). Sin variables ni unidades todavía — ver
// `crates/engineering-core/src/expression.rs`.
#[tauri::command]
fn evaluate_expression(expression: String) -> Result<f64, String> {
    engineering_core::expression::evaluate(&expression).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            file_schema_version,
            evaluate_expression
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
