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
    host: Option<std::path::PathBuf>,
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
    if let Some(host) = &state.host {
        let result = configure_host(host, value);
        *state.status.lock().map_err(|e| e.to_string())? = result.as_ref().err().cloned();
        return result;
    }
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
fn configure_host(host: &std::path::Path, value: &str) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    let mut command = std::process::Command::new(host);
    command.args(["--set", value]).creation_flags(0x08000000);
    #[cfg(debug_assertions)]
    if let Some(root) = std::env::var_os("DECK_STUDIO_TEST_SHORTCUT_ROOT") {
        command.arg("--test-root").arg(root);
    }
    let mut child = command
        .spawn()
        .map_err(|e| format!("Não foi possível iniciar o auxiliar de teclado: {e}"))?;
    let deadline = std::time::Instant::now() + Duration::from_secs(7);
    loop {
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            return match status.code() {
                Some(0) => Ok(()),
                Some(2) => Err(format!("O atalho {} está ocupado ou reservado pelo Windows. Escolha outra combinação.", value.replace('+', " + "))),
                Some(4) => Err("Combinação de teclas inválida.".into()),
                _ => Err("Não foi possível salvar ou ativar o atalho. Tente novamente nas Configurações.".into()),
            };
        }
        if std::time::Instant::now() >= deadline {
            let _ = child.kill();
            return Err("O auxiliar de teclado não respondeu.".into());
        }
        std::thread::sleep(Duration::from_millis(25));
    }
}
pub fn activate(app: &tauri::AppHandle) {
    if app
        .try_state::<Shortcuts>()
        .is_some_and(|s| s.capture_until.load(Ordering::Acquire) > now_ms())
    {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(error) = crate::docking::toggle(&app) {
            if let Ok(mut status) = app.state::<Shortcuts>().status.lock() {
                *status = Some(format!(
                    "Não foi possível recolher/restaurar o Deck: {error}"
                ));
            }
        }
    });
}
pub fn needs_repair(app: &tauri::AppHandle) -> bool {
    app.state::<Shortcuts>()
        .status
        .lock()
        .is_ok_and(|s| s.is_some())
}
#[tauri::command]
pub async fn shortcut_status(app: tauri::AppHandle) -> Option<String> {
    let handle = app.clone();
    // A cached successful registration does not prove the external listener is
    // still running. Probe outside the UI thread when Settings is opened.
    let _ = tauri::async_runtime::spawn_blocking(move || {
        use std::os::windows::process::CommandExt;
        let state = handle.state::<Shortcuts>();
        let Some(host) = &state.host else { return; };
        let enabled = handle.state::<crate::AppState>().0.lock().ok()
            .and_then(|s| s.as_ref().ok().and_then(|s| s.config.as_ref()).map(|c| !c.dock_shortcut.is_empty())).unwrap_or(false);
        if !enabled { return; }
        let mut command = std::process::Command::new(host);
        command.arg("--status").creation_flags(0x08000000);
        #[cfg(debug_assertions)]
        if let Some(root) = std::env::var_os("DECK_STUDIO_TEST_SHORTCUT_ROOT") { command.arg("--test-root").arg(root); }
        let healthy = (|| -> Option<bool> {
            let mut child = command.spawn().ok()?;
            let deadline = std::time::Instant::now() + Duration::from_secs(3);
            loop {
                if let Some(exit) = child.try_wait().ok()? { return Some(exit.success()); }
                if std::time::Instant::now() >= deadline { let _ = child.kill(); return Some(false); }
                std::thread::sleep(Duration::from_millis(25));
            }
        })().unwrap_or(false);
        if !healthy {
            if let Ok(mut status) = state.status.lock() {
                *status = Some("O auxiliar do atalho não está ativo. Aplicar configurações tenta reativá-lo, mantendo a combinação escolhida.".into());
            }
        }
    }).await;
    app.state::<Shortcuts>()
        .status
        .lock()
        .ok()
        .and_then(|s| s.clone())
}
pub fn start(app: &tauri::AppHandle, initial: &str) {
    let (tx, rx) = mpsc::channel::<Change>();
    let host = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|p| p.join("DeckShortcut.exe")))
        .filter(|p| p.is_file());
    #[cfg(debug_assertions)]
    let host = if std::env::var_os("DECK_STUDIO_TEST_DATA_DIR").is_some()
        && std::env::var_os("DECK_STUDIO_TEST_SHORTCUT_ROOT").is_none()
    {
        None
    } else {
        host
    };
    let external = host.is_some();
    app.manage(Shortcuts {
        sender: tx,
        status: Mutex::new(None),
        capture_until: AtomicU64::new(0),
        host,
    });
    if external {
        let _ = configure(app, initial);
        return;
    }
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
