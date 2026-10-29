//! Compatibility for the installed YouTube Music PWA. Match its exact Windows
//! app identity, then invoke only a button inside its accessible player toolbar.
//! Never focus a window or send global keyboard/mouse input.
use windows::{
    core::{Interface, BSTR, GUID, PWSTR},
    Win32::{
        Foundation::*,
        Storage::Packaging::Appx::GetApplicationUserModelId,
        System::{Com::*, Threading::*},
        UI::{Accessibility::*, Shell::PropertiesSystem::*, WindowsAndMessaging::*},
    },
};

fn identity(hwnd: HWND) -> Option<String> {
    unsafe {
        let key = PROPERTYKEY {
            fmtid: GUID::from_u128(0x9f4c2855_9f79_4b39_a8d0_e1d42de1d5f3),
            pid: 5,
        };
        if let Ok(store) = SHGetPropertyStoreForWindow::<IPropertyStore>(hwnd) {
            if let Ok(value) = store.GetValue(&key) {
                if let Ok(id) = BSTR::try_from(&value) {
                    if !id.is_empty() {
                        return Some(id.to_string());
                    }
                }
            }
        }
        let mut pid = 0;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buffer = [0u16; 512];
        let mut length = buffer.len() as u32;
        let result =
            GetApplicationUserModelId(process, &mut length, Some(PWSTR(buffer.as_mut_ptr())));
        let _ = CloseHandle(process);
        if result != ERROR_SUCCESS || length == 0 {
            return None;
        }
        Some(String::from_utf16_lossy(&buffer[..length as usize - 1]))
    }
}
pub fn control(source: &str, action: &str) -> Result<bool, String> {
    if !source
        .to_ascii_lowercase()
        .starts_with("music.youtube.com-")
    {
        return Ok(false);
    }
    struct Search<'a> {
        source: &'a str,
        windows: Vec<HWND>,
    }
    unsafe extern "system" fn visit(hwnd: HWND, param: LPARAM) -> windows::core::BOOL {
        let search = &mut *(param.0 as *mut Search<'_>);
        if IsWindowVisible(hwnd).as_bool() && identity(hwnd).as_deref() == Some(search.source) {
            search.windows.push(hwnd);
        }
        true.into()
    }
    let mut search = Search {
        source,
        windows: vec![],
    };
    unsafe {
        let _ = EnumWindows(Some(visit), LPARAM(&mut search as *mut _ as isize));
    }
    if search.windows.len() != 1 {
        return Ok(false);
    }
    let invoke = || -> windows::core::Result<bool> {
        unsafe {
            let automation: IUIAutomation =
                CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER)?;
            let window = automation.ElementFromHandle(search.windows[0])?;
            let ids = automation.CreateOrCondition(
                &automation.CreatePropertyCondition(
                    UIA_AutomationIdPropertyId,
                    &"play-pause-button".into(),
                )?,
                &automation.CreatePropertyCondition(
                    UIA_AutomationIdPropertyId,
                    &"play-pause-button-mweb".into(),
                )?,
            )?;
            let anchor = window.FindFirst(TreeScope_Descendants, &ids)?;
            let walker = automation.RawViewWalker()?;
            let mut toolbar = anchor;
            for _ in 0..6 {
                if toolbar.CurrentControlType()? == UIA_ToolBarControlTypeId {
                    break;
                }
                toolbar = walker.GetParentElement(&toolbar)?;
            }
            if toolbar.CurrentControlType()? != UIA_ToolBarControlTypeId {
                return Ok(false);
            }
            let condition = automation.CreatePropertyCondition(
                UIA_ControlTypePropertyId,
                &UIA_ButtonControlTypeId.0.into(),
            )?;
            let buttons = toolbar.FindAll(TreeScope_Descendants, &condition)?;
            let names: &[&str] = match action {
                "next" => &["Avançar", "Próxima", "Próxima música", "Next", "Next song"],
                "previous" => &["Anterior", "Música anterior", "Previous", "Previous song"],
                _ => &["Tocar", "Reproduzir", "Pausar", "Play", "Pause"],
            };
            let mut matches = Vec::new();
            for i in 0..buttons.Length()? {
                let button = buttons.GetElement(i)?;
                if button.CurrentIsEnabled()?.as_bool()
                    && names.contains(&button.CurrentName()?.to_string().as_str())
                {
                    matches.push(button);
                }
            }
            if matches.len() != 1 {
                return Ok(false);
            }
            matches[0]
                .GetCurrentPattern(UIA_InvokePatternId)?
                .cast::<IUIAutomationInvokePattern>()?
                .Invoke()?;
            Ok(true)
        }
    };
    invoke().map_err(|e| format!("Não foi possível acessar o controle do YouTube Music: {e}"))
}
