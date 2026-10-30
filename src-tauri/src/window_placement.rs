//! Machine-local window geometry, separate from transferable panel backups.
use serde::{Deserialize, Serialize};
use std::{path::PathBuf, sync::Mutex};
use tauri::{Manager, Monitor, PhysicalPosition, PhysicalSize, Window};

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
pub struct Placement {
    version: u8,
    pub monitor: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub scale: f64,
    origin_x: i32,
    origin_y: i32,
    pub maximized: bool,
}
impl Placement {
    fn valid(&self) -> bool {
        self.version == 1
            && self.scale.is_finite()
            && (0.5..=8.0).contains(&self.scale)
            && (240..=32768).contains(&self.width)
            && (180..=32768).contains(&self.height)
            && self.monitor.len() <= 256
    }
}
struct Memory {
    path: Option<PathBuf>,
    saved: Option<Placement>,
    observed: Option<Placement>,
    applying: bool,
    generation: u64,
}
pub struct WindowPlacement(Mutex<Memory>);

pub fn init(app: &tauri::AppHandle, directory: Option<PathBuf>) {
    let path = directory.map(|p| p.join("window-state.json"));
    let saved = path.as_ref().and_then(|p| {
        if std::fs::metadata(p).ok()?.len() > 8192 {
            return None;
        }
        serde_json::from_slice::<Placement>(&std::fs::read(p).ok()?)
            .ok()
            .filter(Placement::valid)
    });
    app.manage(WindowPlacement(Mutex::new(Memory {
        path,
        saved,
        observed: None,
        applying: false,
        generation: 0,
    })));
}

pub fn saved(window: &Window) -> Option<Placement> {
    window
        .state::<WindowPlacement>()
        .0
        .lock()
        .ok()?
        .saved
        .clone()
}
pub fn initialized(window: &Window) -> bool {
    window
        .state::<WindowPlacement>()
        .0
        .lock()
        .is_ok_and(|s| s.observed.is_some())
}
pub fn begin_apply(window: &Window) {
    if let Ok(mut state) = window.state::<WindowPlacement>().0.lock() {
        state.applying = true;
        state.generation += 1;
    }
}
pub fn finish_apply(window: &Window, normal: Option<Placement>) {
    if let Ok(mut state) = window.state::<WindowPlacement>().0.lock() {
        if let Some(normal) = normal {
            state.observed = Some(normal);
        }
        state.applying = false;
        state.generation += 1;
    }
}
pub fn placement(
    monitor: &Monitor,
    position: PhysicalPosition<i32>,
    size: PhysicalSize<u32>,
    maximized: bool,
) -> Placement {
    Placement {
        version: 1,
        monitor: crate::display::identity(monitor),
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
        scale: monitor.scale_factor(),
        origin_x: monitor.work_area().position.x,
        origin_y: monitor.work_area().position.y,
        maximized,
    }
}

/// 1600 × 900 logical pixels, scaled down to fit with breathing room on smaller displays.
pub fn default_size(available: PhysicalSize<u32>, scale: f64) -> PhysicalSize<u32> {
    let units = ((available.width as f64 * 0.90 / 16.0)
        .min(available.height as f64 * 0.90 / 9.0)
        .min(100.0 * scale))
    .floor()
    .max(1.0) as u32;
    PhysicalSize::new(units * 16, units * 9)
}

fn fit(
    saved: Option<&Placement>,
    id: &str,
    origin: PhysicalPosition<i32>,
    available: PhysicalSize<u32>,
    scale: f64,
) -> (PhysicalPosition<i32>, PhysicalSize<u32>, bool) {
    let Some(saved) = saved.filter(|s| s.valid()) else {
        let size = default_size(available, scale);
        return (
            PhysicalPosition::new(
                origin.x + ((available.width - size.width) / 2) as i32,
                origin.y + ((available.height - size.height) / 2) as i32,
            ),
            size,
            false,
        );
    };
    let factor = scale / saved.scale;
    let width = (saved.width as f64 * factor)
        .round()
        .max(480.0 * scale)
        .min(available.width as f64) as u32;
    let height = (saved.height as f64 * factor)
        .round()
        .max(360.0 * scale)
        .min(available.height as f64) as u32;
    let offset_x = if saved.monitor == id {
        ((saved.x as f64 - saved.origin_x as f64) * factor).round() as i64
    } else {
        ((available.width - width) / 2) as i64
    };
    let offset_y = if saved.monitor == id {
        ((saved.y as f64 - saved.origin_y as f64) * factor).round() as i64
    } else {
        ((available.height - height) / 2) as i64
    };
    let x = origin.x + offset_x.clamp(0, (available.width - width) as i64) as i32;
    let y = origin.y + offset_y.clamp(0, (available.height - height) as i64) as i32;
    (
        PhysicalPosition::new(x, y),
        PhysicalSize::new(width, height),
        saved.maximized,
    )
}
pub fn target(
    saved: Option<&Placement>,
    monitor: &Monitor,
) -> (PhysicalPosition<i32>, PhysicalSize<u32>, bool) {
    fit(
        saved,
        &crate::display::identity(monitor),
        monitor.work_area().position,
        monitor.work_area().size,
        monitor.scale_factor(),
    )
}

