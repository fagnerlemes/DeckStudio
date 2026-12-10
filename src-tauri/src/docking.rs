//! Hide the main window without resizing it. The return surface is a separate local window.
#[derive(Clone, Copy)]
struct Rect {
    x: i32,
    y: i32,
    w: i32,
    h: i32,
}
use std::sync::{
    atomic::{AtomicBool, AtomicU64, Ordering},
    Mutex,
};
use tauri::{Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindowBuilder};
#[derive(Default)]
pub struct Docking {
    busy: AtomicBool,
    restore_requested: AtomicBool,
    docked: Mutex<Option<Docked>>,
    reveal_generation: AtomicU64,
    #[cfg(debug_assertions)]
    test_near: Mutex<Option<bool>>,
}
struct Docked {
    rect: Rect,
    target: Rect,
}
#[cfg(debug_assertions)]
#[tauri::command]
pub async fn docking_diagnostics(
    app: tauri::AppHandle,
    toggle_for_test: Option<bool>,
    near_for_test: Option<bool>,
) -> Result<serde_json::Value, String> {
    if near_for_test.is_some() && std::env::var_os("DECK_STUDIO_TEST_DATA_DIR").is_some() {
        *app.state::<Docking>()
            .test_near
            .lock()
            .map_err(|e| e.to_string())? = near_for_test;
    }
    if toggle_for_test == Some(true) {
        let handle = app.clone();
        tauri::async_runtime::spawn_blocking(move || toggle(&handle))
            .await
            .map_err(|e| e.to_string())??;
    }
    let state = app.state::<Docking>();
    let d = state.docked.lock().unwrap();
    Ok(
        serde_json::json!({"docked":d.is_some(),"snapshot":false,"busy":state.busy.load(Ordering::Acquire),"covered":app.get_window("main").is_some_and(|w| covered(&w)),"coveringWindow":app.get_window("main").and_then(|w| covering_window(&w))}),
    )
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
fn covered(main: &tauri::Window) -> bool {
    covering_window(main).is_some()
}
// The frame the user sees. GetWindowRect also counts the invisible resize border, which a
// maximized window pushes into the neighbouring monitor.
unsafe fn visible_rect(
    hwnd: windows::Win32::Foundation::HWND,
) -> Option<windows::Win32::Foundation::RECT> {
    use windows::Win32::{
        Foundation::RECT,
        Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS},
        UI::WindowsAndMessaging::GetWindowRect,
    };
    let mut rect = RECT::default();
    if DwmGetWindowAttribute(
        hwnd,
        DWMWA_EXTENDED_FRAME_BOUNDS,
        &mut rect as *mut _ as _,
        std::mem::size_of::<RECT>() as u32,
    )
    .is_ok()
    {
        return Some(rect);
    }
    GetWindowRect(hwnd, &mut rect).is_ok().then_some(rect)
}
fn overlaps(a: &windows::Win32::Foundation::RECT, b: &windows::Win32::Foundation::RECT) -> bool {
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}
// Tool windows and click-through overlays (other apps' transparent layers) never hide the Deck.
fn can_cover(ex_style: isize) -> bool {
    use windows::Win32::UI::WindowsAndMessaging::{
        WS_EX_LAYERED, WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT,
    };
    let click_through = (WS_EX_LAYERED.0 | WS_EX_TRANSPARENT.0) as isize;
    ex_style & WS_EX_TOOLWINDOW.0 as isize == 0 && ex_style & click_through != click_through
}
fn covering_window(main: &tauri::Window) -> Option<String> {
    use windows::Win32::{
        Foundation::HWND,
        Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED},
        UI::WindowsAndMessaging::*,
    };
    let Ok(hwnd) = main.hwnd() else {
        return None;
    };
    unsafe {
        let hwnd = HWND(hwnd.0);
        let deck = visible_rect(hwnd)?;
        let mut next = GetWindow(hwnd, GW_HWNDPREV).unwrap_or_default();
        while !next.is_invalid() {
            let mut cloaked = 0u32;
            let _ = DwmGetWindowAttribute(next, DWMWA_CLOAKED, &mut cloaked as *mut _ as _, 4);
            // Owned dialogs are part of the Deck. Other-monitor activity alone is not occlusion.
            if IsWindowVisible(next).as_bool()
                && !IsIconic(next).as_bool()
                && cloaked == 0
                && GetAncestor(next, GA_ROOTOWNER) != hwnd
                && can_cover(GetWindowLongPtrW(next, GWL_EXSTYLE))
            {
                if let Some(rect) = visible_rect(next).filter(|r| overlaps(r, &deck)) {
                    let mut title = [0u16; 512];
                    let count = GetWindowTextW(next, &mut title).max(0) as usize;
                    return Some(format!(
                        "{} {:?}",
                        String::from_utf16_lossy(&title[..count]),
                        rect
                    ));
                }
            }
            next = GetWindow(next, GW_HWNDPREV).unwrap_or_default();
        }
        None
    }
}
pub fn toggle(app: &tauri::AppHandle) -> Result<(), String> {
    let main = app.get_window("main").ok_or("Janela indisponível")?;
    if is_docked(app)
        || !main.is_visible().unwrap_or(false)
        || main.is_minimized().unwrap_or(false)
        || covered(&main)
    {
        return restore_immediate(app);
    }
    collapse(app)
}
#[tauri::command]
pub fn docking_preferences(app: tauri::AppHandle) -> crate::model::Motion {
    preferences(&app)
}
fn preferences(app: &tauri::AppHandle) -> crate::model::Motion {
    app.state::<crate::AppState>()
        .0
        .lock()
        .ok()
        .and_then(|s| {
            s.as_ref()
                .ok()
                .and_then(|s| s.config.as_ref())
                .and_then(|c| c.lifecycle.motion.clone())
        })
        .unwrap_or_default()
}
fn target(app: &tauri::AppHandle) -> Result<Rect, String> {
    let main = app.get_window("main").ok_or("Janela indisponível")?;
    let monitor = main
        .current_monitor()
        .map_err(|e| e.to_string())?
        .or(main.primary_monitor().map_err(|e| e.to_string())?)
        .ok_or("Monitor indisponível")?;
    let area = monitor.work_area();
    let prefs = preferences(app);
    let scale = monitor.scale_factor() * prefs.tab_size as f64 / 100.0;
    let width = (38.0 * scale).round() as i32;
    let height = ((112.0 * scale).round() as i32).min(area.size.height as i32);
    Ok(Rect {
        x: area.position.x,
        y: area.position.y
            + ((area.size.height as i32 - height) as f64 * prefs.tab_position as f64 / 100.0)
                .round() as i32,
        w: width,
        h: height,
    })
}
fn place_tab(app: &tauri::AppHandle, r: Rect) -> Result<(), String> {
    let tab = app
        .get_webview_window("return-tab")
        .ok_or("Lingueta indisponível")?;
    let opacity = preferences(app).tab_opacity as f64 / 100.0;
    let (send, receive) = std::sync::mpsc::sync_channel(1);
    app.run_on_main_thread(move || {
        // Resolve WM_DPICHANGED on the UI thread before applying final physical dimensions.
        let result = (|| {
            tab.set_position(PhysicalPosition::new(r.x, r.y))
                .map_err(|e| e.to_string())?;
            tab.set_size(PhysicalSize::new((r.w * 8 / 38).max(8) as u32, r.h as u32))
                .map_err(|e| e.to_string())?;
            let _ = tab.eval(format!(
                "document.documentElement.style.setProperty('--tab-opacity','{opacity}')"
            ));
            tab.show().map_err(|e| e.to_string())
        })();
        let _ = send.send(result);
    })
    .map_err(|e| e.to_string())?;
    receive
        .recv_timeout(std::time::Duration::from_secs(5))
        .map_err(|e| e.to_string())?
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
pub async fn collapse_deck(app: tauri::AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || collapse(&app))
        .await
        .map_err(|e| e.to_string())?
}
fn collapse(app: &tauri::AppHandle) -> Result<(), String> {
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
    crate::window_placement::record(&main);
    main.hide().map_err(|e| e.to_string())?;
    *state.docked.lock().map_err(|e| e.to_string())? = Some(Docked { rect, target });
    follow_pointer(app);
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
    restore_immediate(app)
}
fn restore_immediate(app: &tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<Docking>();
    if state.busy.swap(true, Ordering::AcqRel) {
        state.restore_requested.store(true, Ordering::Release);
        return Ok(());
    }
    let _busy = Busy(&state.busy);
    state.reveal_generation.fetch_add(1, Ordering::AcqRel);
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
        if !reachable {
            crate::display::apply(&main, None, main.is_fullscreen().unwrap_or(false))?;
        }
    }
    main.show().map_err(|e| e.to_string())?;
    main.unminimize().map_err(|e| e.to_string())?;
    crate::game_mode::leave(&main)?;
    main.set_focus().map_err(|e| e.to_string())?;
    if let Some(tab) = app.get_window("return-tab") {
        let _ = tab.hide();
    }
    state.restore_requested.store(false, Ordering::Release);
    Ok(())
}

