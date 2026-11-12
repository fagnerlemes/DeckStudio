//! Debug-only, isolated experiment. Never included in the release application.
use windows_sys::Win32::UI::WindowsAndMessaging::*;

fn allowed() -> bool {
    std::env::var("DECK_STUDIO_INPUT_PROBE").as_deref() == Ok("1")
        && std::env::var_os("DECK_STUDIO_TEST_DATA_DIR").is_some()
}

#[tauri::command]
pub fn input_probe_mode(window: tauri::Window, no_activate: bool) -> Result<(), String> {
    if !allowed() || window.label() != "main" {
        return Err("Diagnóstico isolado indisponível".into());
    }
    crate::game_mode::set(&window, no_activate)?;
    Ok(())
}

#[tauri::command]
pub fn input_probe_state(
    window: tauri::Window,
    check_policy: Option<bool>,
) -> Result<serde_json::Value, String> {
    if !allowed() || window.label() != "main" {
        return Err("Diagnóstico isolado indisponível".into());
    }
    unsafe {
        let foreground = GetForegroundWindow();
        let mut pid = 0;
        let thread = GetWindowThreadProcessId(foreground, &mut pid);
        let mut gui = GUITHREADINFO {
            cbSize: std::mem::size_of::<GUITHREADINFO>() as u32,
            ..std::mem::zeroed()
        };
        let have_gui = GetGUIThreadInfo(thread, &mut gui) != 0;
        let mut cursor = std::mem::zeroed();
        let have_cursor = GetCursorPos(&mut cursor) != 0;
        let root = window.hwnd().map_err(|e| e.to_string())?.0;
        Ok(serde_json::json!({
            "noActivate": crate::game_mode::enabled(),
            "noActivateStyle": (GetWindowLongPtrW(root, GWL_EXSTYLE) as u32 & WS_EX_NOACTIVATE) != 0,
            // Query the actual subclass chain; these messages return a policy,
            // they do not synthesize a physical click or pointer down.
            "mouseActivationResponse": check_policy.unwrap_or(false).then(|| SendMessageW(root, WM_MOUSEACTIVATE, root as usize, 0)),
            "pointerActivationResponse": check_policy.unwrap_or(false).then(|| SendMessageW(root, WM_POINTERACTIVATE, 0, root as isize)),
            "deckForeground": foreground == root,
            "foreground": foreground as usize, "foregroundPid": pid,
            "focus": if have_gui { Some(gui.hwndFocus as usize) } else { None },
            "capture": if have_gui { Some(gui.hwndCapture as usize) } else { None },
            "cursor": if have_cursor { Some([cursor.x, cursor.y]) } else { None },
        }))
    }
}
