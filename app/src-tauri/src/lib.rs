// Comando real que expone el core de ingeniería (engineering-core) a la UI.
// Demuestra que el frontend consume el core de Rust en vez de duplicar
// lógica — ver docs/ARCHITECTURE.md y ADR-0001.
#[tauri::command]
fn file_schema_version() -> u32 {
    engineering_core::FILE_SCHEMA_VERSION
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![file_schema_version])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
