//! Traditional Shell menu. All COM objects and menu messages stay on the UI STA.
//! The async command holds no store/browser lock while Windows runs its menu loop.
use std::sync::atomic::{AtomicBool, Ordering};
use windows::{
    core::{Interface, PCSTR, PCWSTR},
    Win32::{
        Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM},
        System::Com::{CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED},
        UI::{
            Shell::{
                Common::ITEMIDLIST, IContextMenu, IContextMenu2, IContextMenu3, IShellFolder,
                SHBindToParent, SHParseDisplayName, CMF_NORMAL, CMIC_MASK_PTINVOKE,
                CMINVOKECOMMANDINFOEX,
            },
            WindowsAndMessaging::HMENU,
        },
    },
};
use windows_sys::Win32::{
    Foundation::HWND as RawHwnd,
    UI::{
        Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass},
        WindowsAndMessaging::*,
    },
};

static OPEN: AtomicBool = AtomicBool::new(false);
const SUBCLASS: usize = 0x4453464d;
pub fn is_open() -> bool {
    OPEN.load(Ordering::SeqCst)
}
struct Busy;
impl Drop for Busy {
    fn drop(&mut self) {
        OPEN.store(false, Ordering::SeqCst);
    }
}
struct Com;
impl Drop for Com {
    fn drop(&mut self) {
        unsafe {
            CoUninitialize();
        }
    }
}
struct Pidl(*mut ITEMIDLIST);
impl Drop for Pidl {
    fn drop(&mut self) {
        unsafe {
            CoTaskMemFree(Some(self.0.cast()));
        }
    }
}
struct Menu(windows_sys::Win32::UI::WindowsAndMessaging::HMENU);
impl Drop for Menu {
    fn drop(&mut self) {
        unsafe {
            DestroyMenu(self.0);
        }
    }
}
struct Handlers {
    two: Option<IContextMenu2>,
    three: Option<IContextMenu3>,
}
struct Subclass(RawHwnd);
impl Drop for Subclass {
    fn drop(&mut self) {
        unsafe {
            RemoveWindowSubclass(self.0, Some(menu_messages), SUBCLASS);
        }
    }
}
unsafe extern "system" fn menu_messages(
    hwnd: RawHwnd,
    msg: u32,
    w: usize,
    l: isize,
    _: usize,
    data: usize,
) -> isize {
    if matches!(
        msg,
        WM_INITMENUPOPUP | WM_DRAWITEM | WM_MEASUREITEM | WM_MENUCHAR
    ) {
        let handlers = &*(data as *const Handlers);
        if let Some(menu) = &handlers.three {
            let mut result = LRESULT(0);
            if menu
                .HandleMenuMsg2(msg, WPARAM(w), LPARAM(l), Some(&mut result))
                .is_ok()
            {
                return result.0;
            }
        } else if let Some(menu) = &handlers.two {
            if msg != WM_MENUCHAR && menu.HandleMenuMsg(msg, WPARAM(w), LPARAM(l)).is_ok() {
                return 0;
            }
        }
    }
    DefSubclassProc(hwnd, msg, w, l)
}

unsafe fn show(hwnd: RawHwnd, target: &str, x: i32, y: i32) -> Result<(), String> {
    CoInitializeEx(None, COINIT_APARTMENTTHREADED)
        .ok()
        .map_err(|e| e.to_string())?;
    let _com = Com;
    let mut rect = std::mem::zeroed();
    if GetClientRect(hwnd, &mut rect) == 0 || x < 0 || y < 0 || x > rect.right || y > rect.bottom {
        return Err("A posição do menu está fora da janela.".into());
    }
    let mut point = windows_sys::Win32::Foundation::POINT { x, y };
    if windows_sys::Win32::Graphics::Gdi::ClientToScreen(hwnd, &mut point) == 0 {
        return Err("Não foi possível posicionar o menu do Windows.".into());
    }
    let wide: Vec<u16> = target.encode_utf16().chain(Some(0)).collect();
    let mut absolute = Pidl(std::ptr::null_mut());
    SHParseDisplayName(PCWSTR(wide.as_ptr()), None, &mut absolute.0, 0, None)
        .map_err(|e| e.to_string())?;
    let mut child = std::ptr::null_mut();
    let folder: IShellFolder =
        SHBindToParent(absolute.0, Some(&mut child)).map_err(|e| e.to_string())?;
    let context: IContextMenu = folder
        .GetUIObjectOf(HWND(hwnd), &[child], None)
        .map_err(|e| e.to_string())?;
    let popup = Menu(CreatePopupMenu());
    if popup.0.is_null() {
        return Err("Não foi possível criar o menu do Windows.".into());
    }
    // CANRENAME requires an Explorer IShellView; do not advertise a nonfunctional command.
    context
        .QueryContextMenu(HMENU(popup.0), 0, 1, 0x7fff, CMF_NORMAL)
        .ok()
        .map_err(|e| e.to_string())?;
    let handlers = Handlers {
        two: context.cast().ok(),
        three: context.cast().ok(),
    };
    if SetWindowSubclass(
        hwnd,
        Some(menu_messages),
        SUBCLASS,
        &handlers as *const _ as usize,
    ) == 0
    {
        return Err("Não foi possível preparar os submenus do Windows.".into());
    }
    let subclass = Subclass(hwnd);
    SetForegroundWindow(hwnd);
    let selected = TrackPopupMenuEx(
        popup.0,
        TPM_RETURNCMD | TPM_RIGHTBUTTON,
        point.x,
        point.y,
        hwnd,
        std::ptr::null(),
    );
    PostMessageW(hwnd, WM_NULL, 0, 0);
    drop(subclass);
    if selected != 0 {
        // UNICODE | NOASYNC: let Shell manage its normal confirmations/permissions.
        // Never synthesize a verb or execute a command string supplied by the webpage.
        let info = CMINVOKECOMMANDINFOEX {
            cbSize: std::mem::size_of::<CMINVOKECOMMANDINFOEX>() as u32,
            fMask: 0x00004000 | 0x00000100 | CMIC_MASK_PTINVOKE,
            hwnd: HWND(hwnd),
            lpVerb: PCSTR((selected as usize - 1) as *const u8),
            lpVerbW: PCWSTR((selected as usize - 1) as *const u16),
            nShow: SW_SHOWNORMAL,
            ptInvoke: POINT {
                x: point.x,
                y: point.y,
            },
            ..Default::default()
        };
        context
            .InvokeCommand(&info as *const _ as *const _)
            .map_err(|e| format!("O Windows não concluiu esta ação: {e}"))?;
    }
    Ok(())
}

pub async fn open(window: tauri::Window, target: String, x: i32, y: i32) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Menu disponível somente no painel principal.".into());
    }
    crate::folders::validate_path(&target)?;
    if OPEN
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("Feche o menu de arquivos que já está aberto.".into());
    }
    let guard = Busy;
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
    let (send, receive) = tokio::sync::oneshot::channel();
    window
        .run_on_main_thread(move || {
            let _guard = guard;
            let result = unsafe { show(hwnd as RawHwnd, &target, x, y) };
            let _ = send.send(result);
        })
        .map_err(|e| e.to_string())?;
    receive
        .await
        .map_err(|_| "O menu do Windows foi interrompido.".to_string())?
}
