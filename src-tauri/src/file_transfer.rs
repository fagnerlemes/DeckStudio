//! Shell file objects, not text URLs. Each operation keeps its COM objects on one STA.
use std::sync::atomic::{AtomicBool, Ordering};
use windows::{
    core::{implement, BOOL, HRESULT, PCWSTR},
    Win32::{
        Foundation::{
            GlobalFree, DRAGDROP_S_CANCEL, DRAGDROP_S_DROP, DRAGDROP_S_USEDEFAULTCURSORS, HWND,
            S_OK,
        },
        System::{
            Com::{
                CoTaskMemFree, IDataObject, DVASPECT_CONTENT, FORMATETC, STGMEDIUM, STGMEDIUM_0,
                TYMED_HGLOBAL,
            },
            Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE, GMEM_ZEROINIT},
            Ole::{
                DoDragDrop, IDropSource, IDropSource_Impl, OleInitialize, OleUninitialize,
                CF_HDROP, DROPEFFECT, DROPEFFECT_COPY,
            },
            SystemServices::MODIFIERKEYS_FLAGS,
        },
        UI::Shell::{
            Common::ITEMIDLIST, SHCreateDataObject, SHOpenFolderAndSelectItems, SHParseDisplayName,
            ShellExecuteW, DROPFILES,
        },
    },
};

pub enum Operation {
    Open,
    Reveal,
    Drag,
}
unsafe fn file_data(path: &str) -> Result<IDataObject, String> {
    let data: IDataObject = SHCreateDataObject(None, None, None).map_err(|e| e.to_string())?;
    let wide: Vec<u16> = path.encode_utf16().chain([0, 0]).collect();
    let header = std::mem::size_of::<DROPFILES>();
    let memory = GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, header + wide.len() * 2)
        .map_err(|e| e.to_string())?;
    let bytes = GlobalLock(memory) as *mut u8;
    if bytes.is_null() {
        let _ = GlobalFree(Some(memory));
        return Err("Não foi possível preparar o arquivo para arraste.".into());
    }
    let drop = bytes.cast::<DROPFILES>();
    (*drop).pFiles = header as u32;
    (*drop).fWide = BOOL(1);
    std::ptr::copy_nonoverlapping(wide.as_ptr(), bytes.add(header).cast::<u16>(), wide.len());
    let _ = GlobalUnlock(memory);
    let format = FORMATETC {
        cfFormat: CF_HDROP.0,
        dwAspect: DVASPECT_CONTENT.0,
        lindex: -1,
        tymed: TYMED_HGLOBAL.0 as u32,
        ..Default::default()
    };
    let medium = STGMEDIUM {
        tymed: TYMED_HGLOBAL.0 as u32,
        u: STGMEDIUM_0 { hGlobal: memory },
        pUnkForRelease: std::mem::ManuallyDrop::new(None),
    };
    if let Err(error) = data.SetData(&format, &medium, true) {
        let _ = GlobalFree(Some(memory));
        return Err(error.to_string());
    }
    Ok(data)
}
// A file drag uses the left button; Escape cancels without changing the source.
#[implement(IDropSource)]
struct FileDropSource;
impl IDropSource_Impl for FileDropSource_Impl {
    fn QueryContinueDrag(&self, escape: BOOL, keys: MODIFIERKEYS_FLAGS) -> HRESULT {
        if escape.as_bool() {
            DRAGDROP_S_CANCEL
        } else if keys.0 & 1 == 0 {
            DRAGDROP_S_DROP
        } else {
            S_OK
        }
    }
    fn GiveFeedback(&self, _effect: DROPEFFECT) -> HRESULT {
        DRAGDROP_S_USEDEFAULTCURSORS
    }
}
static ACTIVE: AtomicBool = AtomicBool::new(false);
struct Busy;
impl Drop for Busy {
    fn drop(&mut self) {
        ACTIVE.store(false, Ordering::Release);
    }
}
struct Ole;
impl Drop for Ole {
    fn drop(&mut self) {
        unsafe {
            OleUninitialize();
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
unsafe fn perform(hwnd: HWND, target: Option<String>, operation: Operation) -> Result<(), String> {
    OleInitialize(None).map_err(|e| e.to_string())?;
    let _ole = Ole;
    if matches!(operation, Operation::Open) {
        let path = target.as_deref().unwrap_or("shell:MyComputerFolder");
        let wide: Vec<u16> = path.encode_utf16().chain(Some(0)).collect();
        let result = ShellExecuteW(
            Some(hwnd),
            PCWSTR::null(),
            PCWSTR(wide.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL,
        );
        return if result.0 as usize > 32 {
            Ok(())
        } else {
            Err("Não foi possível abrir o Explorador.".into())
        };
    }
    let path = target.ok_or("Arquivo não informado.")?;
    if matches!(operation, Operation::Reveal) {
        let wide: Vec<u16> = path.encode_utf16().chain(Some(0)).collect();
        let mut absolute = Pidl(std::ptr::null_mut());
        SHParseDisplayName(PCWSTR(wide.as_ptr()), None, &mut absolute.0, 0, None)
            .map_err(|e| e.to_string())?;
        return SHOpenFolderAndSelectItems(absolute.0, None, 0).map_err(|e| e.to_string());
    }
    let data = file_data(&path)?;
    // Export/import is copy-only. Cancelling never deletes or moves the source.

    let source: IDropSource = FileDropSource.into();
    let mut effect = DROPEFFECT::default();
    let result = DoDragDrop(&data, &source, DROPEFFECT_COPY, &mut effect).ok();

    result.map(|_| ()).map_err(|e| e.to_string())
}
pub async fn run(
    window: tauri::Window,
    target: Option<String>,
    operation: Operation,
) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Ação disponível no painel principal.".into());
    }
    if let Some(path) = &target {
        crate::folders::validate_path(path)?;
    }
    if ACTIVE.swap(true, Ordering::AcqRel) {
        return Err("Aguarde a operação de arquivos terminar.".into());
    }
    let guard = Busy;
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0 as usize;
    let (send, receive) = tokio::sync::oneshot::channel();
    window
        .run_on_main_thread(move || {
            let _guard = guard;
            let _ = send.send(unsafe { perform(HWND(hwnd as _), target, operation) });
        })
        .map_err(|e| e.to_string())?;
    receive
        .await
        .map_err(|_| "Operação do Windows interrompida.".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn windows_file_data_preserves_unicode_path_and_double_terminator() {
        unsafe {
            OleInitialize(None).unwrap();
            let _ole = Ole;
            let path = "C:\\Teste ç\\arquivo exemplo.txt";
            let data = file_data(path).unwrap();
            let format = FORMATETC {
                cfFormat: CF_HDROP.0,
                dwAspect: DVASPECT_CONTENT.0,
                lindex: -1,
                tymed: TYMED_HGLOBAL.0 as u32,
                ..Default::default()
            };
            let mut medium = data.GetData(&format).unwrap();
            let bytes = GlobalLock(medium.u.hGlobal) as *const u8;
            assert!(!bytes.is_null());
            let header = &*bytes.cast::<DROPFILES>();
            assert!(header.fWide.as_bool());
            let expected: Vec<u16> = path.encode_utf16().chain([0, 0]).collect();
            let received = std::slice::from_raw_parts(
                bytes.add(header.pFiles as usize).cast::<u16>(),
                expected.len(),
            );
            assert_eq!(received, expected);
            let _ = GlobalUnlock(medium.u.hGlobal);
            windows::Win32::System::Ole::ReleaseStgMedium(&mut medium);
        }
    }
}
