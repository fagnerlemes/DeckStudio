//! Isolated native window for application launch/restore regression tests.
//! WM_CLOSE hides it like a tray application; WM_APP + 1 terminates only this fixture.
#![windows_subsystem = "windows"]
use windows::{
    core::{w, GUID},
    Win32::{
        Foundation::*,
        System::Com::{CoInitializeEx, StructuredStorage::PROPVARIANT, COINIT_APARTMENTTHREADED},
        UI::{
            Shell::{PropertiesSystem::*, SetCurrentProcessExplicitAppUserModelID},
            WindowsAndMessaging::*,
        },
    },
};

fn main() -> windows::core::Result<()> {
    unsafe extern "system" fn events(hwnd: HWND, message: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
        match message {
            WM_CLOSE => {
                let _ = ShowWindow(hwnd, SW_HIDE);
                LRESULT(0)
            }
            m if m == WM_APP + 1 => {
                let _ = DestroyWindow(hwnd);
                LRESULT(0)
            }
            m if m == WM_APP + 2 => {
                let _ = ShowWindow(hwnd, SW_RESTORE);
                let _ = SetForegroundWindow(hwnd);
                LRESULT(0)
            }
            WM_DESTROY => {
                PostQuitMessage(0);
                LRESULT(0)
            }
            _ => DefWindowProcW(hwnd, message, wp, lp),
        }
    }
    let args: Vec<_> = std::env::args().collect();
    let ready = args.get(1).expect("fixture ready file");
    unsafe {
        // Model an application's own single-instance activation, scoped to the
        // unique test readiness file and validated HWND/PID/class.
        if let Ok(previous) = std::fs::read_to_string(ready) {
            let values: Vec<_> = previous.split(':').collect();
            if values.len() == 2 {
                if let (Ok(handle), Ok(pid)) =
                    (values[0].parse::<usize>(), values[1].parse::<u32>())
                {
                    let hwnd = HWND(handle as _);
                    let mut actual_pid = 0;
                    GetWindowThreadProcessId(hwnd, Some(&mut actual_pid));
                    let mut class = [0u16; 128];
                    let length = GetClassNameW(hwnd, &mut class);
                    if actual_pid == pid
                        && length > 0
                        && String::from_utf16_lossy(&class[..length as usize])
                            == "DeckApplicationFixture"
                    {
                        PostMessageW(Some(hwnd), WM_APP + 2, WPARAM(0), LPARAM(0))?;
                        return Ok(());
                    }
                }
            }
        }
        CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok()?;
        SetCurrentProcessExplicitAppUserModelID(w!("DeckStudio.ApplicationFixture"))?;
        let class = WNDCLASSW {
            lpfnWndProc: Some(events),
            lpszClassName: w!("DeckApplicationFixture"),
            ..Default::default()
        };
        assert_ne!(RegisterClassW(&class), 0);
        let hwnd = CreateWindowExW(
            WS_EX_APPWINDOW,
            class.lpszClassName,
            w!("Deck Studio isolated application test"),
            WS_OVERLAPPEDWINDOW,
            40,
            40,
            420,
            260,
            None,
            None,
            None,
            None,
        )?;
        let store: IPropertyStore = SHGetPropertyStoreForWindow(hwnd)?;
        store.SetValue(
            &PROPERTYKEY {
                fmtid: GUID::from_u128(0x9f4c2855_9f79_4b39_a8d0_e1d42de1d5f3),
                pid: 5,
            },
            &PROPVARIANT::from("DeckStudio.ApplicationFixture"),
        )?;
        store.Commit()?;
        let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        std::fs::write(ready, format!("{}:{}", hwnd.0 as usize, std::process::id()))
            .expect("write fixture readiness");
        let mut message = MSG::default();
        while GetMessageW(&mut message, None, 0, 0).0 > 0 {
            let _ = TranslateMessage(&message);
            DispatchMessageW(&message);
        }
    }
    Ok(())
}