fn follow_pointer(app: &tauri::AppHandle) {
    use std::time::{Duration, Instant};
    use windows::Win32::{Foundation::POINT, UI::WindowsAndMessaging::GetCursorPos};
    let generation = app
        .state::<Docking>()
        .reveal_generation
        .fetch_add(1, Ordering::AcqRel)
        + 1;
    let app = app.clone();
    std::thread::spawn(move || {
        let mut dwell = crate::tab_reveal::Dwell::default();
        let mut width = 0.0f64;
        let mut last_width = 0;
        loop {
            let state = app.state::<Docking>();
            if state.reveal_generation.load(Ordering::Acquire) != generation {
                break;
            }
            let Some(r) = state
                .docked
                .lock()
                .ok()
                .and_then(|d| d.as_ref().map(|d| d.target))
            else {
                break;
            };
            let mut p = POINT::default();
            // Read proximity only. Never capture, warp, or hook input on another app.
            let valid = unsafe { GetCursorPos(&mut p).is_ok() };
            let near = valid && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
            #[cfg(debug_assertions)]
            let near = state.test_near.lock().ok().and_then(|v| *v).unwrap_or(near);
            let expanded = dwell.update(near, Instant::now());
            let small = (r.w * 8 / 38).max(8);
            let desired = if expanded { r.w } else { small };
            if width == 0.0 {
                width = small as f64;
            }
            let motion = preferences(&app).level != "off" && motion_enabled();
            width = if motion {
                width + (desired as f64 - width) * 0.38
            } else {
                desired as f64
            };
            if (width - desired as f64).abs() < 0.8 {
                width = desired as f64;
            }
            let w = width.round() as i32;
            if w != last_width {
                last_width = w;
                let handle = app.clone();
                let _ = app.run_on_main_thread(move || {
                    let state = handle.state::<Docking>();
                    if state.reveal_generation.load(Ordering::Acquire) != generation
                        || state.docked.lock().is_ok_and(|d| d.is_none())
                    {
                        return;
                    }
                    if let Some(tab) = handle.get_webview_window("return-tab") {
                        let _ = tab.set_size(PhysicalSize::new(w as u32, r.h as u32));
                    }
                });
            }
            std::thread::sleep(Duration::from_millis(if w == desired { 50 } else { 16 }));
        }
    });
}

