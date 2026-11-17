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
fn evaluate_expression(expression: String, locale: Option<String>) -> Result<f64, String> {
    use engineering_core::expression::{Lang, evaluate};
    // Mensaje en el idioma de la interfaz (ADR-0009); sin él, español.
    let lang = locale.as_deref().map(Lang::from_tag).unwrap_or_default();
    evaluate(&expression).map_err(|e| e.message(lang))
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
        .setup(|app| {
            fit_main_window_to_monitor(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            file_schema_version,
            evaluate_expression,
            export_pdf
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
