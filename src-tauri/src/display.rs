use serde::Serialize;
use tauri::{Manager, Monitor, PhysicalPosition, PhysicalSize, Window};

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
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let primary = window
        .primary_monitor()
        .map_err(|e| e.to_string())?
        .map(|m| identity(&m));
    let monitor =
        choose(&monitors, preferred, primary.as_deref()).ok_or("Nenhum monitor disponível.")?;
    window.set_fullscreen(false).map_err(|e| e.to_string())?;
    window.unmaximize().map_err(|e| e.to_string())?;
    let size = monitor.size();
    // UPERFECT reference in physical pixels, uniformly reduced to fit this monitor.
    let fit = (size.width.saturating_sub(48) as f64 / 2560.0)
        .min(size.height.saturating_sub(100) as f64 / 1600.0)
        .min(1.0);
    let width = (2560.0 * fit) as u32;
    let height = (1600.0 * fit) as u32;
    window
        .set_size(PhysicalSize::new(width, height))
        .map_err(|e| e.to_string())?;
    window
        .set_position(PhysicalPosition::new(
            monitor.position().x + ((size.width - width) / 2) as i32,
            monitor.position().y + ((size.height - height) / 2) as i32,
        ))
        .map_err(|e| e.to_string())?;
    window
        .set_fullscreen(fullscreen)
        .map_err(|e| e.to_string())?;
    window.unminimize().map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    Ok(())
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
                continue;
            }
            if previous == fingerprint {
                continue;
            }
            previous = fingerprint;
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
