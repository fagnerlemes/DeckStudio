mod actions;
mod browser_icons;
mod edge_setup;
mod edge_tabs;
mod applications;
mod assets;
mod audio_mixer;
mod audio_outputs;
mod bluetooth;
mod browser;
mod browser_download;
mod display;
mod display_power;
mod docking;
mod file_menu;
mod file_transfer;
mod folders;
mod games;
mod game_mode;
mod guide;
mod hardware;
mod imports;
#[cfg(debug_assertions)]
mod input_probe;
mod lifecycle;
mod lighting;
mod media;
mod media_cover;
mod media_target;
mod metrics;
mod model;
mod network;
mod patch_guard;
mod registered_apps;
mod rollback;
mod shortcuts;
mod storage;
mod sync;
mod system;
mod tab_reveal;
mod updates;
mod window_placement;
use model::Config;
use std::sync::Mutex;
use tauri::{Manager, State, Window};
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
fn load_config(app: tauri::AppHandle, state: State<AppState>) -> Result<Loaded, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    let store = guard.as_ref().map_err(Clone::clone)?;
    let mut config = store.config.clone();
    if let Some(c) = &mut config {
        if let Ok(enabled) = app.state::<lifecycle::Autostart>().is_enabled() {
            c.lifecycle.autostart = enabled;
        }
    }
    Ok(Loaded {
        config,
        warning: store.warning.clone(),
        data_dir: store.dir.to_string_lossy().to_string(),
    })
}
#[tauri::command]
fn save_config(
    app: tauri::AppHandle,
    state: State<AppState>,
    config: Config,
    repair_shortcut: Option<bool>,
) -> Result<(), String> {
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
                .any(|b| {
                    b.id == button.id
                        && b.kind == button.kind
                        && b.target == button.target
                        && b.application == button.application
                })
        });
        if !unchanged {
            actions::validate_target(button, true)?;
        }
    }
    model::validate(&config)?;
    model::validate_widget_additions(store.config.as_ref(), &config)?;
    let old_shortcut = store
        .config
        .as_ref()
        .map(|c| c.dock_shortcut.clone())
        .unwrap_or_else(shortcuts::default_shortcut);
    // Retry unchanged shortcuts only on explicit Settings Apply. A busy hotkey
    // must never prevent initial configuration or ordinary panel saves.
    let shortcut_changed = old_shortcut != config.dock_shortcut
        || (repair_shortcut.unwrap_or(false) && shortcuts::needs_repair(&app));
    let previous = app
        .state::<lifecycle::Autostart>()
        .is_enabled()
        .map_err(|e| e.to_string())?;
    let changed = previous != config.lifecycle.autostart;
    if shortcut_changed {
        shortcuts::configure(&app, &config.dock_shortcut)?;
    }
    if changed {
        if config.lifecycle.autostart {
            app.state::<lifecycle::Autostart>().enable()
        } else {
            app.state::<lifecycle::Autostart>().disable()
        }
        .map_err(|e| {
            if shortcut_changed {
                let _ = shortcuts::configure(&app, &old_shortcut);
            }
            format!("NÃ£o foi possÃ­vel atualizar a inicializaÃ§Ã£o com o Windows: {e}")
        })?;
    }
    let has_games = config
        .profiles
        .iter()
        .flat_map(|p| &p.pages)
        .flat_map(|p| &p.widgets)
        .any(|w| w.kind == model::WidgetKind::Games);
    let hide_taskbar = config.lifecycle.hide_taskbar;
    // Browser widgets that still exist after this save; the others lose their parked tabs.
    let browser_ids: std::collections::HashSet<String> = config
        .profiles
        .iter()
        .flat_map(|p| &p.pages)
        .flat_map(|p| &p.widgets)
        .filter(|w| w.kind == model::WidgetKind::Browser)
        .map(|w| w.id.clone())
        .collect();
    let taskbar_changed = store
        .config
        .as_ref()
        .is_some_and(|c| c.lifecycle.hide_taskbar)
        != hide_taskbar;
    if let Err(error) = store.save(config) {
        if shortcut_changed {
            let _ = shortcuts::configure(&app, &old_shortcut);
        }
        if changed {
            let rollback = if previous {
                app.state::<lifecycle::Autostart>().enable()
            } else {
                app.state::<lifecycle::Autostart>().disable()
            };
            if let Err(e) = rollback {
                return Err(format!(
                    "{error}. TambÃ©m nÃ£o foi possÃ­vel restaurar a inicializaÃ§Ã£o: {e}"
                ));
            }
        }
        return Err(error);
    }
    if taskbar_changed {
        if let Some(window) = app.get_window("main") {
            window.set_skip_taskbar(hide_taskbar).map_err(|e| {
                format!("PreferÃªncia salva; nÃ£o foi possÃ­vel atualizar a barra de tarefas: {e}")
            })?;
        }
    }
    // Release the configuration lock before touching the browser session (lock order).
    drop(guard);
    browser::prune(&app, &browser_ids);
    games::sync(&app, has_games);
    Ok(())
}
#[tauri::command]
async fn execute_action(
    state: State<'_, AppState>,
    button_id: String,
    window_token: Option<String>,
) -> Result<applications::Outcome, String> {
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
            .ok_or("BotÃ£o nÃ£o encontrado. Salve antes de executar.")?
    };
    tauri::async_runtime::spawn_blocking(move || applications::execute(&button, window_token))
        .await
        .map_err(|e| e.to_string())?
}
/// Opens the Deck's own data folder in Explorer. Takes no path from the UI.
#[tauri::command]
fn open_data_folder(state: State<AppState>) -> Result<(), String> {
    let dir = {
        let guard = state.0.lock().map_err(|e| e.to_string())?;
        guard.as_ref().map_err(Clone::clone)?.dir.clone()
    };
    if !dir.is_dir() {
        return Err("A pasta de dados nÃ£o foi encontrada.".into());
    }
    actions::shell_open(&dir.to_string_lossy())
}
#[tauri::command]
async fn close_application(
    state: State<'_, AppState>,
    button_id: String,
) -> Result<applications::Outcome, String> {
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
            .ok_or("BotÃ£o nÃ£o encontrado. Salve antes de fechar.")?
    };
    tauri::async_runtime::spawn_blocking(move || applications::close(&button))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn pick_target(app: tauri::AppHandle, kind: String) -> Result<Option<String>, String> {
    if !["application", "file", "folder"].contains(&kind.as_str()) {
        return Err("Tipo invÃ¡lido.".into());
    }
    let dialog = app.dialog().file().set_title("Escolha o destino do botÃ£o");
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
fn list_monitors(window: Window) -> Result<Vec<display::DisplayInfo>, String> {
    display::list(&window)
}
#[tauri::command]
fn set_display(window: Window, monitor: Option<String>, fullscreen: bool) -> Result<(), String> {
    window_placement::record(&window);
    display::apply(&window, monitor.as_deref(), fullscreen)
}
#[tauri::command]
fn display_state(window: Window) -> Result<serde_json::Value, String> {
    Ok(
        serde_json::json!({ "visible": window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false), "fullscreen": window.is_fullscreen().map_err(|e| e.to_string())?, "monitor": window.current_monitor().map_err(|e| e.to_string())?.map(|m| display::identity(&m)), "position": window.outer_position().map_err(|e| e.to_string())?, "size": window.outer_size().map_err(|e| e.to_string())? }),
    )
}

