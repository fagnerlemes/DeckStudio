//! Optional, session-only input mode. Never moves the cursor or reactivates a game.
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager};
use windows_sys::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    UI::{
        Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass},
        WindowsAndMessaging::*,
    },
};
static ENABLED: AtomicBool = AtomicBool::new(false);
static READY: AtomicBool = AtomicBool::new(false);
const SUBCLASS: usize = 0x4453474D;

unsafe extern "system" fn callback(
    hwnd: HWND,
    msg: u32,
    w: WPARAM,
    l: LPARAM,
    _: usize,
    _: usize,
) -> LRESULT {
    if ENABLED.load(Ordering::Acquire) {
        if msg == WM_MOUSEACTIVATE {
            return MA_NOACTIVATE as LRESULT;
        }
        if msg == WM_POINTERACTIVATE {
            return PA_NOACTIVATE as LRESULT;
        }
    }
    if msg == WM_NCDESTROY {
        ENABLED.store(false, Ordering::Release);
        READY.store(false, Ordering::Release);
        RemoveWindowSubclass(hwnd, Some(callback), SUBCLASS);
    }
    DefSubclassProc(hwnd, msg, w, l)
}

pub fn setup(app: &tauri::AppHandle) -> Result<(), String> {
    let window = app.get_window("main").ok_or("Janela indisponível")?;
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0;
    if unsafe { SetWindowSubclass(hwnd, Some(callback), SUBCLASS, 0) } == 0 {
        return Err("Não foi possível preparar o Modo jogo.".into());
    }
    READY.store(true, Ordering::Release);
    Ok(())
}

pub fn enabled() -> bool {
    ENABLED.load(Ordering::Acquire)
}

pub fn set(window: &tauri::Window, enabled: bool) -> Result<bool, String> {
    if window.label() != "main" || !READY.load(Ordering::Acquire) {
        return Err("Modo jogo indisponível nesta janela.".into());
    }
    window.set_focusable(!enabled).map_err(|e| e.to_string())?;
    ENABLED.store(enabled, Ordering::Release);
    let _ = window.emit("game-mode-changed", enabled);
    Ok(enabled)
}

pub fn leave(window: &tauri::Window) -> Result<(), String> {
    if enabled() {
        set(window, false)?;
    }
    Ok(())
}

#[tauri::command]
pub fn game_mode_state() -> bool {
    enabled()
}

#[tauri::command]
pub fn set_game_mode(window: tauri::Window, enabled: bool) -> Result<bool, String> {
    set(&window, enabled)?;
    if !enabled {
        window.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(enabled)
}

#[tauri::command]
pub fn leave_game_mode(window: tauri::Window) -> Result<(), String> {
    if enabled() {
        leave(&window)?;
        window.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(())
}
