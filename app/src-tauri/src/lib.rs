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
        .setup(|app| {
            fit_main_window_to_monitor(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            file_schema_version,
            evaluate_expression
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
