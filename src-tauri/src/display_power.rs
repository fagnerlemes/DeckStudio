//! Display standby only: no change to the power plan, session or input devices.
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

static PENDING: AtomicBool = AtomicBool::new(false);

struct Pending<'a>(&'a AtomicBool);
impl Drop for Pending<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

fn request(
    pending: &AtomicBool,
    delay: Duration,
    send: impl FnOnce() -> Result<(), String>,
) -> Result<(), String> {
    if pending.swap(true, Ordering::AcqRel) {
        return Err("Já existe uma solicitação para apagar as telas.".into());
    }
    let _pending = Pending(pending);
    // Let the activating click/key finish before Windows enters display standby.
    std::thread::sleep(delay);
    send()
}

#[tauri::command]
pub async fn turn_off_displays(window: tauri::Window) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Ação disponível somente no painel principal.".into());
    }
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
    tauri::async_runtime::spawn_blocking(move || {
        request(&PENDING, Duration::from_millis(1000), || {
            send_power_request(hwnd)
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

fn send_power_request(hwnd: usize) -> Result<(), String> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        IsWindow, SendMessageTimeoutW, SC_MONITORPOWER, SMTO_ABORTIFHUNG, SMTO_ERRORONEXIT,
        WM_SYSCOMMAND,
    };
    let hwnd = hwnd as windows_sys::Win32::Foundation::HWND;
    // Use our own window's default system-command handler. Broadcasting
    // to unrelated applications can multiply timeouts and repeat the request.
    if unsafe { IsWindow(hwnd) } == 0 {
        return Err("A janela do Deck já foi fechada.".into());
    }
    let sent = unsafe {
        SendMessageTimeoutW(
            hwnd,
            WM_SYSCOMMAND,
            SC_MONITORPOWER as usize,
            2,
            SMTO_ABORTIFHUNG | SMTO_ERRORONEXIT,
            2000,
            std::ptr::null_mut(),
        )
    };
    if sent == 0 {
        Err("O Windows não confirmou a solicitação para apagar as telas.".into())
    } else {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows_sys::Win32::{Foundation::*, UI::WindowsAndMessaging::*};
    static RECEIVED: AtomicBool = AtomicBool::new(false);

    unsafe extern "system" fn fixture(hwnd: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT {
        if msg == WM_SYSCOMMAND {
            RECEIVED.store(w == SC_MONITORPOWER as usize && l == 2, Ordering::Release);
            // Consume ALL system commands. Never forward standby to Windows in tests.
            return 0;
        }
        DefWindowProcW(hwnd, msg, w, l)
    }

    #[test]
    fn native_message_requests_standby_without_powering_off_real_monitors() {
        unsafe {
            let name: Vec<u16> = "DeckStudio.DisplayPower.Test\0".encode_utf16().collect();
            let class = WNDCLASSW {
                lpfnWndProc: Some(fixture),
                lpszClassName: name.as_ptr(),
                ..std::mem::zeroed()
            };
            assert_ne!(RegisterClassW(&class), 0);
            let hwnd = CreateWindowExW(
                0,
                name.as_ptr(),
                name.as_ptr(),
                0,
                0,
                0,
                0,
                0,
                HWND_MESSAGE,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null(),
            );
            assert!(!hwnd.is_null());
            let result = send_power_request(hwnd as usize);
            DestroyWindow(hwnd);
            UnregisterClassW(name.as_ptr(), std::ptr::null_mut());
            assert!(result.is_ok());
            assert!(RECEIVED.load(Ordering::Acquire));
            assert!(send_power_request(0).is_err());
        }
    }

    #[test]
    fn overlapping_request_is_rejected_and_failure_allows_retry() {
        let pending = AtomicBool::new(false);
        let result = request(&pending, Duration::ZERO, || {
            assert!(request(&pending, Duration::ZERO, || panic!("duplicate send")).is_err());
            Err("Windows refused".into())
        });
        assert!(result.is_err());
        assert!(request(&pending, Duration::ZERO, || Ok(())).is_ok());
        assert!(!pending.load(Ordering::Acquire));
    }
}
