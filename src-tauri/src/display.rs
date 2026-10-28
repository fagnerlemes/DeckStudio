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

// The new UPERFECT reference is 16:9. Use integer multiples to keep the
// startup frame exact, including on ultrawide and scaled Windows desktops.
fn reference_size(available: PhysicalSize<u32>) -> PhysicalSize<u32> {
    let units = (available.width.saturating_sub(48) / 16)
        .min(available.height.saturating_sub(48) / 9)
        .clamp(1, 240);
    PhysicalSize::new(units * 16, units * 9)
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
    // Respect the taskbar, even when it sits on the left or on another monitor.
    let area = monitor.work_area();
    let PhysicalSize { width, height } = reference_size(area.size);
    window
        .set_size(PhysicalSize::new(width, height))
        .map_err(|e| e.to_string())?;
    window
        .set_position(PhysicalPosition::new(
            area.position.x + (area.size.width.saturating_sub(width) / 2) as i32,
            area.position.y + (area.size.height.saturating_sub(height) / 2) as i32,
        ))
        .map_err(|e| e.to_string())?;
    window
        .set_fullscreen(fullscreen)
        .map_err(|e| e.to_string())?;
    window.unminimize().map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn startup_frame_is_16_by_9_and_fits_available_desktop() {
        for (w, h) in [
            (3440, 1400),
            (1920, 1040),
            (1280, 760),
            (3840, 2120),
            (1080, 1880),
        ] {
            let size = reference_size(PhysicalSize::new(w, h));
            assert_eq!(size.width * 9, size.height * 16);
            assert!(size.width + 48 <= w && size.height + 48 <= h);
            assert!(size.width <= 3840 && size.height <= 2160);
        }
    }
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
