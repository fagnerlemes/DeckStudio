//! Cooperate with the external patch without treating it as a tray close.
use std::sync::{
    atomic::{AtomicBool, Ordering},
    OnceLock,
};
use tauri::Manager;
use windows_sys::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    UI::{
        Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass},
        WindowsAndMessaging::{
            RegisterWindowMessageW, ENDSESSION_CLOSEAPP, WM_NCDESTROY, WM_QUERYENDSESSION,
        },
    },
};

static BLOCKED: AtomicBool = AtomicBool::new(true);
static MESSAGE: OnceLock<u32> = OnceLock::new();
const SUBCLASS: usize = 0x44535047;

#[tauri::command]
pub fn set_update_blocked(blocked: bool) {
    BLOCKED.store(blocked, Ordering::Relaxed);
}

unsafe extern "system" fn callback(
    hwnd: HWND,
    msg: u32,
    w: WPARAM,
    l: LPARAM,
    _: usize,
    data: usize,
) -> LRESULT {
    if MESSAGE.get() == Some(&msg) {
        return if BLOCKED.load(Ordering::Relaxed) || crate::file_menu::is_open() {
            2
        } else {
            1
        };
    }
    if msg == WM_QUERYENDSESSION && l as u32 & ENDSESSION_CLOSEAPP != 0 {
        if BLOCKED.load(Ordering::Relaxed) || crate::file_menu::is_open() {
            return 0;
        }
        crate::window_placement::record(&*(data as *const tauri::Window));
    }
    if msg == WM_NCDESTROY {
        RemoveWindowSubclass(hwnd, Some(callback), SUBCLASS);
        drop(Box::from_raw(data as *mut tauri::Window));
    }
    DefSubclassProc(hwnd, msg, w, l)
}

pub fn setup(app: &tauri::AppHandle) -> Result<(), String> {
    let window = app
        .get_window("main")
        .ok_or("Janela principal indisponível")?;
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0;
    let name: Vec<u16> = "DeckStudio.UpdateGuard.v1\0".encode_utf16().collect();
    let message = unsafe { RegisterWindowMessageW(name.as_ptr()) };
    if message == 0 {
        return Err("Não foi possível preparar a atualização segura".into());
    }
    let _ = MESSAGE.set(message);
    let data = Box::into_raw(Box::new(window));
    if unsafe { SetWindowSubclass(hwnd, Some(callback), SUBCLASS, data as usize) } == 0 {
        unsafe {
            drop(Box::from_raw(data));
        }
        return Err("Não foi possível proteger a edição durante atualizações".into());
    }
    Ok(())
}