/// Sample after user changes and before closing. Programmatic startup/fullscreen is not recorded.
pub fn record(window: &Window) {
    let (generation, previous) = {
        let state = window.state::<WindowPlacement>();
        let Ok(state) = state.0.lock() else {
            return;
        };
        if state.applying {
            return;
        }
        let Some(previous) = state.observed.clone() else {
            return;
        };
        (state.generation, previous)
    };
    if window.is_fullscreen().unwrap_or(true) || window.is_minimized().unwrap_or(true) {
        return;
    }
    let maximized = window.is_maximized().unwrap_or(false);
    let candidate = if maximized {
        Placement {
            maximized: true,
            ..previous.clone()
        }
    } else {
        let (Ok(Some(monitor)), Ok(position), Ok(size)) = (
            window.current_monitor(),
            window.outer_position(),
            window.inner_size(),
        ) else {
            return;
        };
        placement(&monitor, position, size, false)
    };
    if !candidate.valid() || candidate == previous {
        return;
    }
    let state = window.state::<WindowPlacement>();
    let Ok(mut state) = state.0.lock() else {
        return;
    };
    if state.applying || state.generation != generation {
        return;
    }
    if let Some(path) = &state.path {
        let Ok(bytes) = serde_json::to_vec_pretty(&candidate) else {
            return;
        };
        if crate::storage::atomic_write(path, &bytes).is_err() {
            return;
        }
    }
    state.saved = Some(candidate.clone());
    state.observed = Some(candidate);
}

#[cfg(test)]
mod tests {
    use super::*;
    fn sample() -> Placement {
        Placement {
            version: 1,
            monitor: "screen".into(),
            x: 200,
            y: 100,
            width: 1200,
            height: 700,
            scale: 1.0,
            origin_x: 0,
            origin_y: 0,
            maximized: false,
        }
    }
    #[test]
    fn first_run_is_smaller_than_full_hd_and_stays_16_by_9() {
        assert_eq!(
            default_size(PhysicalSize::new(1920, 1040), 1.0),
            PhysicalSize::new(1600, 900)
        );
        for (w, h, scale) in [
            (1280, 680, 1.0),
            (1920, 1040, 1.5),
            (3840, 2080, 2.0),
            (1080, 1880, 1.0),
        ] {
            let size = default_size(PhysicalSize::new(w, h), scale);
            assert_eq!(size.width * 9, size.height * 16);
            assert!(size.width < w && size.height < h);
        }
    }
    #[test]
    fn manual_geometry_survives_and_adapts_to_monitor_and_dpi_changes() {
        let saved = sample();
        let (pos, size, _) = fit(
            Some(&saved),
            "screen",
            PhysicalPosition::new(0, 0),
            PhysicalSize::new(1920, 1040),
            1.0,
        );
        assert_eq!(pos, PhysicalPosition::new(200, 100));
        assert_eq!(size, PhysicalSize::new(1200, 700));
        let (pos, size, _) = fit(
            Some(&saved),
            "screen",
            PhysicalPosition::new(-3840, 0),
            PhysicalSize::new(3840, 2080),
            2.0,
        );
        assert_eq!(pos, PhysicalPosition::new(-3440, 200));
        assert_eq!(size, PhysicalSize::new(2400, 1400));
        let (pos, size, _) = fit(
            Some(&saved),
            "replacement",
            PhysicalPosition::new(0, 0),
            PhysicalSize::new(1024, 700),
            1.0,
        );
        assert!(
            pos.x >= 0
                && pos.y >= 0
                && pos.x as u32 + size.width <= 1024
                && pos.y as u32 + size.height <= 700
        );
    }
}
