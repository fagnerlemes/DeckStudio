use crate::model::CloseBehavior;
use std::sync::atomic::{AtomicBool, Ordering};
static EDITING: AtomicBool = AtomicBool::new(false);
pub fn is_editing() -> bool {
    EDITING.load(Ordering::Relaxed)
}
#[tauri::command]
pub fn set_editing_active(active: bool) {
    EDITING.store(active, Ordering::Relaxed);
}
pub struct Autostart(auto_launch::AutoLaunch);
impl Autostart {
    pub fn new() -> Result<Self, String> {
        let name = "Deck Studio";
        #[cfg(debug_assertions)]
        let name = if std::env::var_os("DECK_STUDIO_TEST_DATA_DIR").is_some() {
            "Deck Studio Test"
        } else {
            name
        };
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let quoted = format!("\"{}\"", exe.display());
        Ok(Self(auto_launch::AutoLaunch::new(
            name,
            &quoted,
            auto_launch::WindowsEnableMode::CurrentUser,
            &["--autostart"],
        )))
    }
    pub fn is_enabled(&self) -> Result<bool, String> {
        self.0.is_enabled().map_err(|e| e.to_string())
    }
    pub fn enable(&self) -> Result<(), String> {
        self.0.enable().map_err(|e| e.to_string())
    }
    pub fn disable(&self) -> Result<(), String> {
        self.0.disable().map_err(|e| e.to_string())
    }
}
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager,
};

pub fn restore(app: &tauri::AppHandle) {
    if crate::docking::is_docked(app) {
        let app = app.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let _ = crate::docking::restore(&app);
        });
        return;
    }
    if let Some(w) = app.get_window("main") {
        let config = app
            .state::<crate::AppState>()
            .0
            .lock()
            .ok()
            .and_then(|s| s.as_ref().ok().and_then(|s| s.config.clone()));
        if let Some(c) = config {
            let _ = crate::display::reveal(&w, c.monitor.as_deref(), c.fullscreen);
        }
        let _ = w.show();
        let _ = w.unminimize();
        let _ = crate::game_mode::leave(&w);
        let _ = w.set_focus();
    }
}
pub fn setup(app: &tauri::AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Abrir Deck Studio", true, None::<&str>)?;
    let exit = MenuItem::with_id(app, "exit", "Encerrar Deck Studio", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &exit])?;
    let tray = TrayIconBuilder::with_id("deck-studio")
        .icon(tauri::image::Image::new(
            include_bytes!("../icons/tray.rgba"),
            32,
            32,
        ))
        .tooltip("Deck Studio")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => restore(app),
            "exit" => {
                if EDITING.load(Ordering::Relaxed) {
                    restore(app);
                    let _ = app.emit("close-requested", ());
                } else {
                    if let Some(window) = app.get_window("main") {
                        crate::window_placement::record(&window);
                    }
                    app.exit(0);
                }
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                restore(tray.app_handle());
            }
        });
    tray.build(app)?;
    Ok(())
}
pub fn on_close(window: &tauri::Window, api: &tauri::CloseRequestApi) {
    crate::window_placement::record(window);
    if EDITING.load(Ordering::Relaxed) {
        api.prevent_close();
        let _ = window.emit("close-requested", ());
        return;
    }
    let behavior = window
        .app_handle()
        .state::<crate::AppState>()
        .0
        .lock()
        .ok()
        .and_then(|s| {
            s.as_ref()
                .ok()
                .and_then(|s| s.config.as_ref().map(|c| c.lifecycle.close_behavior))
        })
        .unwrap_or_default();
    match behavior {
        CloseBehavior::Exit => window.app_handle().exit(0),
        CloseBehavior::Tray => {
            api.prevent_close();
            let _ = window.hide();
        }
        CloseBehavior::Ask => {
            api.prevent_close();
            let _ = window.emit("close-requested", ());
        }
    }
}
#[tauri::command]
pub fn close_panel(
    app: tauri::AppHandle,
    window: tauri::Window,
    behavior: CloseBehavior,
) -> Result<(), String> {
    crate::window_placement::record(&window);
    match behavior {
        CloseBehavior::Tray => window.hide().map_err(|e| e.to_string()),
        CloseBehavior::Exit => {
            app.exit(0);
            Ok(())
        }
        CloseBehavior::Ask => Err("Escolha minimizar para a bandeja ou encerrar.".into()),
    }
}
pub fn starts_hidden(config: Option<&crate::model::Config>, autostart: bool) -> bool {
    autostart && config.is_some_and(|c| c.lifecycle.start_minimized)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn manual_launch_still_opens_window() {
        let mut c = crate::model::sample();
        c.lifecycle.start_minimized = true;
        assert!(!starts_hidden(Some(&c), false));
        assert!(starts_hidden(Some(&c), true));
        assert!(!starts_hidden(None, true));
    }
}
