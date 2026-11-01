//! Hide the main window without resizing it. The return surface is a separate local window.
use crate::dock_animation::{Frame, Rect};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};
use tauri::{Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};
#[derive(Default)]
pub struct Docking {
    busy: AtomicBool,
    restore_requested: AtomicBool,
    docked: Mutex<Option<Docked>>,
}
struct Docked {
    frame: Option<Frame>,
    rect: Rect,
    target: Rect,
    animate: bool,
}
#[cfg(debug_assertions)]
#[tauri::command]
pub fn docking_diagnostics(app: tauri::AppHandle) -> serde_json::Value {
    let state = app.state::<Docking>();
    let d = state.docked.lock().unwrap();
    serde_json::json!({"docked":d.is_some(),"snapshot":d.as_ref().is_some_and(|d|d.frame.is_some()),"busy":state.busy.load(Ordering::Acquire)})
}
struct Busy<'a>(&'a AtomicBool);
impl Drop for Busy<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}
pub fn is_docked(app: &tauri::AppHandle) -> bool {
    app.try_state::<Docking>().is_some_and(|s| {
        s.busy.load(Ordering::Acquire) || s.docked.lock().is_ok_and(|v| v.is_some())
    })
}
pub fn toggle(app: &tauri::AppHandle) -> Result<(), String> {
    let main = app.get_window("main").ok_or("Janela indisponível")?;
    if is_docked(app) || !main.is_visible().unwrap_or(false) || main.is_minimized().unwrap_or(false)
    {
        return restore(app);
    }
    // Keyboard actions are immediate; the click/touch button retains its animation preference.
    collapse(app, false)
}
fn target(app: &tauri::AppHandle) -> Result<Rect, String> {
    let main = app.get_window("main").ok_or("Janela indisponível")?;
    let monitor = main
        .current_monitor()
        .map_err(|e| e.to_string())?
        .or(main.primary_monitor().map_err(|e| e.to_string())?)
        .ok_or("Monitor indisponível")?;
    let area = monitor.work_area();
    let width = (38.0 * monitor.scale_factor()).round() as i32;
    let height = (112.0 * monitor.scale_factor()).round() as i32;
    Ok(Rect {
        x: area.position.x,
        y: area.position.y + (area.size.height as i32 - height) / 2,
        w: width,
        h: height,
    })
}
fn place_tab(app: &tauri::AppHandle, r: Rect) -> Result<(), String> {
    let tab = app
        .get_webview_window("return-tab")
        .ok_or("Lingueta indisponível")?;
    tab.set_size(PhysicalSize::new(r.w as u32, r.h as u32))
        .map_err(|e| e.to_string())?;
    tab.set_position(PhysicalPosition::new(r.x, r.y))
        .map_err(|e| e.to_string())?;
    tab.show().map_err(|e| e.to_string())
}
pub fn reposition(app: &tauri::AppHandle) {
    if !is_docked(app) {
        return;
    }
    if let Ok(r) = target(app) {
        if let Ok(mut state) = app.state::<Docking>().docked.lock() {
            if let Some(d) = state.as_mut() {
                d.target = r;
            }
        }
        let _ = place_tab(app, r);
    }
}
#[tauri::command]
pub async fn collapse_deck(app: tauri::AppHandle, animate: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || collapse(&app, animate))
        .await
        .map_err(|e| e.to_string())?
}
fn collapse(app: &tauri::AppHandle, animate: bool) -> Result<(), String> {
    let state = app.state::<Docking>();
    if state.busy.swap(true, Ordering::AcqRel) {
        return Ok(());
    }
    let _busy = Busy(&state.busy);
    if state.docked.lock().map_err(|e| e.to_string())?.is_some() {
        return Ok(());
    }
    let main = app.get_window("main").ok_or("Janela indisponível")?;
    if app.get_webview_window("return-tab").is_none() {
        WebviewWindowBuilder::new(
            app,
            "return-tab",
            WebviewUrl::App("index.html#return-tab".into()),
        )
        .title("Restaurar Deck Studio")
        .inner_size(38.0, 112.0)
        .decorations(false)
        .transparent(true)
        .resizable(false)
        .skip_taskbar(true)
        .always_on_top(true)
        .focused(false)
        .visible(false)
        .shadow(false)
        .additional_browser_args(crate::browser::WEBVIEW_ARGUMENTS)
        .build()
        .map_err(|e| e.to_string())?;
    }
    let target = target(app)?;
    // The return window must exist and be visible before hiding the only other access surface.
    place_tab(app, target)?;
    let pos = main.outer_position().map_err(|e| e.to_string())?;
    let size = main.outer_size().map_err(|e| e.to_string())?;
    let rect = Rect {
        x: pos.x,
        y: pos.y,
        w: size.width as i32,
        h: size.height as i32,
    };
    let animate = animate && crate::dock_animation::motion_enabled();
    let frame = if animate {
        crate::dock_animation::capture(&main, rect).ok()
    } else {
        None
    };
    crate::window_placement::record(&main);
    main.hide().map_err(|e| e.to_string())?;
    if let Some(frame) = &frame {
        let _ = crate::dock_animation::play(frame, rect, target);
    }
    *state.docked.lock().map_err(|e| e.to_string())? = Some(Docked {
        frame,
        rect,
        target,
        animate,
    });
    drop(_busy);
    if state.restore_requested.swap(false, Ordering::AcqRel) {
        restore(app)?;
    }
    Ok(())
}
#[tauri::command]
pub async fn restore_deck(app: tauri::AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || restore(&app))
        .await
        .map_err(|e| e.to_string())?
}
pub fn restore(app: &tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<Docking>();
    if state.busy.swap(true, Ordering::AcqRel) {
        state.restore_requested.store(true, Ordering::Release);
        return Ok(());
    }
    let _busy = Busy(&state.busy);
    let d = state.docked.lock().map_err(|e| e.to_string())?.take();
    let main = app.get_window("main").ok_or("Janela indisponível")?;
    if let Some(d) = d {
        // A disconnected monitor must not strand the app; do not animate to an obsolete location.
        let monitors = main.available_monitors().unwrap_or_default();
        let reachable = monitors.iter().any(|m| {
            let a = m.work_area();
            d.rect.x < a.position.x + a.size.width as i32
                && d.rect.x + d.rect.w > a.position.x
                && d.rect.y < a.position.y + a.size.height as i32
                && d.rect.y + d.rect.h > a.position.y
        });
        if reachable && d.animate && crate::dock_animation::motion_enabled() {
            if let Some(frame) = &d.frame {
                let _ = crate::dock_animation::play(frame, d.target, d.rect);
            }
        }
        if !reachable {
            crate::display::apply(&main, None, main.is_fullscreen().unwrap_or(false))?;
        }
    }
    main.show().map_err(|e| e.to_string())?;
    main.unminimize().map_err(|e| e.to_string())?;
    main.set_focus().map_err(|e| e.to_string())?;
    if let Some(tab) = app.get_window("return-tab") {
        let _ = tab.hide();
    }
    state.restore_requested.store(false, Ordering::Release);
    Ok(())
}
