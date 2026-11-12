use serde::Serialize;
use tauri::{Manager, Monitor, Window};

#[derive(Serialize)]
pub struct DisplayInfo {
    pub id: String,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub scale: f64,
    pub primary: bool,
}
pub fn identity(m: &Monitor) -> String {
    m.name()
        .cloned()
        .unwrap_or_else(|| format!("display-{}-{}", m.position().x, m.position().y))
}
pub fn list(window: &Window) -> Result<Vec<DisplayInfo>, String> {
    let primary = window
        .primary_monitor()
        .map_err(|e| e.to_string())?
        .map(|m| identity(&m));
    Ok(window
        .available_monitors()
        .map_err(|e| e.to_string())?
        .iter()
        .enumerate()
        .map(|(i, m)| DisplayInfo {
            id: identity(m),
            name: format!("Monitor {}", i + 1),
            width: m.size().width,
            height: m.size().height,
            scale: m.scale_factor(),
            primary: primary.as_ref() == Some(&identity(m)),
        })
        .collect())
}
pub fn choose<'a>(
    monitors: &'a [Monitor],
    preferred: Option<&str>,
    primary: Option<&str>,
) -> Option<&'a Monitor> {
    monitors
        .iter()
        .find(|m| Some(identity(m).as_str()) == preferred)
        .or_else(|| {
            monitors
                .iter()
                .find(|m| Some(identity(m).as_str()) == primary)
        })
        .or_else(|| monitors.first())
}

pub fn apply(window: &Window, preferred: Option<&str>, fullscreen: bool) -> Result<(), String> {
    let owned = window.clone();
    let preferred = preferred.map(str::to_owned);
    let (send, receive) = std::sync::mpsc::sync_channel(1);
    window
        .run_on_main_thread(move || {
            let _ = send.send(apply_on_ui(&owned, preferred.as_deref(), fullscreen));
        })
        .map_err(|e| e.to_string())?;
    receive
        .recv_timeout(std::time::Duration::from_secs(5))
        .map_err(|e| e.to_string())?
}
fn apply_on_ui(window: &Window, preferred: Option<&str>, fullscreen: bool) -> Result<(), String> {
    let saved = crate::window_placement::saved(window);
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let primary = window
        .primary_monitor()
        .map_err(|e| e.to_string())?
        .map(|m| identity(&m));
    let monitor = choose(
        &monitors,
        preferred.or_else(|| saved.as_ref().map(|s| s.monitor.as_str())),
        primary.as_deref(),
    )
    .ok_or("Nenhum monitor disponível.")?;
    let (position, size, maximized) = crate::window_placement::target(saved.as_ref(), monitor);
    crate::window_placement::begin_apply(window);
    let result = (|| {
        window.set_fullscreen(false).map_err(|e| e.to_string())?;
        window.unmaximize().map_err(|e| e.to_string())?;
        window.unminimize().map_err(|e| e.to_string())?;
        window.set_position(position).map_err(|e| e.to_string())?;
        window.set_size(size).map_err(|e| e.to_string())?;
        // Windows needs a shown normal window before maximizing to retain its restore rectangle.
        window.show().map_err(|e| e.to_string())?;
        if maximized && !fullscreen {
            window.maximize().map_err(|e| e.to_string())?;
        }
        window
            .set_fullscreen(fullscreen)
            .map_err(|e| e.to_string())?;
        Ok(())
    })();
    let baseline = result
        .as_ref()
        .ok()
        .map(|_| crate::window_placement::placement(monitor, position, size, maximized));
    crate::window_placement::finish_apply(window, baseline);
    result
}

pub fn reveal(window: &Window, preferred: Option<&str>, fullscreen: bool) -> Result<(), String> {
    if !crate::window_placement::initialized(window)
        || window
            .current_monitor()
            .map_err(|e| e.to_string())?
            .is_none()
    {
        return apply(window, preferred, fullscreen);
    }
    window.unminimize().map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())
}
pub fn watch(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let mut previous = String::new();
        loop {
            std::thread::sleep(std::time::Duration::from_secs(2));
            let Some(window) = app.get_window("main") else {
                break;
            };
            let Ok(monitors) = window.available_monitors() else {
                continue;
            };
            let fingerprint = format!(
                "{:?}",
                monitors
                    .iter()
                    .map(|m| (identity(m), m.position(), m.size(), m.scale_factor()))
                    .collect::<Vec<_>>()
            );
            if previous.is_empty() {
                previous = fingerprint;
                crate::window_placement::record(&window);
                continue;
            }
            if previous == fingerprint {
                crate::window_placement::record(&window);
                continue;
            }
            previous = fingerprint;
            crate::docking::reposition(&app);
            let config = app
                .state::<crate::AppState>()
                .0
                .lock()
                .ok()
                .and_then(|s| s.as_ref().ok().and_then(|s| s.config.clone()));
            if let Some(c) = config {
                if window.is_visible().unwrap_or(false) {
                    let _ = apply(&window, c.monitor.as_deref(), c.fullscreen);
                }
                use tauri::Emitter;
                let _ = window.emit("monitors-changed", ());
            }
        }
    });
}
