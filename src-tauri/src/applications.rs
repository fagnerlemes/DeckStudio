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
    #[serde(skip)]
    visible: bool,
    #[serde(skip)]
    restorable: bool,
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
    if let Some(path) = button
        .application
        .window_path
        .as_ref()
        .and_then(|p| std::fs::canonicalize(p).ok())
    {
        button.application.window_path = Some(path.to_string_lossy().into_owned());
    }
    button
}
fn key(button: &DeckButton) -> String {
    format!(
        "{}|{}|{}|{}",
        path_key(&button.target),
        button.application.app_id.as_deref().unwrap_or(""),
        button.application.arguments.as_deref().unwrap_or(""),
        button.application.window_path.as_deref().unwrap_or("")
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
        visible: IsWindowVisible(hwnd).as_bool(),
        // Do not surface untitled/message/helper windows that merely share the process.
        restorable: {
            let style = GetWindowLongPtrW(hwnd, GWL_STYLE) as u32;
            style & WS_CAPTION.0 == WS_CAPTION.0 && style & WS_SYSMENU.0 != 0
        },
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
    if let Some(app_id) = crate::registered_apps::id(&button.target) {
        return w.app_id.as_deref() == Some(app_id);
    }
    let path_matches = path_key(
        button
            .application
            .window_path
            .as_deref()
            .unwrap_or(&button.target),
    ) == path_key(&w.path);
    // Steam's client UI is hosted by steamwebhelper. Scope it to this installation's
    // bin directory, never to arbitrary descendants (which can include running games).
    let steam_helper = button.application.window_path.is_none()
        && steam_client(button)
        && std::path::Path::new(&path_key(&w.path))
            .file_name()
            .is_some_and(|n| n == "steamwebhelper.exe")
        && std::path::Path::new(&path_key(&w.path)).starts_with(
            std::path::Path::new(&path_key(&button.target))
                .parent()
                .unwrap()
                .join("bin"),
        )
        && w.app_id
            .as_deref()
            .is_none_or(|id| id == "Valve.Steam.Client");
    (path_matches || steam_helper)
        && button
            .application
            .app_id
            .as_ref()
            .is_none_or(|id| w.app_id.as_ref() == Some(id))
}
fn steam_client(button: &DeckButton) -> bool {
    std::path::Path::new(&path_key(&button.target))
        .file_name()
        .is_some_and(|n| n == "steam.exe")
        && button
            .application
            .arguments
            .as_deref()
            .is_none_or(|a| a.trim().is_empty())
}
fn shared_host(button: &DeckButton) -> bool {
    let path = path_key(&button.target);
    let name = std::path::Path::new(&path)
        .file_name()
        .unwrap_or_default()
        .to_string_lossy();
    [
        "chrome.exe",
        "msedge.exe",
        "brave.exe",
        "firefox.exe",
        "applicationframehost.exe",
    ]
    .contains(&name.as_ref())
}
fn identity_needed(button: &DeckButton, windows: &[AppWindow]) -> bool {
    button.application.app_id.is_none()
        && shared_host(button)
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
fn folder_key(path: &str) -> String {
    path_key(path).trim_end_matches('\\').to_string()
}
fn open_folders() -> Vec<(String, bool)> {
    folder_windows()
        .into_iter()
        .map(|(path, minimized, _)| (path, minimized))
        .collect()
}
/// One entry per Explorer view (a tab on Windows 11): folder key, minimized, frame HWND.
fn folder_windows() -> Vec<(String, bool, usize)> {
    use windows::{
        core::Interface,
        Win32::{
            System::Variant::VARIANT,
            UI::Shell::{IShellWindows, IWebBrowserApp, ShellWindows},
        },
    };
    unsafe {
        if CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_err() {
            return vec![];
        }
        let result = (|| {
            let shell: IShellWindows =
                CoCreateInstance(&ShellWindows, None, CLSCTX_LOCAL_SERVER).ok()?;
            let mut folders = vec![];
            for index in 0..shell.Count().ok()?.min(256) {
                let Ok(dispatch) = shell.Item(&VARIANT::from(index)) else {
                    continue;
                };
                let Ok(browser) = dispatch.cast::<IWebBrowserApp>() else {
                    continue;
                };
                let Ok(location) = browser.LocationURL() else {
                    continue;
                };
                let Ok(url) = url::Url::parse(&location.to_string()) else {
                    continue;
                };
                let Ok(path) = url.to_file_path() else {
                    continue;
                };
                let hwnd = browser.HWND().map(|h| h.0 as usize).unwrap_or(0);
                let minimized = hwnd != 0 && IsIconic(HWND(hwnd as _)).as_bool();
                folders.push((folder_key(&path.to_string_lossy()), minimized, hwnd));
            }
            Some(folders)
        })()
        .unwrap_or_default();
        CoUninitialize();
        result
    }
}
#[tauri::command]
pub async fn applications_snapshot(app: tauri::AppHandle) -> Result<Vec<ApplicationState>, String> {
    if app.get_window("main").is_none_or(|window| {
        !window.is_visible().unwrap_or(false) || window.is_minimized().unwrap_or(false)
    }) {
        return Ok(vec![]);
    }
    let buttons = configured(&app)?;
    if !buttons
        .iter()
        .any(|b| matches!(b.kind, ActionKind::Application | ActionKind::Folder))
    {
        return Ok(vec![]);
    }
    tauri::async_runtime::spawn_blocking(move || {
        let data = catalogue(false);
        let active = unsafe { foreground_token() };
        let folders = if buttons.iter().any(|b| b.kind == ActionKind::Folder) {
            open_folders()
        } else {
            vec![]
        };
        buttons
            .iter()
            .filter(|b| matches!(b.kind, ActionKind::Application | ActionKind::Folder))
            .map(|b| {
                if b.kind == ActionKind::Application {
                    return status(&canonical_button(b), &data, active.as_deref());
                }
                let key = folder_key(&b.target);
                let found: Vec<_> = folders.iter().filter(|(path, _)| *path == key).collect();
                let state = if found.is_empty() {
                    "closed"
                } else if found.iter().all(|(_, minimized)| *minimized) {
                    "minimized"
                } else {
                    "running"
                };
                ApplicationState {
                    button_id: b.id.clone(),
                    state: state.into(),
                    count: found.len(),
                }
            })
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
#[derive(Debug, Serialize)]
pub struct Outcome {
    pub message: String,
    pub windows: Vec<AppWindow>,
}
fn activation_windows(button: &DeckButton, data: &Catalogue) -> Vec<AppWindow> {
    // The Steam client may expose an auxiliary titled "Sem título" as a normal
    // top-level window. Search identified client windows across BOTH catalogues
    // before considering visibility, so that helper cannot displace the tray UI.
    if steam_client(button)
        && button
            .application
            .app_id
            .as_deref()
            .is_none_or(|id| id == "Valve.Steam.Client")
    {
        let mut clients: Vec<_> = data
            .windows
            .iter()
            .chain(data.hidden_windows.iter())
            .filter(|w| {
                matches(button, w)
                    && w.app_id.as_deref() == Some("Valve.Steam.Client")
                    && (w.visible || w.restorable)
            })
            .cloned()
            .collect();
        // Title is only a tie-breaker AFTER path + installation + app identity
        // verification. Never use a title to identify an unrelated process.
        clients.sort_by_key(|w| {
            (
                w.title.trim() != "Steam",
                !w.visible,
                w.minimized,
                w.token.clone(),
            )
        });
        clients.truncate(1);
        // No identified main: let execute use the original Steam launch command.
        return clients;
    }
    let mut windows: Vec<_> = data
        .windows
        .iter()
        .filter(|w| matches(button, w))
        .cloned()
        .collect();
    if windows.is_empty() && button.application.mode != ApplicationMode::Launch {
        windows = data
            .hidden_windows
            .iter()
            .filter(|w| w.restorable && matches(button, w))
            .cloned()
            .collect();
    }
    windows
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
    let windows = activation_windows(button, &data);
    let waiting = runtime()
        .pending
        .lock()
        .unwrap()
        .get(&identity)
        .is_some_and(|time| time.elapsed() < Duration::from_secs(12));
    let has_visible_window = windows.iter().any(|window| window.visible);
    // An old window binding may no longer match (browser profile IDs can change).
    // A visible window from the launcher process proves startup has completed,
    // even if it is not safe to select it for activation.
    let started = data
        .windows
        .iter()
        .any(|window| path_key(&window.path) == path_key(&button.target));
    if !has_visible_window && !started && waiting {
        return Ok(outcome(
            "O aplicativo ainda está iniciando. Aguarde alguns segundos.",
        ));
    }
    if has_visible_window || started {
        runtime().pending.lock().unwrap().remove(&identity);
    }
    let launch = button.application.mode == ApplicationMode::Launch;
    // A tray-hidden window is not a minimized window. Frameworks such as WPF
    // keep their own visibility state: forcing SW_RESTORE exposes an empty HWND.
    // Use the original activation command and let the application restore itself.
    if launch || !has_visible_window || (selected.is_none() && identity_needed(button, &windows)) {
        if selected.is_some() {
            return Err("Essa janela foi fechada. Clique novamente no botão.".into());
        }
        crate::actions::execute(button)?;
        let mut pending = runtime().pending.lock().unwrap();
        pending.retain(|_, time| time.elapsed() < Duration::from_secs(12));
        pending.insert(identity, Instant::now());
        return Ok(outcome("Abrindo aplicativo"));
    }
    let selected_explicitly = selected.is_some();
    let chosen = if let Some(token) = selected {
        windows
            .into_iter()
            .find(|w| w.token == token)
            .ok_or("Essa janela mudou ou foi fechada. Clique novamente no botão.")?
    } else {
        // EnumWindows supplies Z order. Prefer the window active before the Deck
        // click, then the foremost visible window belonging to this application.
        let active = unsafe { foreground_token() };
        windows
            .iter()
            .find(|window| Some(window.token.as_str()) == active.as_deref())
            .unwrap_or(&windows[0])
            .clone()
    };
    unsafe {
        let hwnd = HWND(chosen.hwnd as _);
        // Revalidate HWND + PID + process creation + path + app identity immediately.
        let com = CoInitializeEx(None, COINIT_MULTITHREADED).is_ok();
        let current = inspect_window(hwnd, chosen.visible);
        if com {
            CoUninitialize();
        }
        let current = current
            .filter(|w| w.token == chosen.token && w.app_id == chosen.app_id && matches(button, w))
            .ok_or("A janela não está mais disponível.")?;
        if !selected_explicitly
            && button.application.mode == ApplicationMode::Toggle
            && current.visible
            && !current.minimized
            && foreground_token().as_deref() == Some(&current.token)
        {
            let _ = ShowWindowAsync(hwnd, SW_MINIMIZE);
            *runtime().cached.lock().unwrap() = None;
            return Ok(outcome("Aplicativo minimizado"));
        }
        if !current.visible {
            return Err("O aplicativo mudou de estado. Clique novamente para abri-lo.".into());
        }
        if current.minimized {
            if !ShowWindowAsync(hwnd, SW_RESTORE).as_bool() {
                return Err("O Windows não conseguiu restaurar a janela. Tente novamente.".into());
            }
            // ShowWindowAsync posts to the other process. Wait briefly on this worker,
            // not the UI thread, before requesting focus; never report a hidden window as restored.
            let until = Instant::now() + Duration::from_millis(500);
            while IsWindow(Some(hwnd)).as_bool()
                && !IsWindowVisible(hwnd).as_bool()
                && Instant::now() < until
            {
                std::thread::sleep(Duration::from_millis(15));
            }
            if !IsWindow(Some(hwnd)).as_bool() || !IsWindowVisible(hwnd).as_bool() {
                return Err(
                    "O aplicativo não confirmou a restauração da janela. Tente novamente.".into(),
                );
            }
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

// ---------------------------------------------------------------------------
// Closing. Only a normal close request (WM_SYSCOMMAND/SC_CLOSE, the same as the
// title bar X) is ever sent, so the application keeps its own save prompts and
// may decline or minimise to the tray. Processes are never terminated.
// ---------------------------------------------------------------------------
const SHELL_CLASSES: [&str; 4] = ["Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd"];
unsafe fn class_name(hwnd: HWND) -> String {
    let mut buffer = [0u16; 256];
    let length = GetClassNameW(hwnd, &mut buffer).max(0) as usize;
    String::from_utf16_lossy(&buffer[..length])
}
fn explorer_target(button: &DeckButton) -> bool {
    std::path::Path::new(&path_key(&button.target))
        .file_name()
        .is_some_and(|n| n == "explorer.exe")
}
/// Visible, titled top-level windows that a close request may target. A shared
/// browser without a saved identity is refused: it could hit a web app's window.
fn closable_windows(button: &DeckButton, data: &Catalogue) -> Result<Vec<AppWindow>, String> {
    let windows: Vec<_> = data
        .windows
        .iter()
        .filter(|w| w.restorable && matches(button, w))
        .cloned()
        .collect();
    if identity_needed(button, &windows) {
        return Err("Há mais de um aplicativo usando este navegador. Identifique a janela no editor do botão (Compatibilidade e identificação) antes de fechar.".into());
    }
    Ok(windows)
}
/// Posts SC_CLOSE after revalidating the window identity; false if it changed.
unsafe fn request_close(hwnd: HWND, expected: Option<&str>, explorer_only: bool) -> bool {
    if !IsWindow(Some(hwnd)).as_bool() {
        return false;
    }
    let class = class_name(hwnd);
    if SHELL_CLASSES.contains(&class.as_str()) || (explorer_only && class != "CabinetWClass") {
        return false;
    }
    if let Some(token) = expected {
        let com = CoInitializeEx(None, COINIT_MULTITHREADED).is_ok();
        let current = inspect_window(hwnd, true);
        if com {
            CoUninitialize();
        }
        if current.is_none_or(|w| w.token != token) {
            return false;
        }
    }
    PostMessageW(Some(hwnd), WM_SYSCOMMAND, WPARAM(SC_CLOSE as usize), LPARAM(0)).is_ok()
}
/// Waits briefly for the targeted windows to disappear or hide; returns how many remain visible.
fn wait_closed(hwnds: &[usize]) -> usize {
    let visible = || {
        hwnds
            .iter()
            .filter(|h| unsafe {
                let hwnd = HWND(**h as _);
                IsWindow(Some(hwnd)).as_bool() && IsWindowVisible(hwnd).as_bool()
            })
            .count()
    };
    let until = Instant::now() + Duration::from_millis(1500);
    while visible() > 0 && Instant::now() < until {
        std::thread::sleep(Duration::from_millis(30));
    }
    visible()
}
fn close_application(button: &DeckButton) -> Result<Outcome, String> {
    let data = catalogue(true);
    let windows = closable_windows(button, &data)?;
    if windows.is_empty() {
        let tray = data.hidden_windows.iter().any(|w| matches(button, w))
            || data.processes.contains(&path_key(&button.target));
        return Err(if tray {
            "O aplicativo está só na bandeja ou em segundo plano, sem janela para fechar. Para encerrá-lo, use o ícone dele na bandeja do Windows."
        } else {
            "O aplicativo já está fechado."
        }
        .into());
    }
    let explorer_only = explorer_target(button);
    let sent: Vec<usize> = windows
        .iter()
        .filter(|w| unsafe { request_close(HWND(w.hwnd as _), Some(&w.token), explorer_only) })
        .map(|w| w.hwnd)
        .collect();
    if sent.is_empty() {
        return Err("A janela mudou ou não pode ser fechada pelo Deck. Clique novamente no botão.".into());
    }
    let remaining = wait_closed(&sent);
    *runtime().cached.lock().unwrap_or_else(|e| e.into_inner()) = None;
    if remaining > 0 {
        return Ok(outcome(
            "Pedido de fechamento enviado. Se o aplicativo perguntar se deseja salvar, responda na janela dele.",
        ));
    }
    let after = catalogue(true);
    let still_running = after.windows.iter().any(|w| matches(button, w))
        || after.hidden_windows.iter().any(|w| matches(button, w))
        || after.processes.contains(&path_key(&button.target));
    Ok(outcome(if still_running {
        "Janela fechada. O aplicativo continua em execução (por exemplo, na bandeja)."
    } else {
        "Aplicativo fechado"
    }))
}
fn close_folder(button: &DeckButton) -> Result<Outcome, String> {
    let key = folder_key(&button.target);
    let views = folder_windows();
    let frames: Vec<usize> = views
        .iter()
        .filter(|(path, _, hwnd)| *path == key && *hwnd != 0)
        .map(|(_, _, hwnd)| *hwnd)
        .collect();
    if frames.is_empty() {
        return Err("A pasta não está aberta no Explorador.".into());
    }
    // A Windows 11 Explorer frame can hold tabs of other folders: closing the
    // frame would close them too, so only frames showing just this folder are closed.
    let (mut only, shared): (Vec<usize>, Vec<usize>) = frames
        .into_iter()
        .partition(|frame| views.iter().all(|(path, _, hwnd)| hwnd != frame || *path == key));
    only.sort_unstable();
    only.dedup();
    let sent: Vec<usize> = only
        .into_iter()
        .filter(|hwnd| unsafe { request_close(HWND(*hwnd as _), None, true) })
        .collect();
    if sent.is_empty() {
        return Err(if shared.is_empty() {
            "A janela da pasta mudou. Clique novamente no botão."
        } else {
            "A pasta está numa janela do Explorador com outras abas. Feche a aba dela no próprio Explorador."
        }
        .into());
    }
    let remaining = wait_closed(&sent);
    Ok(outcome(if !shared.is_empty() {
        "Janela da pasta fechada. Uma aba dela em janela com outras pastas continua aberta."
    } else if remaining > 0 {
        "Pedido de fechamento enviado ao Explorador."
    } else {
        "Pasta fechada"
    }))
}
pub fn close(button: &DeckButton) -> Result<Outcome, String> {
    let _operation = runtime()
        .operation
        .try_lock()
        .map_err(|_| "Aguarde a ação atual terminar.")?;
    let canonical = canonical_button(button);
    match canonical.kind {
        ActionKind::Application => close_application(&canonical),
        ActionKind::Folder => close_folder(&canonical),
        _ => Err("Este atalho não está ligado a um programa que o Deck possa fechar.".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn close_targets_only_titled_windows_of_this_application() {
        let b = button();
        let mut data = Catalogue::default();
        assert!(closable_windows(&b, &data).unwrap().is_empty());
        let mut helper = view();
        helper.token = "11:20:30".into();
        helper.restorable = false;
        let mut other = view();
        other.token = "12:21:30".into();
        other.path = "D:\\Other\\app.exe".into();
        data.windows = vec![view(), helper, other];
        let targets = closable_windows(&b, &data).unwrap();
        assert_eq!(targets.len(), 1);
        assert_eq!(targets[0].token, "10:20:30");
        // Tray-only windows are never posted a close request.
        data.windows.clear();
        data.hidden_windows.push(view());
        assert!(closable_windows(&b, &data).unwrap().is_empty());
    }
    #[test]
    fn close_refuses_a_shared_browser_without_identity_but_accepts_a_bound_web_app() {
        let mut b = button();
        b.target = "C:\\Browser\\msedge.exe".into();
        let mut plain = view();
        plain.path = b.target.clone();
        let mut pwa = plain.clone();
        pwa.token = "11:20:30".into();
        pwa.app_id = Some("MSEdge._crx_whatsapp".into());
        let data = Catalogue {
            windows: vec![plain, pwa.clone()],
            ..Default::default()
        };
        assert!(closable_windows(&b, &data).is_err());
        b.application.app_id = pwa.app_id.clone();
        let targets = closable_windows(&b, &data).unwrap();
        assert_eq!(targets.len(), 1);
        assert_eq!(targets[0].token, pwa.token);
    }
    #[test]
    fn close_never_targets_urls_or_files() {
        let mut b = button();
        b.kind = ActionKind::Url;
        b.target = "https://example.org/".into();
        assert!(close(&b).is_err());
    }
    #[test]
    #[ignore = "Build scripts/build-wpf-tray-fixture.ps1 first; closes only an isolated WPF fixture"]
    fn native_close_sends_a_normal_close_and_reports_a_tray_application() {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("wpf-tray-fixture.exe");
        std::fs::copy(
            std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("../test-results/fixtures/wpf-tray-fixture.exe"),
            &exe,
        )
        .unwrap();
        let ready = dir.path().join("ready.txt");
        let mut b = button();
        b.target = exe.to_string_lossy().into_owned();
        b.application.mode = ApplicationMode::Toggle;
        b.application.arguments = Some(format!("\"{}\"", ready.display()));
        assert_eq!(close(&b).unwrap_err(), "O aplicativo já está fechado.");
        execute(&b, None).unwrap();
        let deadline = Instant::now() + Duration::from_secs(8);
        while !ready.exists() && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(40));
        }
        let data = std::fs::read_to_string(&ready).unwrap();
        let hwnd = HWND(data.split(':').next().unwrap().parse::<usize>().unwrap() as _);
        let deadline = Instant::now() + Duration::from_secs(3);
        while !unsafe { IsWindowVisible(hwnd).as_bool() } && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        let closed = close(&b);
        let still_window = unsafe { IsWindow(Some(hwnd)).as_bool() };
        let visible = unsafe { IsWindowVisible(hwnd).as_bool() };
        let second = close(&b);
        unsafe {
            let _ = PostMessageW(Some(hwnd), WM_APP + 1, WPARAM(0), LPARAM(0));
        }
        let deadline = Instant::now() + Duration::from_secs(3);
        while unsafe { IsWindow(Some(hwnd)).as_bool() } && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        let closed = closed.unwrap();
        assert!(still_window, "the fixture handles the close itself (tray), not killed");
        assert!(!visible, "the normal close request must reach the window");
        assert!(
            closed.message.contains("continua em execução"),
            "tray app must be reported as still running: {}",
            closed.message
        );
        assert!(
            second.unwrap_err().contains("bandeja"),
            "a tray-only app has no window to close"
        );
    }
    #[test]
    #[ignore = "Uses only the isolated application_fixture executable; build that example first"]
    fn native_bound_application_reopens_and_restores_from_tray() {
        let fixture = std::env::current_exe()
            .unwrap()
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join("examples/application_fixture.exe");
        assert!(
            fixture.is_file(),
            "cargo build --example application_fixture"
        );
        exercise_native_application(fixture, Some("DeckStudio.ApplicationFixture"), false);
    }
    #[test]
    #[ignore = "Build scripts/build-wpf-tray-fixture.ps1 first; uses an isolated WPF app"]
    fn native_wpf_tray_restores_managed_content() {
        let fixture = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../test-results/fixtures/wpf-tray-fixture.exe");
        assert!(fixture.is_file());
        exercise_native_application(fixture, None, true);
    }
    #[test]
    #[ignore = "Build the WPF fixture first; executes only a temporary fake msedge.exe"]
    fn native_edge_shortcut_without_arguments_opens_despite_saved_window_identity() {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("msedge.exe");
        std::fs::copy(
            std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("../test-results/fixtures/wpf-tray-fixture.exe"),
            &exe,
        )
        .unwrap();
        let mut b = button();
        b.target = exe.to_string_lossy().into_owned();
        b.application.mode = ApplicationMode::Toggle;
        b.application.app_id = Some("MSEdge".into());
        let result = execute(&b, None);
        let ready = dir.path().join("ready.txt");
        let deadline = Instant::now() + Duration::from_secs(5);
        while result.is_ok() && !ready.exists() && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        let opened = ready.exists();
        if opened {
            let data = std::fs::read_to_string(&ready).unwrap();
            let hwnd = HWND(data.split(':').next().unwrap().parse::<usize>().unwrap() as _);
            unsafe {
                let _ = PostMessageW(Some(hwnd), WM_APP + 1, WPARAM(0), LPARAM(0));
                let deadline = Instant::now() + Duration::from_secs(3);
                while IsWindow(Some(hwnd)).as_bool() && Instant::now() < deadline {
                    std::thread::sleep(Duration::from_millis(20));
                }
            }
        }
        assert!(
            result.is_ok(),
            "Ordinary browser shortcut must not require parameters: {:?}",
            result.err()
        );
        assert!(opened, "The launch must actually create the fixture window");
    }
    fn exercise_native_application(
        fixture: std::path::PathBuf,
        app_id: Option<&str>,
        managed: bool,
    ) {
        let dir = tempfile::tempdir().unwrap();
        let isolated_fixture = dir.path().join("application_fixture.exe");
        std::fs::copy(&fixture, &isolated_fixture).unwrap();
        let ready = dir.path().join("ready.txt");
        let mut b = button();
        b.target = isolated_fixture.to_string_lossy().into_owned();
        b.application.mode = ApplicationMode::Toggle;
        b.application.app_id = app_id.map(str::to_owned);
        b.application.arguments = Some(format!("\"{}\"", ready.display()));
        struct Cleanup(std::path::PathBuf, String);
        impl Drop for Cleanup {
            fn drop(&mut self) {
                if let Ok(data) = std::fs::read_to_string(&self.0) {
                    let hwnd = HWND(data.split(':').next().unwrap().parse::<usize>().unwrap() as _);
                    unsafe {
                        let mut pid = 0;
                        GetWindowThreadProcessId(hwnd, Some(&mut pid));
                        if !process(pid)
                            .is_some_and(|(path, _)| path_key(&path) == path_key(&self.1))
                        {
                            return;
                        }
                        let _ = PostMessageW(Some(hwnd), WM_APP + 1, WPARAM(0), LPARAM(0));
                        let until = Instant::now() + Duration::from_secs(2);
                        while IsWindow(Some(hwnd)).as_bool() && Instant::now() < until {
                            std::thread::sleep(Duration::from_millis(10));
                        }
                    }
                }
            }
        }
        let _cleanup = Cleanup(ready.clone(), b.target.clone());
        let launched = execute(&b, None);
        assert!(
            launched.is_ok(),
            "closed bound app must launch: {:?}",
            launched.err()
        );
        let deadline = Instant::now() + Duration::from_secs(8);
        while !ready.exists() && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(40));
        }
        let data = std::fs::read_to_string(&ready).unwrap();
        let hwnd = HWND(data.split(':').next().unwrap().parse::<usize>().unwrap() as _);
        let w = catalogue(true)
            .windows
            .into_iter()
            .find(|w| w.hwnd == hwnd.0 as usize)
            .unwrap();
        assert!(
            matches(&canonical_button(&b), &w),
            "fixture must publish its window identity: {:?}",
            w
        );
        execute(&b, Some(w.token)).unwrap();
        unsafe {
            let _ = PostMessageW(Some(hwnd), WM_CLOSE, WPARAM(0), LPARAM(0));
        }
        let deadline = Instant::now() + Duration::from_secs(3);
        while unsafe { IsWindowVisible(hwnd).as_bool() } && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        assert!(!unsafe { IsWindowVisible(hwnd).as_bool() });
        let hidden = catalogue(true)
            .hidden_windows
            .into_iter()
            .find(|w| w.hwnd == hwnd.0 as usize);
        assert!(hidden.is_some(), "fixture must be catalogued as hidden");
        assert!(
            matches(&canonical_button(&b), hidden.as_ref().unwrap()),
            "hidden fixture retains its identity: {:?}",
            hidden
        );
        assert!(hidden.unwrap().restorable);
        let restored = execute(&b, None);
        assert!(
            restored.is_ok(),
            "tray app must restore: {:?}",
            restored.err()
        );
        let restored = restored.unwrap();
        assert!(
            restored.windows.is_empty(),
            "unexpected window chooser: {:?}",
            restored.windows
        );
        let deadline = Instant::now() + Duration::from_secs(3);
        while !unsafe { IsWindowVisible(hwnd).as_bool() } && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        assert!(
            unsafe { IsWindowVisible(hwnd).as_bool() },
            "same tray window must be visible again; action: {}",
            restored.message
        );
        assert_eq!(
            std::fs::read_to_string(&ready).unwrap(),
            data,
            "must not launch a duplicate fixture"
        );
        if managed {
            let deadline = Instant::now() + Duration::from_secs(3);
            while std::fs::read_to_string(ready.with_extension("managed")).unwrap_or_default()
                != "True"
                && Instant::now() < deadline
            {
                std::thread::sleep(Duration::from_millis(30));
            }
            assert_eq!(
                std::fs::read_to_string(ready.with_extension("managed")).unwrap(),
                "True",
                "native window visibility alone must not leave WPF content hidden"
            );
        }
        unsafe {
            let _ = ShowWindowAsync(hwnd, SW_MINIMIZE);
        }
        let deadline = Instant::now() + Duration::from_secs(2);
        while !unsafe { IsIconic(hwnd).as_bool() } && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        assert!(unsafe { IsIconic(hwnd).as_bool() });
        execute(&b, None).unwrap();
        let deadline = Instant::now() + Duration::from_secs(2);
        while unsafe { IsIconic(hwnd).as_bool() } && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        assert!(!unsafe { IsIconic(hwnd).as_bool() });
        unsafe {
            let _ = PostMessageW(Some(hwnd), WM_APP + 1, WPARAM(0), LPARAM(0));
        }
        let deadline = Instant::now() + Duration::from_secs(2);
        while unsafe { IsWindow(Some(hwnd)).as_bool() } && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        assert!(!unsafe { IsWindow(Some(hwnd)).as_bool() });
        std::fs::remove_file(&ready).unwrap();
        let reopened = execute(&b, None).unwrap();
        assert_eq!(reopened.message, "Abrindo aplicativo");
        let duplicate = execute(&b, None).unwrap();
        assert!(
            !duplicate.message.starts_with("Abrindo"),
            "rapid click must not launch twice"
        );
        let deadline = Instant::now() + Duration::from_secs(8);
        while !ready.exists() && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(20));
        }
        assert_ne!(std::fs::read_to_string(&ready).unwrap(), data);
    }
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
            visible: true,
            restorable: true,
        }
    }
    #[test]
    fn registered_app_identity_survives_executable_version_changes() {
        let mut b = button();
        b.target = "shell:AppsFolder\\Example.App_abc!App".into();
        let mut w = view();
        w.path = "C:\\Program Files\\WindowsApps\\Example_2.0\\app.exe".into();
        w.app_id = Some("Example.App_abc!App".into());
        assert!(matches(&b, &w));
        w.path = "C:\\Program Files\\WindowsApps\\Example_3.0\\app.exe".into();
        assert!(matches(&b, &w));
        w.app_id = Some("Example.Other_abc!App".into());
        assert!(!matches(&b, &w));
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
    fn bound_helper_does_not_replace_the_original_launch_command() {
        let mut b = button();
        b.application.mode = ApplicationMode::Toggle;
        b.application.window_path = Some("C:\\Apps\\bin\\ui.exe".into());
        b.application.app_id = Some("Example.Client".into());
        b.application.arguments = Some("--profile=work".into());
        let mut w = view();
        w.path = b.application.window_path.clone().unwrap();
        w.app_id = b.application.app_id.clone();
        assert_eq!(status(&b, &Catalogue::default(), None).state, "closed");
        assert!(matches(&b, &w));
        assert_eq!(b.target, "C:\\Apps\\app.exe");
        assert_eq!(b.application.arguments.as_deref(), Some("--profile=work"));
        w.path = "D:\\Other\\ui.exe".into();
        assert!(!matches(&b, &w));
    }
    #[test]
    fn steam_ui_is_recognized_without_binding_but_games_and_other_installs_are_not() {
        let mut b = button();
        b.target = "C:\\Steam\\steam.exe".into();
        let mut w = view();
        w.path = "C:\\Steam\\bin\\cef\\cef.win7x64\\steamwebhelper.exe".into();
        w.app_id = Some("Valve.Steam.Client".into());
        assert!(matches(&b, &w));
        w.path = "D:\\Steam\\bin\\cef\\steamwebhelper.exe".into();
        assert!(!matches(&b, &w));
        w.path = "C:\\Steam\\steamapps\\common\\Game\\game.exe".into();
        assert!(!matches(&b, &w));
        w.path = "C:\\Steam\\bin\\cef\\steamwebhelper.exe".into();
        b.application.arguments = Some("-applaunch 123".into());
        assert!(
            !matches(&b, &w),
            "a game shortcut must not toggle the Steam client"
        );
    }
    #[test]
    fn steam_restores_identified_main_without_prompting_for_untitled_helper() {
        let mut b = button();
        b.target = "C:\\Steam\\steam.exe".into();
        b.application.mode = ApplicationMode::Toggle;
        let mut main = view();
        main.title = "Steam".into();
        main.path = "C:\\Steam\\bin\\cef\\steamwebhelper.exe".into();
        main.app_id = Some("Valve.Steam.Client".into());
        main.visible = false;
        let mut helper = main.clone();
        helper.token = "11:20:30".into();
        helper.title = "Sem título".into();
        helper.app_id = None;
        let mut data = Catalogue::default();
        data.hidden_windows = vec![helper.clone(), main.clone()];
        let selected = activation_windows(&b, &data);
        assert_eq!(
            selected.len(),
            1,
            "no chooser for Steam and its auxiliary window"
        );
        assert_eq!(selected[0].token, main.token);
        helper.visible = true;
        data.windows = vec![helper];
        data.hidden_windows = vec![main.clone()];
        assert_eq!(
            activation_windows(&b, &data)[0].token,
            main.token,
            "visible helper must not displace hidden main"
        );
        data.hidden_windows.clear();
        assert!(
            activation_windows(&b, &data).is_empty(),
            "no identified main: use original launch command, not a guessed auxiliary"
        );
    }
    #[test]
    fn a_saved_browser_identity_does_not_mark_a_valid_shortcut_unavailable() {
        let mut b = button();
        b.target = "C:\\Browser\\chrome.exe".into();
        b.application.app_id = Some("Chrome._crx_profile".into());
        assert_eq!(status(&b, &Catalogue::default(), None).state, "closed");
        b.application.arguments = Some("--profile-directory=Default --app-id=profile".into());
        assert_eq!(status(&b, &Catalogue::default(), None).state, "closed");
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
    fn shared_browser_without_identity_uses_its_launch_command_instead_of_guessing_a_pwa() {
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
        assert_eq!(status(&b, &data, None).state, "closed");
        data.hidden_windows.clear();
        assert_eq!(status(&b, &data, None).state, "closed");
    }
}
