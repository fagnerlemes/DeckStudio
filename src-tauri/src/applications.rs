//! Read-only window catalogue and explicit user-initiated activation. No injection,
//! simulated input, privilege elevation, or process termination.
use crate::model::{ActionKind, ApplicationMode, DeckButton};
use serde::Serialize;
use std::{
    collections::HashMap,
    sync::{Mutex, OnceLock},
    time::{Duration, Instant},
};
use tauri::Manager;
use windows::{
    core::{BSTR, GUID, PWSTR},
    Win32::{
        Foundation::*,
        Graphics::Dwm::*,
        Storage::Packaging::Appx::GetApplicationUserModelId,
        System::{Com::*, Diagnostics::ToolHelp::*, Threading::*},
        UI::{Accessibility::*, Shell::PropertiesSystem::*, WindowsAndMessaging::*},
    },
};

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppWindow {
    pub token: String,
    pub title: String,
    pub path: String,
    pub app_id: Option<String>,
    pub minimized: bool,
    #[serde(skip)]
    hwnd: usize,
}
#[derive(Clone, Default)]
struct Catalogue {
    windows: Vec<AppWindow>,
    hidden_windows: Vec<AppWindow>,
    processes: Vec<String>,
}
#[derive(Default)]
struct Runtime {
    last_external: Mutex<Option<String>>,
    cached: Mutex<Option<(Instant, Catalogue)>>,
    pending: Mutex<HashMap<String, Instant>>,
    operation: Mutex<()>,
}
static RUNTIME: OnceLock<Runtime> = OnceLock::new();
fn runtime() -> &'static Runtime {
    RUNTIME.get_or_init(Runtime::default)
}
fn path_key(path: &str) -> String {
    path.trim_start_matches("\\\\?\\")
        .replace('/', "\\")
        .to_lowercase()
}
fn canonical_button(button: &DeckButton) -> DeckButton {
    let mut button = button.clone();
    if let Ok(path) = std::fs::canonicalize(&button.target) {
        button.target = path.to_string_lossy().into_owned();
    }
    button
}
fn key(button: &DeckButton) -> String {
    format!(
        "{}|{}",
        path_key(&button.target),
        button.application.app_id.as_deref().unwrap_or("")
    )
}
unsafe fn process(pid: u32) -> Option<(String, u64)> {
    let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
    let result = (|| {
        let mut buffer = vec![0u16; 32768];
        let mut length = buffer.len() as u32;
        QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            PWSTR(buffer.as_mut_ptr()),
            &mut length,
        )
        .ok()?;
        let (mut created, mut exit, mut kernel, mut user) = (
            FILETIME::default(),
            FILETIME::default(),
            FILETIME::default(),
            FILETIME::default(),
        );
        GetProcessTimes(handle, &mut created, &mut exit, &mut kernel, &mut user).ok()?;
        Some((
            String::from_utf16_lossy(&buffer[..length as usize]),
            ((created.dwHighDateTime as u64) << 32) | created.dwLowDateTime as u64,
        ))
    })();
    let _ = CloseHandle(handle);
    result
}
unsafe fn app_id(hwnd: HWND, pid: u32) -> Option<String> {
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
    let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
    let mut buffer = [0u16; 512];
    let mut length = buffer.len() as u32;
    let result = GetApplicationUserModelId(handle, &mut length, Some(PWSTR(buffer.as_mut_ptr())));
    let _ = CloseHandle(handle);
    (result == ERROR_SUCCESS && length > 1 && length <= 512)
        .then(|| String::from_utf16_lossy(&buffer[..length as usize - 1]))
}
unsafe fn window(hwnd: HWND) -> Option<AppWindow> {
    inspect_window(hwnd, true)
}
unsafe fn inspect_window(hwnd: HWND, visible_only: bool) -> Option<AppWindow> {
    if !IsWindow(Some(hwnd)).as_bool() || (visible_only && !IsWindowVisible(hwnd).as_bool()) {
        return None;
    }
    let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
    if ex & WS_EX_TOOLWINDOW.0 != 0 {
        return None;
    }
    if GetWindow(hwnd, GW_OWNER).is_ok_and(|w| !w.is_invalid()) && ex & WS_EX_APPWINDOW.0 == 0 {
        return None;
    }
    let mut cloaked: u32 = 0;
    let _ = DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, &mut cloaked as *mut _ as _, 4);
    if cloaked != 0 {
        return None;
    }
    let mut pid = 0;
    GetWindowThreadProcessId(hwnd, Some(&mut pid));
    if pid == std::process::id() {
        return None;
    }
    let (path, created) = process(pid)?;
    let mut title = [0u16; 512];
    let length = GetWindowTextW(hwnd, &mut title).max(0) as usize;
    if length == 0 {
        return None;
    }
    Some(AppWindow {
        token: format!("{}:{pid}:{created}", hwnd.0 as usize),
        title: String::from_utf16_lossy(&title[..length]),
        path,
        app_id: app_id(hwnd, pid),
        minimized: IsIconic(hwnd).as_bool(),
        hwnd: hwnd.0 as usize,
    })
}
fn collect() -> Catalogue {
    unsafe extern "system" fn visit(hwnd: HWND, param: LPARAM) -> windows::core::BOOL {
        if let Some(window) = inspect_window(hwnd, false) {
            let result = &mut *(param.0 as *mut Catalogue);
            if IsWindowVisible(hwnd).as_bool() {
                result.windows.push(window);
            } else {
                result.hidden_windows.push(window);
            }
        }
        true.into()
    }
    unsafe {
        let com = CoInitializeEx(None, COINIT_MULTITHREADED).is_ok();
        let mut result = Catalogue::default();
        let _ = EnumWindows(Some(visit), LPARAM(&mut result as *mut _ as isize));
        if let Ok(snapshot) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) {
            let mut entry = PROCESSENTRY32W {
                dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
                ..Default::default()
            };
            let mut more = Process32FirstW(snapshot, &mut entry).is_ok();
            while more {
                if let Some((path, _)) = process(entry.th32ProcessID) {
                    result.processes.push(path_key(&path));
                }
                more = Process32NextW(snapshot, &mut entry).is_ok();
            }
            let _ = CloseHandle(snapshot);
        }
        if com {
            CoUninitialize();
        }
        result
            .windows
            .sort_by(|a, b| a.title.cmp(&b.title).then(a.token.cmp(&b.token)));
        result
    }
}
fn catalogue(fresh: bool) -> Catalogue {
    let mut cache = runtime().cached.lock().unwrap_or_else(|e| e.into_inner());
    if !fresh {
        if let Some((time, data)) = cache.as_ref() {
            if time.elapsed() < Duration::from_millis(1400) {
                return data.clone();
            }
        }
    }
    let data = collect();
    *cache = Some((Instant::now(), data.clone()));
    data
}
unsafe fn foreground_token() -> Option<String> {
    let foreground = GetForegroundWindow();
    let root = GetAncestor(foreground, GA_ROOTOWNER);
    let mut pid = 0;
    GetWindowThreadProcessId(root, Some(&mut pid));
    if pid == std::process::id() {
        return runtime().last_external.lock().ok()?.clone();
    }
    let (_, created) = process(pid)?;
    Some(format!("{}:{pid}:{created}", root.0 as usize))
}
pub fn start() {
    runtime();
    std::thread::spawn(|| unsafe {
        unsafe extern "system" fn changed(
            _: HWINEVENTHOOK,
            _: u32,
            hwnd: HWND,
            _: i32,
            _: i32,
            _: u32,
            _: u32,
        ) {
            let root = GetAncestor(hwnd, GA_ROOTOWNER);
            let mut pid = 0;
            GetWindowThreadProcessId(root, Some(&mut pid));
            if pid == std::process::id() {
                return;
            }
            let token =
                process(pid).map(|(_, created)| format!("{}:{pid}:{created}", root.0 as usize));
            if let Ok(mut last) = runtime().last_external.lock() {
                *last = token;
            }
        }
        if let Ok(mut last) = runtime().last_external.lock() {
            let foreground = GetForegroundWindow();
            let mut pid = 0;
            GetWindowThreadProcessId(foreground, Some(&mut pid));
            *last = process(pid).map(|(_, time)| format!("{}:{pid}:{time}", foreground.0 as usize));
        }
        let hook = SetWinEventHook(
            EVENT_SYSTEM_FOREGROUND,
            EVENT_SYSTEM_FOREGROUND,
            None,
            Some(changed),
            0,
            0,
            WINEVENT_OUTOFCONTEXT,
        );
        if hook.is_invalid() {
            return;
        }
        let mut message = MSG::default();
        while GetMessageW(&mut message, None, 0, 0).0 > 0 {
            let _ = DispatchMessageW(&message);
        }
        let _ = UnhookWinEvent(hook);
    });
}
fn matches(button: &DeckButton, w: &AppWindow) -> bool {
    path_key(&button.target) == path_key(&w.path)
        && button
            .application
            .app_id
            .as_ref()
            .is_none_or(|id| w.app_id.as_ref() == Some(id))
}
fn identity_needed(button: &DeckButton, windows: &[AppWindow]) -> bool {
    let name = std::path::Path::new(&button.target)
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .to_lowercase();
    button.application.app_id.is_none()
        && [
            "chrome.exe",
            "msedge.exe",
            "brave.exe",
            "firefox.exe",
            "applicationframehost.exe",
        ]
        .contains(&name.as_str())
        && windows.iter().any(|w| w.app_id.is_some())
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplicationState {
    button_id: String,
    state: String,
    count: usize,
}
fn status(button: &DeckButton, data: &Catalogue, active: Option<&str>) -> ApplicationState {
    let windows: Vec<_> = data
        .windows
        .iter()
        .filter(|w| matches(button, w))
        .cloned()
        .collect();
    let state = if identity_needed(button, &windows) {
        "ambiguous"
    } else if windows
        .iter()
        .any(|w| Some(w.token.as_str()) == active && !w.minimized)
    {
        "active"
    } else if !windows.is_empty() && windows.iter().all(|w| w.minimized) {
        "minimized"
    } else if !windows.is_empty() {
        "running"
    } else if data.hidden_windows.iter().any(|w| matches(button, w)) {
        "background"
    } else if button.application.app_id.is_some() {
        "unavailable"
    } else if data.processes.contains(&path_key(&button.target)) {
        "background"
    } else {
        "closed"
    };
    ApplicationState {
        button_id: button.id.clone(),
        state: state.into(),
        count: windows.len(),
    }
}
fn configured(app: &tauri::AppHandle) -> Result<Vec<DeckButton>, String> {
    let state = app.state::<crate::AppState>();
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    let store = guard.as_ref().map_err(Clone::clone)?;
    Ok(store
        .config
        .as_ref()
        .and_then(|c| c.profiles.iter().find(|p| p.id == c.active_profile_id))
        .and_then(|p| p.pages.iter().find(|pg| pg.id == p.active_page_id))
        .map(|p| p.buttons.clone())
        .unwrap_or_default())
}
#[tauri::command]
pub async fn applications_snapshot(app: tauri::AppHandle) -> Result<Vec<ApplicationState>, String> {
    if app.get_window("main").is_none_or(|window| {
        !window.is_visible().unwrap_or(false) || window.is_minimized().unwrap_or(false)
    }) {
        return Ok(vec![]);
    }
    let buttons = configured(&app)?;
    if !buttons.iter().any(|b| b.kind == ActionKind::Application) {
        return Ok(vec![]);
    }
    tauri::async_runtime::spawn_blocking(move || {
        let data = catalogue(false);
        let active = unsafe { foreground_token() };
        buttons
            .iter()
            .filter(|b| b.kind == ActionKind::Application)
            .map(|b| status(&canonical_button(b), &data, active.as_deref()))
            .collect()
    })
    .await
    .map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn application_windows() -> Result<Vec<AppWindow>, String> {
    tauri::async_runtime::spawn_blocking(|| catalogue(true).windows)
        .await
        .map_err(|e| e.to_string())
}
#[derive(Serialize)]
pub struct Outcome {
    pub message: String,
    pub windows: Vec<AppWindow>,
}
fn outcome(message: &str) -> Outcome {
    Outcome {
        message: message.into(),
        windows: vec![],
    }
}
pub fn execute(button: &DeckButton, selected: Option<String>) -> Result<Outcome, String> {
    let _operation = runtime()
        .operation
        .try_lock()
        .map_err(|_| "Aguarde a ação atual terminar.")?;
    crate::actions::validate_target(button, true)?;
    let canonical = canonical_button(button);
    let button = &canonical;
    if button.kind != ActionKind::Application {
        crate::actions::execute(button)?;
        return Ok(outcome("Destino aberto"));
    }
    let identity = key(button);
    let data = catalogue(true);
    let windows: Vec<_> = data
        .windows
        .iter()
        .filter(|w| matches(button, w))
        .cloned()
        .collect();
    let waiting = runtime()
        .pending
        .lock()
        .unwrap()
        .get(&identity)
        .is_some_and(|time| time.elapsed() < Duration::from_secs(12));
    if windows.is_empty() && waiting {
        return Ok(outcome(
            "O aplicativo ainda está iniciando. Aguarde alguns segundos.",
        ));
    }
    if !windows.is_empty() {
        runtime().pending.lock().unwrap().remove(&identity);
    }
    let launch = button.application.mode == ApplicationMode::Launch;
    if launch || windows.is_empty() {
        if selected.is_some() {
            return Err("Essa janela foi fechada. Clique novamente no botão.".into());
        }
        if !launch && button.application.app_id.is_some() {
            return Err("Nenhuma janela dessa identidade foi encontrada. Abra o aplicativo pelo atalho do Windows e tente novamente.".into());
        }
        if !launch && data.processes.contains(&path_key(&button.target)) {
            return Err("O aplicativo está em execução, mas não tem uma janela disponível. Abra pela bandeja ou use Sempre executar nas opções do botão.".into());
        }
        crate::actions::execute(button)?;
        let mut pending = runtime().pending.lock().unwrap();
        pending.retain(|_, time| time.elapsed() < Duration::from_secs(12));
        pending.insert(identity, Instant::now());
        return Ok(outcome("Abrindo aplicativo"));
    }
    let selected_explicitly = selected.is_some();
    if selected.is_none() && (windows.len() > 1 || identity_needed(button, &windows)) {
        return Ok(Outcome {
            message: "Escolha a janela que deseja trazer à frente".into(),
            windows,
        });
    }
    let chosen = if let Some(token) = selected {
        windows
            .into_iter()
            .find(|w| w.token == token)
            .ok_or("Essa janela mudou ou foi fechada. Clique novamente no botão.")?
    } else {
        windows[0].clone()
    };
    unsafe {
        let hwnd = HWND(chosen.hwnd as _);
        // Revalidate HWND + PID + process creation + path + app identity immediately.
        let com = CoInitializeEx(None, COINIT_MULTITHREADED).is_ok();
        let current = window(hwnd);
        if com {
            CoUninitialize();
        }
        let current = current
            .filter(|w| w.token == chosen.token && w.app_id == chosen.app_id && matches(button, w))
            .ok_or("A janela não está mais disponível.")?;
        if !selected_explicitly
            && button.application.mode == ApplicationMode::Toggle
            && !current.minimized
            && foreground_token().as_deref() == Some(&current.token)
        {
            let _ = ShowWindowAsync(hwnd, SW_MINIMIZE);
            *runtime().cached.lock().unwrap() = None;
            return Ok(outcome("Aplicativo minimizado"));
        }
        if current.minimized {
            let _ = ShowWindowAsync(hwnd, SW_RESTORE);
        }
        let focused = SetForegroundWindow(hwnd).as_bool();
        *runtime().cached.lock().unwrap() = None;
        if focused {
            Ok(outcome("Aplicativo trazido à frente"))
        } else {
            let info = FLASHWINFO {
                cbSize: std::mem::size_of::<FLASHWINFO>() as u32,
                hwnd,
                dwFlags: FLASHW_TRAY,
                uCount: 3,
                dwTimeout: 0,
            };
            let _ = FlashWindowEx(&info);
            Ok(outcome(
                "O Windows não permitiu mudar o foco. A janela foi sinalizada na barra de tarefas.",
            ))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn button() -> DeckButton {
        serde_json::from_value(serde_json::json!({"id":"app","name":"App","kind":"application","target":"C:\\Apps\\app.exe","icon":"app","color":"#ffffff","image":null})).unwrap()
    }
    fn view() -> AppWindow {
        AppWindow {
            token: "10:20:30".into(),
            title: "A title is not an identity".into(),
            path: "c:\\apps\\APP.exe".into(),
            app_id: None,
            minimized: false,
            hwnd: 10,
        }
    }
    #[test]
    fn identity_uses_full_path_and_optional_exact_app_id() {
        let mut b = button();
        let mut w = view();
        assert!(matches(&b, &w));
        w.path = "D:\\Other\\app.exe".into();
        assert!(!matches(&b, &w));
        w = view();
        b.application.app_id = Some("pwa.profile.one".into());
        assert!(!matches(&b, &w));
        w.app_id = Some("pwa.profile.one".into());
        assert!(matches(&b, &w));
        w.app_id = Some("pwa.profile.two".into());
        assert!(!matches(&b, &w));
    }
    #[test]
    fn states_distinguish_background_minimized_and_active_without_title_matching() {
        let b = button();
        let mut data = Catalogue::default();
        assert_eq!(status(&b, &data, None).state, "closed");
        data.processes.push(path_key(&b.target));
        assert_eq!(status(&b, &data, None).state, "background");
        data.windows.push(view());
        assert_eq!(status(&b, &data, None).state, "running");
        assert_eq!(status(&b, &data, Some("10:20:30")).state, "active");
        data.windows[0].minimized = true;
        assert_eq!(status(&b, &data, Some("10:20:30")).state, "minimized");
        assert_eq!(status(&b, &data, Some("10:21:40")).state, "minimized");
    }
    #[test]
    fn shared_browser_requires_a_window_choice_without_explicit_identity() {
        let mut b = button();
        b.target = "C:\\Browser\\chrome.exe".into();
        let mut w = view();
        w.path = b.target.clone();
        w.app_id = Some("Chrome._crx_profile".into());
        assert!(identity_needed(&b, &[w.clone()]));
        b.application.app_id = w.app_id.clone();
        assert!(!identity_needed(&b, &[w]));
    }
    #[test]
    fn tray_identity_remains_running_without_matching_another_profile() {
        let mut b = button();
        b.application.app_id = Some("Valve.Steam.Client".into());
        let mut w = view();
        w.app_id = b.application.app_id.clone();
        let mut data = Catalogue::default();
        data.hidden_windows.push(w);
        let state = status(&b, &data, None);
        assert_eq!(state.state, "background");
        assert_eq!(state.count, 0);
        b.application.app_id = Some("Other.Profile".into());
        assert_eq!(status(&b, &data, None).state, "unavailable");
        data.hidden_windows.clear();
        assert_eq!(status(&b, &data, None).state, "unavailable");
    }
}
