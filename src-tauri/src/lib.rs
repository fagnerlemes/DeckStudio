mod actions;
mod display;
mod model;
mod storage;
use model::Config;
use std::sync::Mutex;
use tauri::{Manager, State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
pub struct AppState(Mutex<Result<storage::Store, String>>);
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct Loaded {
    config: Option<Config>,
    warning: Option<String>,
    data_dir: String,
}

#[tauri::command]
fn load_config(state: State<AppState>) -> Result<Loaded, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    let store = guard.as_ref().map_err(Clone::clone)?;
    Ok(Loaded {
        config: store.config.clone(),
        warning: store.warning.clone(),
        data_dir: store.dir.to_string_lossy().to_string(),
    })
}
#[tauri::command]
fn save_config(state: State<AppState>, config: Config) -> Result<(), String> {
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    let store = guard.as_mut().map_err(|e| e.clone())?;
    // Only newly configured/changed paths need to exist on save. Disconnected drives do not prevent editing other buttons.
    for button in config
        .profiles
        .iter()
        .flat_map(|p| &p.pages)
        .flat_map(|p| &p.buttons)
    {
        let unchanged = store.config.as_ref().is_some_and(|old| {
            old.profiles
                .iter()
                .flat_map(|p| &p.pages)
                .flat_map(|p| &p.buttons)
                .any(|b| b.id == button.id && b.kind == button.kind && b.target == button.target)
        });
        if !unchanged {
            actions::validate_target(button, true)?;
        }
    }
    store.save(config)
}
#[tauri::command]
async fn execute_action(state: State<'_, AppState>, button_id: String) -> Result<(), String> {
    let button = {
        let guard = state.0.lock().map_err(|e| e.to_string())?;
        let store = guard.as_ref().map_err(Clone::clone)?;
        store
            .config
            .as_ref()
            .and_then(|c| {
                c.profiles
                    .iter()
                    .flat_map(|p| &p.pages)
                    .flat_map(|p| &p.buttons)
                    .find(|b| b.id == button_id)
            })
            .cloned()
            .ok_or("Botão não encontrado. Salve antes de executar.")?
    };
    tauri::async_runtime::spawn_blocking(move || actions::execute(&button))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn pick_target(app: tauri::AppHandle, kind: String) -> Result<Option<String>, String> {
    if !["application", "file", "folder"].contains(&kind.as_str()) {
        return Err("Tipo inválido.".into());
    }
    let dialog = app.dialog().file().set_title("Escolha o destino do botão");
    let picked = if kind == "folder" {
        dialog.blocking_pick_folder()
    } else if kind == "application" {
        dialog
            .add_filter("Aplicativo Windows", &["exe"])
            .blocking_pick_file()
    } else {
        dialog.blocking_pick_file()
    };
    picked
        .map(|p| {
            p.into_path()
                .map(|p| p.to_string_lossy().to_string())
                .map_err(|e| e.to_string())
        })
        .transpose()
}
#[tauri::command]
fn list_monitors(window: WebviewWindow) -> Result<Vec<display::DisplayInfo>, String> {
    display::list(&window)
}
#[tauri::command]
fn set_display(
    window: WebviewWindow,
    monitor: Option<String>,
    fullscreen: bool,
) -> Result<(), String> {
    display::apply(&window, monitor.as_deref(), fullscreen)
}
#[tauri::command]
fn display_state(window: WebviewWindow) -> Result<serde_json::Value, String> {
    Ok(
        serde_json::json!({ "fullscreen": window.is_fullscreen().map_err(|e| e.to_string())?, "monitor": window.current_monitor().map_err(|e| e.to_string())?.map(|m| display::identity(&m)), "position": window.outer_position().map_err(|e| e.to_string())?, "size": window.outer_size().map_err(|e| e.to_string())? }),
    )
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data_dir = app.path().app_local_data_dir().map_err(|e| e.to_string());
            #[cfg(debug_assertions)]
            let data_dir = std::env::var_os("DECK_STUDIO_TEST_DATA_DIR")
                .map(std::path::PathBuf::from)
                .map(Ok)
                .unwrap_or(data_dir);
            let store = data_dir.and_then(storage::Store::open);
            let config = store.as_ref().ok().and_then(|s| s.config.clone());
            app.manage(AppState(Mutex::new(store)));
            if let Some(window) = app.get_webview_window("main") {
                let (monitor, fullscreen) = config
                    .as_ref()
                    .map(|c| (c.monitor.as_deref(), c.fullscreen))
                    .unwrap_or((None, false));
                if display::apply(&window, monitor, fullscreen).is_err() {
                    let _ = window.show();
                    let _ = window.center();
                }
            }
            display::watch(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_config,
            save_config,
            execute_action,
            pick_target,
            list_monitors,
            set_display,
            display_state
        ])
        .run(tauri::generate_context!())
        .expect("Falha ao iniciar Deck Studio");
}