pub fn run() {
    if rollback::helper_entry() {
        return;
    }
    #[allow(unused_mut)]
    let mut context = tauri::generate_context!();
    for window in &mut context.config_mut().app.windows {
        window.additional_browser_args = Some(browser::WEBVIEW_ARGUMENTS.into());
    }
    #[cfg(debug_assertions)]
    if let Some(path) = std::env::var_os("DECK_STUDIO_TEST_DATA_DIR") {
        use std::hash::{Hash, Hasher};
        let mut hash = std::collections::hash_map::DefaultHasher::new();
        path.hash(&mut hash);
        context.config_mut().identifier =
            format!("com.fagnerlemes.deckstudio.test{:x}", hash.finish());
        if std::env::var("DECK_STUDIO_INPUT_PROBE").as_deref() == Ok("1") {
            for window in &mut context.config_mut().app.windows {
                window.focus = false;
            }
        }
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if args.iter().any(|a| a == "--toggle-from-shortcut") {
                shortcuts::activate(app);
            } else {
                lifecycle::restore(app);
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(updates::Updates::default())
        .manage(docking::Docking::default())
        .manage(folders::FolderIo::default())
        .on_window_event(|window, event| {
            if window.label() == "return-tab" {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    lifecycle::restore(window.app_handle());
                }
                return;
            }
            if window.label() != "main" {
                return;
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                lifecycle::on_close(window, api);
            }
        })
        .setup(|app| {
            let autostart = lifecycle::Autostart::new()?;
            // Refresh an already enabled entry after an update or move, preserving Task Manager opt-out.
            if autostart.is_enabled().unwrap_or(false) {
                autostart.enable()?;
            }
            app.manage(autostart);
            let data_dir = app.path().app_local_data_dir().map_err(|e| e.to_string());
            #[cfg(debug_assertions)]
            let data_dir = std::env::var_os("DECK_STUDIO_TEST_DATA_DIR")
                .map(std::path::PathBuf::from)
                .map(Ok)
                .unwrap_or(data_dir);
            if let Ok(dir) = &data_dir {
                if let Err(error) = rollback::capture(dir) {
                    eprintln!("RecuperaÃ§Ã£o de atualizaÃ§Ã£o: {error}");
                }
            }
            let store = data_dir.and_then(storage::Store::open);
            let config = store.as_ref().ok().and_then(|s| s.config.clone());
            let geometry_dir = store.as_ref().ok().map(|s| s.dir.clone());
            app.manage(AppState(Mutex::new(store)));
            app.manage(games::Games::new(geometry_dir.as_deref()));
            window_placement::init(app.handle(), geometry_dir);
            app.manage(browser::BrowserState::default());
            lifecycle::setup(app.handle())?;
            patch_guard::setup(app.handle())?;
            if let Err(error) = game_mode::setup(app.handle()) {
                eprintln!("{error}");
            }
            if let Some(window) = app.get_window("main") {
                let _ = window
                    .set_skip_taskbar(config.as_ref().is_some_and(|c| c.lifecycle.hide_taskbar));
                let (monitor, fullscreen) = config
                    .as_ref()
                    .map(|c| (c.monitor.as_deref(), c.fullscreen))
                    .unwrap_or((None, false));
                let hidden = lifecycle::starts_hidden(
                    config.as_ref(),
                    std::env::args().any(|a| a == "--autostart"),
                );
                if !hidden && display::apply(&window, monitor, fullscreen).is_err() {
                    let _ = window.show();
                    let _ = window.center();
                }
            }
            display::watch(app.handle().clone());
            metrics::start(app.handle().clone());
            hardware::start(app.handle().clone());
            media::start(app.handle());
            applications::start();
            shortcuts::start(
                app.handle(),
                config
                    .as_ref()
                    .map(|c| c.dock_shortcut.as_str())
                    .unwrap_or(shortcuts::DEFAULT),
            );
            let has_games = config.as_ref().is_some_and(|c| {
                c.profiles
                    .iter()
                    .flat_map(|p| &p.pages)
                    .flat_map(|p| &p.widgets)
                    .any(|w| w.kind == model::WidgetKind::Games)
            });
            games::sync(app.handle(), has_games);
            Ok(())
        })
        .invoke_handler(|invoke: tauri::ipc::Invoke<tauri::Wry>| {
            #[cfg(debug_assertions)]
            if invoke.message.webview_ref().label() == "main"
                && matches!(invoke.message.command(), "input_probe_mode" | "input_probe_state")
            {
                let handler: fn(tauri::ipc::Invoke<tauri::Wry>) -> bool =
                    tauri::generate_handler![input_probe::input_probe_mode, input_probe::input_probe_state];
                return handler(invoke);
            }
            if invoke.message.webview_ref().label() == "return-tab"
                && matches!(
                    invoke.message.command(),
                    "restore_deck" | "docking_preferences"
                )
            {
                let handler: fn(tauri::ipc::Invoke<tauri::Wry>) -> bool =
                    tauri::generate_handler![docking::restore_deck, docking::docking_preferences];
                return handler(invoke);
            }
            if invoke.message.webview_ref().label() != "main" {
                invoke
                    .resolver
                    .reject("PÃ¡ginas web nÃ£o tÃªm acesso aos comandos do Deck Studio.");
                return true;
            }
            #[cfg(debug_assertions)]
            if invoke.message.command() == "games_diagnostics" {
                let diagnostics: fn(tauri::ipc::Invoke<tauri::Wry>) -> bool =
                    tauri::generate_handler![games::games_diagnostics];
                return diagnostics(invoke);
            }
            #[cfg(debug_assertions)]
            if invoke.message.command() == "docking_diagnostics" {
                let handler: fn(tauri::ipc::Invoke<tauri::Wry>) -> bool =
                    tauri::generate_handler![docking::docking_diagnostics];
                return handler(invoke);
            }
            #[cfg(debug_assertions)]
            if invoke.message.command() == "browser_native_visibility" {
                let diagnostics: fn(tauri::ipc::Invoke<tauri::Wry>) -> bool =
                    tauri::generate_handler![browser::browser_native_visibility];
                return diagnostics(invoke);
            }
            let handler: fn(tauri::ipc::Invoke<tauri::Wry>) -> bool = tauri::generate_handler![
                load_config,
                save_config,
                sync::sync_panel,
                sync::sync_folder_choose,
                edge_setup::edge_integration_state,
                edge_setup::edge_integration_prepare,
                edge_setup::edge_integration_open_folder,
                guide::quick_guide_state,
                guide::set_quick_guide,
                guide::panel_visible,
                folders::folder_list,
                folders::folder_open,
                folders::folder_context_menu,
                folders::folder_choose,
                folders::folder_computer,
                folders::folder_explorer,
                folders::folder_drag,
                shortcuts::shortcut_status,
                shortcuts::shortcut_capture,
                execute_action,
                close_application,
                open_data_folder,
                applications::applications_snapshot,
                applications::application_windows,
                pick_target,
                imports::import_targets,
                games::games_start,
                games::games_stop,
                games::games_snapshot,
                games::games_set_automatic,
                list_monitors,
                set_display,
                display_state,
                docking::collapse_deck,
                docking::restore_deck,
                updates::update_state,
                updates::check_update,
                updates::download_update,
                updates::install_update,
                assets::check_targets,
                assets::application_icon,
                assets::export_backup,
                assets::read_backup,
                assets::restore_backup,
                lifecycle::close_panel,
                lifecycle::set_editing_active,
                patch_guard::set_update_blocked,
                metrics::metrics_snapshot,
                hardware::hardware_snapshot,
                hardware::install_sensor_driver,
                hardware::authorize_sensor_access,
                media::media_snapshot,
                media::media_control,
                docking::docking_preferences,
                rollback::rollback_status,
                rollback::rollback_update,
                system::audio_snapshot,
                audio_outputs::audio_outputs,
                audio_mixer::audio_mixer,
                audio_mixer::audio_mixer_set,
                audio_outputs::audio_output_set,
                system::audio_control,
                system::bluetooth_snapshot,
                system::bluetooth_set,
                bluetooth::bluetooth_devices,
                bluetooth::bluetooth_connect,
                system::open_system_settings,
                system::open_computer,
                system::open_storage_drive,
                system::shutdown_computer,
            display_power::turn_off_displays,
            game_mode::game_mode_state,
            game_mode::set_game_mode,
            game_mode::leave_game_mode,
                lighting::lighting_snapshot,
                lighting::lighting_effects,
                lighting::lighting_control,
                browser::browser_attach,
                browser::browser_permission_answer,
                browser::browser_bounds,
                browser::browser_snapshot,
                browser::browser_action,
                browser_download::browser_download_reveal,
                browser::browser_tab,
                browser::browser_frequent,
                browser::browser_frequent_remove,
                browser::browser_privacy_state,
                browser::browser_privacy_set,
                browser::browser_clear,
                browser_icons::browser_favicon,
                browser::browser_close
            ];
            handler(invoke)
        })
        .run(context)
        .expect("Falha ao iniciar Deck Studio");
}
