//! A thread owns the global hotkey and changes registrations transactionally.
use std::sync::{
    atomic::{AtomicU64, Ordering},
    mpsc, Mutex,
};
use std::time::Duration;
use tauri::Manager;
use windows::Win32::UI::{Input::KeyboardAndMouse::*, WindowsAndMessaging::*};

pub const DEFAULT: &str = "Ctrl+Alt+D";
pub fn default_shortcut() -> String {
    DEFAULT.into()
}
pub fn parse(value: &str) -> Result<Option<(HOT_KEY_MODIFIERS, u32)>, String> {
    if value.is_empty() {
        return Ok(None);
    }
    let parts: Vec<_> = value.split('+').collect();
    let Some(key) = parts.last() else {
        return Err("Atalho inválido.".into());
    };
    let mut modifiers = 0;
    for part in &parts[..parts.len() - 1] {
        let bit = match *part {
            "Ctrl" => MOD_CONTROL.0,
            "Alt" => MOD_ALT.0,
            "Shift" => MOD_SHIFT.0,
            "Win" => MOD_WIN.0,
            _ => return Err("Modificador de atalho inválido.".into()),
        };
        if modifiers & bit != 0 {
            return Err("Modificador repetido.".into());
        }
        modifiers |= bit;
    }
    if modifiers & (MOD_CONTROL.0 | MOD_ALT.0 | MOD_WIN.0) == 0 {
        return Err("Use Ctrl, Alt ou Win junto da tecla.".into());
    }
    let vk = if key.len() == 1
        && key.as_bytes()[0].is_ascii_alphanumeric()
        && !key.as_bytes()[0].is_ascii_lowercase()
    {
        key.as_bytes()[0] as u32
    } else if let Some(n) = key
        .strip_prefix('F')
        .and_then(|s| s.parse::<u32>().ok())
        .filter(|n| (1..=11).contains(n))
    {
        0x70 + n - 1
    } else {
        return Err("Use uma letra, número ou F1 a F11.".into());
    };
    Ok(Some((HOT_KEY_MODIFIERS(modifiers | MOD_NOREPEAT.0), vk)))
}
struct Change(String, mpsc::SyncSender<Result<(), String>>);
pub struct Shortcuts {
    sender: mpsc::Sender<Change>,
    status: Mutex<Option<String>>,
    capture_until: AtomicU64,
}
fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
#[tauri::command]
pub fn shortcut_capture(app: tauri::AppHandle, active: bool) {
    app.state::<Shortcuts>().capture_until.store(
        now_ms() + if active { 300_000 } else { 500 },
        Ordering::Release,
    );
}
pub fn configure(app: &tauri::AppHandle, value: &str) -> Result<(), String> {
    parse(value)?;
    let state = app.state::<Shortcuts>();
    let (tx, rx) = mpsc::sync_channel(1);
    state
        .sender
        .send(Change(value.into(), tx))
        .map_err(|_| "Atalhos indisponíveis.")?;
    let result = rx
        .recv_timeout(Duration::from_secs(3))
        .map_err(|_| "O Windows demorou a registrar o atalho.")?;
    *state.status.lock().map_err(|e| e.to_string())? = result.as_ref().err().cloned();
    result
}
#[tauri::command]
pub fn shortcut_status(app: tauri::AppHandle) -> Option<String> {
    app.state::<Shortcuts>()
        .status
        .lock()
        .ok()
        .and_then(|s| s.clone())
}
pub fn start(app: &tauri::AppHandle, initial: &str) {
    let (tx, rx) = mpsc::channel::<Change>();
    app.manage(Shortcuts {
        sender: tx,
        status: Mutex::new(None),
        capture_until: AtomicU64::new(0),
    });
    let handle = app.clone();
    std::thread::spawn(move || {
        let mut active: Option<(String, i32)> = None;
        let mut msg = MSG::default();
        loop {
            while let Ok(Change(value, reply)) = rx.try_recv() {
                let result = (|| {
                    if active.as_ref().is_some_and(|a| a.0 == value) {
                        return Ok(());
                    }
                    let next = parse(&value)?;
                    let id = if active.as_ref().is_some_and(|a| a.1 == 701) {
                        702
                    } else {
                        701
                    };
                    if let Some((mods, key)) = next {
                        unsafe { RegisterHotKey(None, id, mods, key) }.map_err(|_| format!("O atalho {} está ocupado ou reservado pelo Windows. Escolha outra combinação.",value.replace('+'," + ")))?;
                    }
                    if let Some((_, old_id)) = active.take() {
                        let _ = unsafe { UnregisterHotKey(None, old_id) };
                    }
                    active = next.map(|_| (value, id));
                    Ok(())
                })();
                let _ = reply.send(result);
            }
            while unsafe { PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() } {
                if msg.message == WM_HOTKEY
                    && active
                        .as_ref()
                        .is_some_and(|a| a.1 as usize == msg.wParam.0)
                {
                    if handle
                        .state::<Shortcuts>()
                        .capture_until
                        .load(Ordering::Acquire)
                        > now_ms()
                    {
                        continue;
                    }
                    let app = handle.clone();
                    tauri::async_runtime::spawn_blocking(move || {
                        let _ = crate::docking::toggle(&app);
                    });
                }
            }
            if handle.get_window("main").is_none() {
                break;
            }
            std::thread::sleep(Duration::from_millis(20));
        }
        if let Some((_, id)) = active {
            let _ = unsafe { UnregisterHotKey(None, id) };
        }
    });
    let _ = configure(app, initial);
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn supported_combinations_and_disabled() {
        assert!(parse(DEFAULT).unwrap().is_some());
        assert!(parse("Win+Alt+D").is_ok());
        assert!(parse("Ctrl+F11").is_ok());
        assert!(parse("").unwrap().is_none());
        for invalid in [
            "D",
            "Shift+D",
            "Ctrl+Ctrl+D",
            "Ctrl+F12",
            "Alt+Delete",
            "Ctrl+foo",
            "Ctrl+d",
        ] {
            assert!(parse(invalid).is_err(), "{invalid}");
        }
    }
}