fn motion_enabled() -> bool {
    use windows::Win32::UI::WindowsAndMessaging::*;
    unsafe {
        let mut enabled = windows::core::BOOL(1);
        let _ = SystemParametersInfoW(
            SPI_GETCLIENTAREAANIMATION,
            0,
            Some((&mut enabled as *mut windows::core::BOOL).cast()),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        );
        enabled.as_bool()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::Win32::Foundation::RECT;
    fn rect(left: i32, top: i32, right: i32, bottom: i32) -> RECT {
        RECT { left, top, right, bottom }
    }
    // Measured on 09/12/2026: the Nova overlay kept Ctrl+Alt+D from collapsing the Deck.
    #[test]
    fn overlay_on_the_neighbouring_monitor_does_not_cover_the_deck() {
        let overlay = rect(0, 0, 1920, 1079);
        assert!(overlaps(&overlay, &rect(-922, 1064, 2950, 3256)));
        assert!(!overlaps(&overlay, &rect(-906, 1080, 2934, 3240)));
    }
    #[test]
    fn click_through_overlays_and_tool_windows_never_cover() {
        assert!(!can_cover(0x280028));
        assert!(!can_cover(0x88));
    }
    #[test]
    fn ordinary_and_topmost_windows_still_cover() {
        // Claude (layered but clickable), a plain topmost window, and transparent alone.
        for style in [0x280100, 0x8, 0x20, 0] {
            assert!(can_cover(style), "{style:x}");
        }
        assert!(overlaps(&rect(0, 2000, 100, 2100), &rect(-906, 1080, 2934, 3240)));
    }
}
