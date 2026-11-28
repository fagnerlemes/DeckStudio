use crate::model::{BrowserSettings, WidgetKind};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{
    webview::{
        NewWindowResponse, PageLoadEvent, PermissionKind, PermissionResponse, WebviewBuilder,
    },
    Emitter, Manager,
};

// Every tab is its own native child WebView (same profile folder); only the active one is shown.
const MAX_TABS: usize = 8;
// Tabs of browsers that are not on screen (another page/profile) stay alive but paused.
const MAX_PARKED_TABS: usize = 12;
const PAUSE_JS: &str = "document.querySelectorAll('video,audio').forEach(m=>{try{m.pause()}catch(e){}})";
const EXIT_LABEL: &str = "browser-video-exit";
fn tab_label(id: u32) -> String {
    format!("browser-tab-{id}")
}
// Keep Wry's default browser behavior, but never register Deck's own WebViews
// as Windows media-key players. All views sharing a data folder need identical args.
pub const WEBVIEW_ARGUMENTS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,HardwareMediaKeyHandling --autoplay-policy=no-user-gesture-required";
pub fn close_active(app: &tauri::AppHandle) {
    if let Some(view) = app.get_webview(EXIT_LABEL) {
        let _ = view.close();
    }
    close_all_tabs(app);
    close_parked(app, None);
}
// Close every tab WebView and forget the live session (saved tab lists stay on disk).
fn close_all_tabs(app: &tauri::AppHandle) {
    let ids: Vec<u32> = app
        .state::<BrowserState>()
        .0
        .lock()
        .map(|g| g.tabs.iter().map(|t| t.id).collect())
        .unwrap_or_default();
    for id in ids {
        if let Some(view) = app.get_webview(&tab_label(id)) {
            let _ = view.close();
        }
    }
    if let Ok(mut guard) = app.state::<BrowserState>().0.lock() {
        guard.tabs.clear();
        guard.active = 0;
        guard.status = Status::default();
    }
}
fn active_view(app: &tauri::AppHandle) -> Option<tauri::Webview> {
    let id = app.state::<BrowserState>().0.lock().ok()?.active;
    app.get_webview(&tab_label(id))
}
// Copy the active tab into the flat fields the interface already reads.
fn sync_status(guard: &mut Session) {
    guard.status.tabs = guard.tabs.clone();
    guard.status.active_tab = guard.active;
    if let Some(tab) = guard.tabs.iter().find(|t| t.id == guard.active) {
        guard.status.url = tab.url.clone();
        guard.status.title = tab.title.clone();
        guard.status.loading = tab.loading;
    }
}
fn update_tab(app: &tauri::AppHandle, tab: u32, f: impl FnOnce(&mut TabInfo)) {
    if let Ok(mut guard) = app.state::<BrowserState>().0.lock() {
        if let Some(t) = guard.tabs.iter_mut().find(|t| t.id == tab) {
            f(t);
            sync_status(&mut guard);
        }
    }
}
#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabInfo {
    id: u32,
    url: String,
    title: String,
    loading: bool,
}
#[derive(Clone, Serialize, Deserialize)]
struct SavedTabs {
    urls: Vec<String>,
    active: usize,
}
// Sites opened in the Deck's own browser, counted per site (this PC only, not part of the
// panel backup). Shown on the new-tab page next to the pinned sites.
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FrequentSite {
    url: String,
    title: String,
    count: u32,
    last: u64,
}
fn host_key(url: &str) -> Option<String> {
    let parsed = validate_url(url).ok()?;
    Some(parsed.host_str()?.to_ascii_lowercase())
}
fn site_root(url: &str) -> Option<String> {
    let parsed = validate_url(url).ok()?;
    Some(format!("{}/", parsed.origin().ascii_serialization()))
}
fn now_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}
// Count one visit to a site (not for every page of the same site).
fn count_visit(app: &tauri::AppHandle, url: &str) {
    let (Some(host), Some(root)) = (host_key(url), site_root(url)) else {
        return;
    };
    let state_ref = app.state::<BrowserState>();
    let Ok(mut guard) = state_ref.0.lock() else {
        return;
    };
    let entry = guard.frequent.entry(host).or_insert(FrequentSite {
        url: root,
        title: String::new(),
        count: 0,
        last: 0,
    });
    entry.count = entry.count.saturating_add(1);
    entry.last = now_secs();
    if guard.frequent.len() > 200 {
        if let Some(lowest) = guard
            .frequent
            .iter()
            .min_by_key(|(_, s)| (s.count, s.last))
            .map(|(k, _)| k.clone())
        {
            guard.frequent.remove(&lowest);
        }
    }
    guard.frequent_dirty = true;
}
fn count_navigation(app: &tauri::AppHandle, tab: u32, url: &str) {
    let previous = app
        .state::<BrowserState>()
        .0
        .lock()
        .ok()
        .and_then(|g| g.tabs.iter().find(|t| t.id == tab).and_then(|t| host_key(&t.url)));
    if previous.is_some() && previous == host_key(url) {
        return;
    }
    count_visit(app, url);
}
fn note_title(app: &tauri::AppHandle, tab: u32, title: &str) {
    if title.trim().is_empty() {
        return;
    }
    let state_ref = app.state::<BrowserState>();
    let Ok(mut guard) = state_ref.0.lock() else {
        return;
    };
    let Some(host) = guard
        .tabs
        .iter()
        .find(|t| t.id == tab)
        .and_then(|t| host_key(&t.url))
    else {
        return;
    };
    let mut changed = false;
    if let Some(site) = guard.frequent.get_mut(&host) {
        if site.title != title {
            site.title = title.chars().take(80).collect();
            changed = true;
        }
    }
    if changed {
        guard.frequent_dirty = true;
    }
}
fn frequent_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    session_path(app).map(|p| p.with_file_name("browser-frequent.json"))
}
fn save_frequent(app: &tauri::AppHandle) -> Result<(), String> {
    let path = frequent_path(app)?;
    let state = app.state::<BrowserState>();
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    if !guard.frequent_dirty {
        return Ok(());
    }
    crate::storage::atomic_write(
        &path,
        &serde_json::to_vec(&guard.frequent).map_err(|e| e.to_string())?,
    )?;
    guard.frequent_dirty = false;
    Ok(())
}
#[tauri::command]
pub fn browser_frequent(app: tauri::AppHandle, widget_id: String) -> Result<Vec<FrequentSite>, String> {
    let config = settings(&app, &widget_id)?;
    let pinned: std::collections::HashSet<String> = config
        .pins
        .iter()
        .filter_map(|p| host_key(&p.url))
        .collect();
    let state_ref = app.state::<BrowserState>();
    let guard = state_ref.0.lock().map_err(|e| e.to_string())?;
    let mut sites: Vec<(&String, &FrequentSite)> = guard
        .frequent
        .iter()
        .filter(|(host, _)| !pinned.contains(*host))
        .collect();
    sites.sort_by(|a, b| (b.1.count, b.1.last).cmp(&(a.1.count, a.1.last)));
    Ok(sites.into_iter().take(12).map(|(_, s)| s.clone()).collect())
}
#[tauri::command]
pub fn browser_frequent_remove(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let host = host_key(&url).ok_or("Endereço inválido.")?;
    {
        let state_ref = app.state::<BrowserState>();
        let mut guard = state_ref.0.lock().map_err(|e| e.to_string())?;
        guard.frequent.remove(&host);
        guard.frequent_dirty = true;
    }
    save_frequent(&app)
}
// A browser that left the screen: its tab WebViews stay alive, hidden and suspended.
struct Parked {
    tabs: Vec<TabInfo>,
    active: u32,
    at: Instant,
}
#[derive(Default)]
pub struct BrowserState(Mutex<Session>);
#[derive(Default)]
struct Session {
    status: Status,
    tabs: Vec<TabInfo>,
    active: u32,
    next_tab: u32,
    last_tabs: HashMap<String, SavedTabs>,
    frequent: HashMap<String, FrequentSite>,
    frequent_dirty: bool,
    parked: HashMap<String, Parked>,
    last_urls: HashMap<String, String>,
    loaded: bool,
    bounds: Option<Bounds>,
    visible: bool,
    exit_until: Option<Instant>,
    exit_held: bool,
}
#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    id: String,
    url: String,
    title: String,
    loading: bool,
    error: String,
    fullscreen: bool,
    exit_visible: bool,
    tabs: Vec<TabInfo>,
    active_tab: u32,
}
#[derive(Clone, Deserialize)]
pub struct Bounds {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    #[serde(default)]
    radius: f64,
    // Areas (same coordinates as x/y) where an HTML notice must show through.
    // The surface keeps running; only these rectangles are clipped away.
    #[serde(default)]
    cutouts: Vec<Cutout>,
}
#[derive(Clone, Deserialize)]
pub struct Cutout {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}
impl Bounds {
    fn rect(&self) -> Result<tauri::Rect, String> {
        if ![self.x, self.y, self.width, self.height, self.radius]
            .iter()
            .all(|v| v.is_finite() && *v >= 0.0 && *v < 20000.0)
            || self.width < 50.0
            || self.height < 40.0
        {
            return Err("Área do navegador inválida.".into());
        }
        Ok(tauri::Rect {
            position: tauri::LogicalPosition::new(self.x, self.y).into(),
            size: tauri::LogicalSize::new(self.width, self.height).into(),
        })
    }
}
// CSS cannot clip a native child WebView. Apply the same rounded region to
// Wry's dedicated container HWND (never to the application's main window).
#[cfg(windows)]
fn clip_surface(
    app: &tauri::AppHandle,
    view: &tauri::Webview,
    bounds: &Bounds,
) -> Result<(), String> {
    use windows::Win32::{
        Foundation::{HWND, RECT},
        Graphics::Gdi::{
            CombineRgn, CreateRectRgn, CreateRoundRectRgn, DeleteObject, SetWindowRgn, RGN_DIFF,
        },
        UI::WindowsAndMessaging::{GetClientRect, IsChild},
    };
    let main = app
        .get_window("main")
        .ok_or("Janela indisponível")?
        .hwnd()
        .map_err(|e| e.to_string())?
        .0 as usize;
    let bounds = bounds.clone();
    view.with_webview(move |platform| unsafe {
        let mut child = HWND::default();
        if platform.controller().ParentWindow(&mut child).is_err()
            || child.0 as usize == main
            || !IsChild(HWND(main as *mut _), child).as_bool()
        {
            return;
        }
        let mut rect = RECT::default();
        if GetClientRect(child, &mut rect).is_err() {
            return;
        }
        let width = rect.right - rect.left;
        let height = rect.bottom - rect.top;
        let scale = f64::from(width) / bounds.width;
        let diameter = (bounds.radius * scale * 2.0)
            .round()
            .clamp(0.0, f64::from(width.min(height))) as i32;
        let region = CreateRoundRectRgn(0, 0, width + 1, height + 1, diameter, diameter);
        if !region.is_invalid() {
            for cut in bounds.cutouts.iter().take(8) {
                if ![cut.x, cut.y, cut.width, cut.height]
                    .iter()
                    .all(|v| v.is_finite() && v.abs() < 20000.0)
                {
                    continue;
                }
                let left = ((cut.x - bounds.x) * scale).round() as i32;
                let top = ((cut.y - bounds.y) * scale).round() as i32;
                let right = left + (cut.width * scale).round() as i32;
                let bottom = top + (cut.height * scale).round() as i32;
                let hole = CreateRectRgn(left, top, right, bottom);
                if !hole.is_invalid() {
                    let _ = CombineRgn(Some(region), Some(region), Some(hole), RGN_DIFF);
                    let _ = DeleteObject(hole.into());
                }
            }
        }
        if !region.is_invalid() && SetWindowRgn(child, Some(region), true) == 0 {
            let _ = DeleteObject(region.into());
        }
    })
    .map_err(|e| e.to_string())
}
pub fn validate_url(value: &str) -> Result<url::Url, String> {
    if value.len() > 8192 || value.chars().any(char::is_control) {
        return Err("Endereço inválido.".into());
    }
    let url =
        url::Url::parse(value).map_err(|_| "Informe um endereço completo http:// ou https://.")?;
    if !["http", "https"].contains(&url.scheme())
        || url.host_str().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err("Use um site HTTP ou HTTPS, sem credenciais no endereço.".into());
    }
    // The local application origin is never a valid browser destination.
    if ["tauri.localhost", "ipc.localhost"].contains(&url.host_str().unwrap_or("")) {
        return Err("Este endereço é reservado ao aplicativo.".into());
    }
    Ok(url)
}
fn settings(app: &tauri::AppHandle, id: &str) -> Result<BrowserSettings, String> {
    let state = app.state::<crate::AppState>();
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    let store = guard.as_ref().map_err(Clone::clone)?;
    store
        .config
        .as_ref()
        .and_then(|c| c.profiles.iter().find(|p| p.id == c.active_profile_id))
        .and_then(|p| p.pages.iter().find(|pg| pg.id == p.active_page_id))
        .and_then(|p| {
            p.widgets
                .iter()
                .find(|w| w.id == id && w.kind == WidgetKind::Browser)
        })
        .map(|w| w.browser.clone())
        .ok_or("Navegador não encontrado na página ativa.".into())
}
fn session_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    app.state::<crate::AppState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .as_ref()
        .map(|s| s.dir.join("browser-sessions.json"))
        .map_err(Clone::clone)
}
fn remember(app: &tauri::AppHandle, id: &str, value: &str) -> Result<(), String> {
    validate_url(value)?;
    let path = session_path(app)?;
    let state = app.state::<BrowserState>();
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    if guard.last_urls.get(id).is_some_and(|s| s == value) {
        return Ok(());
    }
    let mut next = guard.last_urls.clone();
    // Drop deleted widgets, preserving the last URL of every existing browser.
    let valid_ids: std::collections::HashSet<String> = app
        .state::<crate::AppState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .as_ref()
        .map_err(Clone::clone)?
        .config
        .as_ref()
        .map(|c| {
            c.profiles
                .iter()
                .flat_map(|p| &p.pages)
                .flat_map(|p| &p.widgets)
                .filter(|w| w.kind == WidgetKind::Browser)
                .map(|w| w.id.clone())
                .collect()
        })
        .unwrap_or_default();
    if !valid_ids.contains(id) {
        return Ok(());
    }
    next.retain(|id, _| valid_ids.contains(id));
    next.insert(id.to_string(), value.to_string());
    crate::storage::atomic_write(
        &path,
        &serde_json::to_vec(&next).map_err(|e| e.to_string())?,
    )?;
    guard.last_urls = next;
    Ok(())
}
fn tabs_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    session_path(app).map(|p| p.with_file_name("browser-tabs.json"))
}
// Persist the open tabs of this browser (addresses only) so a page/profile switch
// or a restart brings them back.
fn remember_tabs(app: &tauri::AppHandle, id: &str) -> Result<(), String> {
    let path = tabs_path(app)?;
    let state = app.state::<BrowserState>();
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    if guard.status.id != id {
        return Ok(());
    }
    let urls: Vec<String> = guard
        .tabs
        .iter()
        .filter(|t| validate_url(&t.url).is_ok())
        .map(|t| t.url.clone())
        .collect();
    if urls.is_empty() {
        return Ok(());
    }
    let active = guard
        .tabs
        .iter()
        .filter(|t| validate_url(&t.url).is_ok())
        .position(|t| t.id == guard.active)
        .unwrap_or(0);
    let saved = SavedTabs { urls, active };
    if guard
        .last_tabs
        .get(id)
        .is_some_and(|old| old.urls == saved.urls && old.active == saved.active)
    {
        return Ok(());
    }
    let valid_ids: std::collections::HashSet<String> = app
        .state::<crate::AppState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .as_ref()
        .map_err(Clone::clone)?
        .config
        .as_ref()
        .map(|c| {
            c.profiles
                .iter()
                .flat_map(|p| &p.pages)
                .flat_map(|p| &p.widgets)
                .filter(|w| w.kind == WidgetKind::Browser)
                .map(|w| w.id.clone())
                .collect()
        })
        .unwrap_or_default();
    if !valid_ids.contains(id) {
        return Ok(());
    }
    let mut next = guard.last_tabs.clone();
    next.retain(|key, _| valid_ids.contains(key));
    next.insert(id.to_string(), saved);
    crate::storage::atomic_write(
        &path,
        &serde_json::to_vec(&next).map_err(|e| e.to_string())?,
    )?;
    guard.last_tabs = next;
    Ok(())
}
fn update(app: &tauri::AppHandle, f: impl FnOnce(&mut Status)) {
    if let Ok(mut state) = app.state::<BrowserState>().0.lock() {
        f(&mut state.status);
    }
}
fn refresh_exit(app: &tauri::AppHandle) {
    let Some(overlay) = app.get_webview(EXIT_LABEL) else {
        return;
    };
    let Ok(mut guard) = app.state::<BrowserState>().inner().0.lock() else {
        return;
    };
    let visible = guard.visible
        && guard.status.fullscreen
        && (guard.exit_held || guard.exit_until.is_some_and(|until| until > Instant::now()));
    guard.status.exit_visible = visible;
    let bounds = guard.bounds.clone();
    drop(guard);
    if visible {
        if let Some(b) = bounds {
            let _ = overlay.set_bounds(tauri::Rect {
                position: tauri::LogicalPosition::new(b.x + b.width - 52.0, b.y + 4.0).into(),
                size: tauri::LogicalSize::new(48.0, 48.0).into(),
            });
            let _ = overlay.show();
        }
    } else {
        let _ = overlay.hide();
    }
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct VideoUiMessage {
    kind: String,
}
// A remote page can reveal the icon only. Exit/hover are accepted exclusively
// from our local overlay, which cannot navigate or invoke Tauri commands.
#[cfg(windows)]
fn video_messages(
    app: &tauri::AppHandle,
    view: &tauri::Webview,
    id: &str,
    local: bool,
) -> Result<(), String> {
    let app = app.clone();
    let id = id.to_owned();
    view.with_webview(move |platform| unsafe {
        let Ok(core) = platform.controller().CoreWebView2() else { return };
        let callback = webview2_com::WebMessageReceivedEventHandler::create(Box::new(move |_, args| {
            let Some(args) = args else { return Ok(()) };
            let mut raw = windows::core::PWSTR::null();
            if args.WebMessageAsJson(&mut raw).is_err() { return Ok(()) }
            let text = webview2_com::CoTaskMemPWSTR::from(raw).to_string();
            if text.len() > 120 { return Ok(()) }
            // Wry's shared message handler requires a string payload; other
            // WebView2 handlers must not receive an object and abort dispatch.
            let Ok(encoded) = serde_json::from_str::<String>(&text) else { return Ok(()) };
            let Ok(message) = serde_json::from_str::<VideoUiMessage>(&encoded) else { return Ok(()) };
            let state = app.state::<BrowserState>();
            let Ok(mut guard) = state.0.lock() else { return Ok(()) };
            if guard.status.id != id { return Ok(()) }
            if !guard.status.fullscreen { return Ok(()) }
            match (local, message.kind.as_str()) {
                (false, "deck-studio:reveal-video-exit") | (true, "release") => {
                    guard.exit_until = Some(Instant::now() + Duration::from_millis(3500));
                    guard.exit_held = false;
                },
                (true, "hold") => guard.exit_held = true,
                (true, "exit") => {
                    drop(guard);
                    if let Some(view) = active_view(&app) {
                        let _ = view.eval("if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})");
                        let _ = view.set_focus();
                    }
                    return Ok(());
                },
                _ => return Ok(()),
            }
            drop(guard);
            refresh_exit(&app);
            Ok(())
        }));
        let mut token = 0;
        let _ = core.add_WebMessageReceived(&callback, &mut token);
    }).map_err(|e| e.to_string())
}
#[cfg(windows)]
fn create_exit_overlay(app: &tauri::AppHandle, widget_id: &str) -> Result<(), String> {
    if let Some(old) = app.get_webview(EXIT_LABEL) {
        old.close().map_err(|e| e.to_string())?;
    }
    let origin = app
        .get_webview("main")
        .ok_or("Painel indisponível")?
        .url()
        .map_err(|e| e.to_string())?
        .origin();
    let builder = WebviewBuilder::new(
        EXIT_LABEL,
        tauri::WebviewUrl::App("browser-exit.html".into()),
    )
    .additional_browser_args(WEBVIEW_ARGUMENTS)
    .transparent(true)
    .disable_drag_drop_handler()
    .on_navigation(move |u| u.origin() == origin && u.path() == "/browser-exit.html")
    .on_new_window(|_, _| NewWindowResponse::Deny)
    .on_permission_request(|_, _| PermissionResponse::Deny)
    .on_download(|_, _| false);
    let view = app
        .get_window("main")
        .ok_or("Painel indisponível")?
        .add_child(
            builder,
            tauri::LogicalPosition::new(-100.0, -100.0),
            tauri::LogicalSize::new(48.0, 48.0),
        )
        .map_err(|e| e.to_string())?;
    view.hide().map_err(|e| e.to_string())?;
    video_messages(app, &view, widget_id, true)
}
// Observe the real child state without giving remote pages any native IPC capability.
// ---------------------------------------------------------------------------
// Microphone and camera: the Deck shows its own large prompt instead of the small
// WebView2 bubble. The request waits (deferral) on the UI thread until the user
// answers; a decision already saved in the browser profile is left untouched.
// ---------------------------------------------------------------------------
#[cfg(windows)]
mod permission_prompt {
    use std::{
        cell::RefCell,
        collections::HashMap,
        sync::atomic::{AtomicU32, Ordering},
    };
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Deferral, ICoreWebView2PermissionRequestedEventArgs,
        ICoreWebView2PermissionRequestedEventArgs2, ICoreWebView2PermissionRequestedEventArgs3,
        COREWEBVIEW2_PERMISSION_KIND, COREWEBVIEW2_PERMISSION_KIND_CAMERA,
        COREWEBVIEW2_PERMISSION_KIND_MICROPHONE, COREWEBVIEW2_PERMISSION_STATE,
        COREWEBVIEW2_PERMISSION_STATE_ALLOW, COREWEBVIEW2_PERMISSION_STATE_DEFAULT,
        COREWEBVIEW2_PERMISSION_STATE_DENY,
    };
    use windows::core::Interface;
    static NEXT: AtomicU32 = AtomicU32::new(1);
    thread_local! {
        // COM objects of pending requests; only touched on the UI thread.
        static PENDING: RefCell<HashMap<u32, (ICoreWebView2PermissionRequestedEventArgs, ICoreWebView2Deferral)>> =
            RefCell::new(HashMap::new());
    }
    /// "https://site.com" from a full address; the prompt never shows paths or queries.
    pub fn origin(uri: &str) -> String {
        url::Url::parse(uri)
            .ok()
            .and_then(|u| u.host_str().map(|h| format!("{}://{h}", u.scheme())))
            .unwrap_or_default()
    }
    pub fn observe(app: &tauri::AppHandle, view: &tauri::Webview, widget_id: &str) -> Result<(), String> {
        use tauri::Emitter;
        let app = app.clone();
        let widget = widget_id.to_owned();
        view.with_webview(move |platform| {
            let _ = (|| -> windows::core::Result<()> {
                let core = unsafe { platform.controller().CoreWebView2()? };
                let handler = webview2_com::PermissionRequestedEventHandler::create(Box::new(move |_, args| {
                    let Some(args) = args else { return Ok(()) };
                    let mut kind = COREWEBVIEW2_PERMISSION_KIND::default();
                    let mut state = COREWEBVIEW2_PERMISSION_STATE::default();
                    unsafe {
                        args.PermissionKind(&mut kind)?;
                        args.State(&mut state)?;
                    }
                    let kind = match kind {
                        COREWEBVIEW2_PERMISSION_KIND_MICROPHONE => "microphone",
                        COREWEBVIEW2_PERMISSION_KIND_CAMERA => "camera",
                        _ => return Ok(()),
                    };
                    // Already decided (saved in the profile or set by another handler).
                    if state != COREWEBVIEW2_PERMISSION_STATE_DEFAULT {
                        return Ok(());
                    }
                    let mut raw = windows::core::PWSTR::null();
                    unsafe { args.Uri(&mut raw)? };
                    let uri = webview2_com::CoTaskMemPWSTR::from(raw).to_string();
                    let origin = origin(&uri);
                    if origin.is_empty() {
                        unsafe { args.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)? };
                        return Ok(());
                    }
                    let deferral = unsafe { args.GetDeferral()? };
                    if let Ok(args2) = args.cast::<ICoreWebView2PermissionRequestedEventArgs2>() {
                        unsafe { args2.SetHandled(true)? };
                    }
                    let id = NEXT.fetch_add(1, Ordering::Relaxed);
                    PENDING.with(|p| p.borrow_mut().insert(id, (args, deferral)));
                    let _ = app.emit_to(
                        "main",
                        "browser-permission",
                        serde_json::json!({ "id": id, "origin": origin, "kind": kind, "widgetId": widget }),
                    );
                    Ok(())
                }));
                let mut token = 0;
                unsafe { core.add_PermissionRequested(&handler, &mut token)? };
                Ok(())
            })();
        })
        .map_err(|e| e.to_string())
    }
    /// Completes pending requests. Must run on the UI thread (see `answer`).
    pub fn complete(ids: &[u32], allow: bool, remember: bool) {
        PENDING.with(|p| {
            let mut pending = p.borrow_mut();
            for id in ids {
                let Some((args, deferral)) = pending.remove(id) else { continue };
                unsafe {
                    if let Ok(args3) = args.cast::<ICoreWebView2PermissionRequestedEventArgs3>() {
                        let _ = args3.SetSavesInProfile(remember);
                    }
                    let _ = args.SetState(if allow {
                        COREWEBVIEW2_PERMISSION_STATE_ALLOW
                    } else {
                        COREWEBVIEW2_PERMISSION_STATE_DENY
                    });
                    let _ = deferral.Complete();
                }
            }
        });
    }
}
#[tauri::command]
pub fn browser_permission_answer(
    app: tauri::AppHandle,
    ids: Vec<u32>,
    allow: bool,
    remember: bool,
) -> Result<(), String> {
    if ids.is_empty() || ids.len() > 16 {
        return Err("Pedido de permissão inválido.".into());
    }
    #[cfg(windows)]
    app.run_on_main_thread(move || permission_prompt::complete(&ids, allow, remember))
        .map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    let _ = (app, allow, remember);
    Ok(())
}
#[cfg(windows)]
fn observe_fullscreen(
    app: &tauri::AppHandle,
    view: &tauri::Webview,
    widget_id: &str,
    tab: u32,
) -> Result<(), String> {
    let app = app.clone();
    let id = widget_id.to_owned();
    view.with_webview(move |platform| {
        let registration = (|| -> windows::core::Result<()> {
            let core = unsafe { platform.controller().CoreWebView2()? };
            let callback_app = app.clone();
            let callback_id = id.clone();
            let handler = webview2_com::ContainsFullScreenElementChangedEventHandler::create(
                Box::new(move |sender, _| {
                    let mut fullscreen = windows::core::BOOL::default();
                    unsafe {
                        sender
                            .ok_or_else(windows::core::Error::empty)?
                            .ContainsFullScreenElement(&mut fullscreen)?;
                    }
                    let mut active = false;
                    if let Ok(mut guard) = callback_app.state::<BrowserState>().inner().0.lock() {
                        // Only the visible (active) tab drives the immersive mode.
                        if guard.status.id == callback_id && guard.active == tab {
                            guard.status.fullscreen = fullscreen.as_bool();
                            active = true;
                        }
                    }
                    if active {
                        if let Ok(mut guard) = callback_app.state::<BrowserState>().inner().0.lock() {
                            guard.exit_held = false;
                            guard.exit_until = Some(Instant::now() + Duration::from_millis(3500));
                        }
                        refresh_exit(&callback_app);
                        let _ = callback_app.emit_to(
                            "main",
                            "browser-fullscreen",
                            serde_json::json!({ "id": callback_id, "fullscreen": fullscreen.as_bool() }),
                        );
                    }
                    Ok(())
                }),
            );
            let mut token = 0;
            unsafe { core.add_ContainsFullScreenElementChanged(&handler, &mut token)? };
            // WebView2 retains the handler and releases it with the child WebView.
            Ok(())
        })();
        if registration.is_err() {
            update(&app, |s| {
                if s.id == id {
                    s.error = "Não foi possível ativar o modo de vídeo ampliado.".into();
                }
            });
        }
    })
    .map_err(|e| e.to_string())
}
// Build one tab WebView. The tab must already be registered in the session (so early
// load events find it) and the session lock must not be held.
fn build_tab(
    app: &tauri::AppHandle,
    widget_id: &str,
    tab: u32,
    start: &str,
    bounds: &Bounds,
    zoom: f64,
) -> Result<tauri::Webview, String> {
    let path = session_path(app)?;
    let nav_app = app.clone();
    let popup_app = app.clone();
    let load_app = app.clone();
    let title_app = app.clone();
    let download_app = app.clone();
    let download_widget = widget_id.to_owned();
    let popup_widget = widget_id.to_owned();
    let builder = WebviewBuilder::new(
        tab_label(tab),
        tauri::WebviewUrl::External(validate_url(start)?),
    )
    .data_directory(path.parent().unwrap().join("browser-data"))
    // Keep the embedded video out of Windows' global media-key session.
    .additional_browser_args(WEBVIEW_ARGUMENTS)
    .disable_drag_drop_handler()
    .initialization_script_for_all_frames(include_str!("browser_fullscreen.js"))
    .on_navigation(move |u| {
        let result = validate_url(u.as_str());
        if let Err(e) = &result {
            update(&nav_app, |s| s.error = e.clone());
        }
        result.is_ok()
    })
    // Pop-ups and target=_blank links open as a new tab, like a normal browser.
    .on_new_window(move |url, _| {
        if validate_url(url.as_str()).is_ok() {
            let app = popup_app.clone();
            let widget = popup_widget.clone();
            let target = url.to_string();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = open_tab(app.clone(), widget, Some(target)).await {
                    update(&app, |s| s.error = e);
                }
            });
        }
        NewWindowResponse::Deny
    })
    // Microphone and camera are left undecided here: `permission_prompt` shows the
    // Deck's own prompt (answer optionally saved in the profile); everything else is denied.
    .on_permission_request(|_, kind| match kind {
        PermissionKind::Microphone | PermissionKind::Camera => PermissionResponse::Default,
        _ => PermissionResponse::Deny,
    })
    // Files go straight to the Windows Downloads folder (see browser_download.rs).
    .on_download(move |_, event| {
        crate::browser_download::handle(&download_app, &download_widget, tab, event)
    })
    .on_document_title_changed(move |_, title| {
        update_tab(&title_app, tab, |t| t.title = title.chars().take(200).collect());
        note_title(&title_app, tab, &title);
    })
    .on_page_load(move |_, p| {
        if p.event() == PageLoadEvent::Started {
            count_navigation(&load_app, tab, p.url().as_str());
        }
        update_tab(&load_app, tab, |t| {
            t.loading = p.event() == PageLoadEvent::Started;
            t.url = p.url().to_string();
        })
    });
    let window = app
        .get_window("main")
        .ok_or("Janela principal indisponível.")?;
    let webview = window
        .add_child(
            builder,
            tauri::LogicalPosition::new(bounds.x, bounds.y),
            tauri::LogicalSize::new(bounds.width, bounds.height),
        )
        .map_err(|e| e.to_string())?;
    webview.set_zoom(zoom).map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        clip_surface(app, &webview, bounds)?;
        observe_fullscreen(app, &webview, widget_id, tab)?;
        permission_prompt::observe(app, &webview, widget_id)?;
        video_messages(app, &webview, widget_id, false)?;
        apply_privacy(&webview, read_save_passwords(app));
    }
    Ok(webview)
}
// Show only the active tab (at the stored bounds, clipped) and hide the others.
fn apply_tabs(app: &tauri::AppHandle) -> Result<(), String> {
    let (ids, active, bounds, visible) = {
        let state_ref = app.state::<BrowserState>();
        let guard = state_ref.0.lock().map_err(|e| e.to_string())?;
        (
            guard.tabs.iter().map(|t| t.id).collect::<Vec<_>>(),
            guard.active,
            guard.bounds.clone(),
            guard.visible,
        )
    };
    for id in ids {
        let Some(w) = app.get_webview(&tab_label(id)) else {
            continue;
        };
        if id == active && visible {
            if let Some(b) = &bounds {
                w.set_bounds(b.rect()?).map_err(|e| e.to_string())?;
                #[cfg(windows)]
                clip_surface(app, &w, b)?;
            }
            w.show().map_err(|e| e.to_string())?;
        } else {
            w.hide().map_err(|e| e.to_string())?;
        }
    }
    refresh_exit(app);
    Ok(())
}
#[tauri::command]
pub async fn browser_attach(
    app: tauri::AppHandle,
    widget_id: String,
    bounds: Bounds,
) -> Result<Status, String> {
    bounds.rect()?;
    let config = settings(&app, &widget_id)?;
    let path = session_path(&app)?;
    let tabs_file = tabs_path(&app)?;
    // A different browser still on screen (not expected) is parked first.
    let other_live = {
        let state = app.state::<BrowserState>();
        let guard = state.0.lock().map_err(|e| e.to_string())?;
        !guard.status.id.is_empty() && guard.status.id != widget_id
    };
    if other_live {
        park_current(&app);
    }
    let (urls, active_index) = {
        let state = app.state::<BrowserState>();
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        if !guard.loaded {
            if std::fs::metadata(&path).is_ok_and(|m| m.len() <= 6_000_000) {
                if let Ok(bytes) = std::fs::read(&path) {
                    if let Ok(urls) = serde_json::from_slice::<HashMap<String, String>>(&bytes) {
                        guard.last_urls = urls
                            .into_iter()
                            .filter(|(id, u)| id.len() <= 100 && validate_url(u).is_ok())
                            .take(600)
                            .collect();
                    }
                }
            }
            if std::fs::metadata(&tabs_file).is_ok_and(|m| m.len() <= 6_000_000) {
                if let Ok(bytes) = std::fs::read(&tabs_file) {
                    if let Ok(saved) = serde_json::from_slice::<HashMap<String, SavedTabs>>(&bytes) {
                        guard.last_tabs = saved
                            .into_iter()
                            .filter(|(id, _)| id.len() <= 100)
                            .take(600)
                            .collect();
                    }
                }
            }
            if let Ok(frequent_file) = frequent_path(&app) {
                if std::fs::metadata(&frequent_file).is_ok_and(|m| m.len() <= 2_000_000) {
                    if let Ok(bytes) = std::fs::read(&frequent_file) {
                        if let Ok(saved) =
                            serde_json::from_slice::<HashMap<String, FrequentSite>>(&bytes)
                        {
                            guard.frequent = saved
                                .into_iter()
                                .filter(|(host, s)| host.len() <= 255 && validate_url(&s.url).is_ok())
                                .take(200)
                                .collect();
                        }
                    }
                }
            }
            guard.loaded = true;
        }
        let alive = guard.status.id == widget_id
            && guard
                .tabs
                .iter()
                .any(|t| t.id == guard.active && app.get_webview(&tab_label(t.id)).is_some());
        if alive {
            drop(guard);
            browser_bounds(app.clone(), widget_id.clone(), bounds, true)?;
            if let Some(view) = active_view(&app) {
                view.set_zoom(config.zoom).map_err(|e| e.to_string())?;
            }
            return browser_snapshot(app, widget_id);
        }
        // Coming back to a browser that was parked: same tabs, same pages.
        let viable = guard.parked.get(&widget_id).is_some_and(|p| {
            p.tabs
                .iter()
                .any(|t| t.url.is_empty() || app.get_webview(&tab_label(t.id)).is_some())
        });
        if viable {
            if let Some(parked) = guard.parked.remove(&widget_id) {
                drop(guard);
                return restore_parked(&app, widget_id, bounds, parked, config.zoom);
            }
        } else {
            guard.parked.remove(&widget_id);
        }
        if config.restore_last {
            if let Some(saved) = guard.last_tabs.get(&widget_id) {
                let urls: Vec<String> = saved
                    .urls
                    .iter()
                    .filter(|u| validate_url(u).is_ok())
                    .take(MAX_TABS)
                    .cloned()
                    .collect();
                (urls, saved.active)
            } else {
                (
                    vec![guard
                        .last_urls
                        .get(&widget_id)
                        .cloned()
                        .unwrap_or_default()],
                    0,
                )
            }
        } else {
            // A fresh browser opens on the new-tab page (an empty address, no WebView yet).
            (vec![String::new()], 0)
        }
    };
    let urls = if urls.is_empty() {
        vec![String::new()]
    } else {
        urls
    };
    let active_index = active_index.min(urls.len() - 1);
    close_all_tabs(&app);
    {
        let state_ref = app.state::<BrowserState>();
        let mut guard = state_ref.0.lock().map_err(|e| e.to_string())?;
        guard.status = Status {
            id: widget_id.clone(),
            ..Default::default()
        };
        guard.tabs.clear();
        guard.next_tab = guard.next_tab.max(1);
        guard.bounds = Some(bounds.clone());
        guard.visible = true;
    }
    for (index, url) in urls.iter().enumerate() {
        let id = {
            let state_ref = app.state::<BrowserState>();
            let mut guard = state_ref.0.lock().map_err(|e| e.to_string())?;
            let id = guard.next_tab;
            guard.next_tab += 1;
            guard.tabs.push(TabInfo {
                id,
                url: url.clone(),
                title: String::new(),
                loading: !url.is_empty(),
            });
            if index == active_index {
                guard.active = id;
            }
            sync_status(&mut guard);
            id
        };
        if url.is_empty() {
            continue;
        }
        if let Err(e) = build_tab(&app, &widget_id, id, url, &bounds, config.zoom) {
            if let Ok(mut guard) = app.state::<BrowserState>().0.lock() {
                guard.tabs.retain(|t| t.id != id);
                if guard.active == id {
                    guard.active = guard.tabs.first().map(|t| t.id).unwrap_or(0);
                }
                sync_status(&mut guard);
            }
            if index == 0 && urls.len() == 1 {
                return Err(e);
            }
        }
    }
    if app
        .state::<BrowserState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .tabs
        .is_empty()
    {
        return Err("Não foi possível abrir o navegador.".into());
    }
    apply_tabs(&app)?;
    #[cfg(windows)]
    create_exit_overlay(&app, &widget_id)?;
    browser_snapshot(app, widget_id)
}
// New tab (home page or a given address). Async: creating a WebView from a sync
// command can deadlock on Windows.
async fn open_tab(
    app: tauri::AppHandle,
    widget_id: String,
    url: Option<String>,
) -> Result<(), String> {
    let config = settings(&app, &widget_id)?;
    // A new tab without an address is the new-tab page (the interface draws it): no WebView
    // exists until a site is chosen.
    let Some(address) = url else {
        {
            let state_ref = app.state::<BrowserState>();
            let mut guard = state_ref.0.lock().map_err(|e| e.to_string())?;
            if guard.status.id != widget_id {
                return Err("Navegador indisponível.".into());
            }
            if guard.tabs.len() >= MAX_TABS {
                return Err(format!("Limite de {MAX_TABS} abas atingido. Feche alguma aba."));
            }
            let id = guard.next_tab.max(1);
            guard.next_tab = id + 1;
            guard.tabs.push(TabInfo {
                id,
                url: String::new(),
                title: String::new(),
                loading: false,
            });
            guard.active = id;
            guard.status.fullscreen = false;
            sync_status(&mut guard);
        }
        return apply_tabs(&app);
    };
    let start = validate_url(&address)?.to_string();
    let (id, bounds) = {
        let state_ref = app.state::<BrowserState>();
        let mut guard = state_ref.0.lock().map_err(|e| e.to_string())?;
        if guard.status.id != widget_id {
            return Err("Navegador indisponível.".into());
        }
        if guard.tabs.len() >= MAX_TABS {
            return Err(format!("Limite de {MAX_TABS} abas atingido. Feche alguma aba."));
        }
        let bounds = guard.bounds.clone().ok_or("Navegador ainda não aberto.")?;
        let id = guard.next_tab.max(1);
        guard.next_tab = id + 1;
        guard.tabs.push(TabInfo {
            id,
            url: start.clone(),
            title: String::new(),
            loading: true,
        });
        guard.active = id;
        sync_status(&mut guard);
        (id, bounds)
    };
    match build_tab(&app, &widget_id, id, &start, &bounds, config.zoom) {
        Ok(view) => {
            apply_tabs(&app)?;
            let _ = view.set_focus();
            count_visit(&app, &start);
            Ok(())
        }
        Err(e) => {
            if let Ok(mut guard) = app.state::<BrowserState>().0.lock() {
                guard.tabs.retain(|t| t.id != id);
                guard.active = guard.tabs.last().map(|t| t.id).unwrap_or(0);
                sync_status(&mut guard);
            }
            let _ = apply_tabs(&app);
            Err(e)
        }
    }
}
#[tauri::command]
pub async fn browser_tab(
    app: tauri::AppHandle,
    widget_id: String,
    action: String,
    tab: Option<u32>,
    url: Option<String>,
) -> Result<Status, String> {
    settings(&app, &widget_id)?;
    match action.as_str() {
        "new" => open_tab(app.clone(), widget_id.clone(), url).await?,
        // Load an address in the active tab: creates the WebView of a new-tab page.
        "open" => {
            let target = validate_url(url.as_deref().ok_or("Informe o endereço.")?)?.to_string();
            let config = settings(&app, &widget_id)?;
            let (id, bounds) = {
                let state_ref = app.state::<BrowserState>();
                let guard = state_ref.0.lock().map_err(|e| e.to_string())?;
                if guard.status.id != widget_id {
                    return Err("Navegador indisponível.".into());
                }
                (
                    guard.active,
                    guard.bounds.clone().ok_or("Navegador ainda não aberto.")?,
                )
            };
            if let Some(view) = app.get_webview(&tab_label(id)) {
                view.navigate(validate_url(&target)?).map_err(|e| e.to_string())?;
            } else {
                update_tab(&app, id, |t| {
                    t.url = target.clone();
                    t.loading = true;
                });
                match build_tab(&app, &widget_id, id, &target, &bounds, config.zoom) {
                    Ok(view) => {
                        apply_tabs(&app)?;
                        let _ = view.set_focus();
                        count_visit(&app, &target);
                    }
                    Err(e) => {
                        update_tab(&app, id, |t| {
                            t.url.clear();
                            t.loading = false;
                        });
                        return Err(e);
                    }
                }
            }
        }
        "activate" => {
            let id = tab.ok_or("Informe a aba.")?;
            {
                let state_ref = app.state::<BrowserState>();
                let mut guard = state_ref.0.lock().map_err(|e| e.to_string())?;
                if guard.status.id != widget_id || !guard.tabs.iter().any(|t| t.id == id) {
                    return Err("Aba indisponível.".into());
                }
                guard.active = id;
                guard.status.fullscreen = false;
                sync_status(&mut guard);
            }
            apply_tabs(&app)?;
            if let Some(view) = active_view(&app) {
                let _ = view.set_focus();
            }
        }
        "close" => {
            let id = tab.ok_or("Informe a aba.")?;
            let empty;
            {
                let state_ref = app.state::<BrowserState>();
                let mut guard = state_ref.0.lock().map_err(|e| e.to_string())?;
                if guard.status.id != widget_id {
                    return Err("Navegador indisponível.".into());
                }
                let Some(position) = guard.tabs.iter().position(|t| t.id == id) else {
                    return Err("Aba indisponível.".into());
                };
                guard.tabs.remove(position);
                if guard.active == id {
                    // Like Chrome/Edge: the neighbor takes over.
                    guard.active = guard
                        .tabs
                        .get(position.min(guard.tabs.len().saturating_sub(1)))
                        .map(|t| t.id)
                        .unwrap_or(0);
                    guard.status.fullscreen = false;
                }
                empty = guard.tabs.is_empty();
                sync_status(&mut guard);
            }
            if let Some(view) = app.get_webview(&tab_label(id)) {
                let _ = view.close();
            }
            if empty {
                open_tab(app.clone(), widget_id.clone(), None).await?;
            } else {
                apply_tabs(&app)?;
            }
        }
        _ => return Err("Ação de aba inválida.".into()),
    }
    browser_snapshot(app, widget_id)
}
#[tauri::command]
pub fn browser_bounds(
    app: tauri::AppHandle,
    widget_id: String,
    bounds: Bounds,
    visible: bool,
) -> Result<(), String> {
    {
        let state_ref = app.state::<BrowserState>();
        let mut guard = state_ref.0.lock().map_err(|e| e.to_string())?;
        if guard.status.id != widget_id {
            return Ok(());
        }
        guard.bounds = Some(bounds.clone());
        guard.visible = visible;
    }
    if visible {
        settings(&app, &widget_id)?;
        bounds.rect()?;
    }
    apply_tabs(&app)
}
#[tauri::command]
pub fn browser_snapshot(app: tauri::AppHandle, widget_id: String) -> Result<Status, String> {
    settings(&app, &widget_id)?;
    refresh_exit(&app);
    let active = {
        let state_ref = app.state::<BrowserState>();
        let guard = state_ref.0.lock().map_err(|e| e.to_string())?;
        if guard.status.id != widget_id {
            return Err("Navegador ainda não aberto.".into());
        }
        guard.active
    };
    let mut remembered = None;
    if let Some(w) = active_view(&app) {
        if let Ok(url) = w.url() {
            if validate_url(url.as_str()).is_ok() {
                update_tab(&app, active, |t| t.url = url.to_string());
                remembered = Some(url.to_string());
            }
        }
    }
    let mut error = None;
    if let Some(url) = remembered {
        if let Err(e) = remember(&app, &widget_id, &url) {
            error = Some(format!("Não foi possível salvar a última página: {e}"));
        }
        if let Err(e) = remember_tabs(&app, &widget_id) {
            error = Some(format!("Não foi possível salvar as abas: {e}"));
        }
    }
    let _ = save_frequent(&app);
    let mut status = app
        .state::<BrowserState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .status
        .clone();
    if let Some(e) = error {
        status.error = e;
    }
    Ok(status)
}
// WebView2's document.visibilityState does not reliably reflect an embedded
// controller being hidden. Native regression tests query the controller itself.
// This read-only command is excluded from release builds and remote webviews.
#[cfg(debug_assertions)]
#[tauri::command]
pub async fn browser_native_visibility(app: tauri::AppHandle) -> Result<bool, String> {
    let view = active_view(&app).ok_or("Navegador indisponível")?;
    let (send, receive) = std::sync::mpsc::sync_channel(1);
    view.with_webview(move |platform| unsafe {
        let mut visible = windows::core::BOOL::default();
        let result = platform
            .controller()
            .IsVisible(&mut visible)
            .map(|_| visible.as_bool())
            .map_err(|e| e.to_string());
        let _ = send.send(result);
    })
    .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        receive
            .recv_timeout(Duration::from_secs(3))
            .map_err(|e| e.to_string())?
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub fn browser_action(
    app: tauri::AppHandle,
    widget_id: String,
    action: String,
    url: Option<String>,
) -> Result<(), String> {
    let config = settings(&app, &widget_id)?;
    {
        let state_ref = app.state::<BrowserState>();
        let guard = state_ref.0.lock().map_err(|e| e.to_string())?;
        if guard.status.id != widget_id {
            return Err("Navegador indisponível.".into());
        }
    }
    let w = active_view(&app).ok_or("Navegador ainda não aberto.")?;
    update(&app, |s| s.error.clear());
    match action.as_str() {
        "navigate" => w.navigate(validate_url(url.as_deref().ok_or("Informe o endereço.")?)?),
        "home" => w.navigate(validate_url(&config.home_url)?),
        "back" => w.eval("history.back()"),
        "forward" => w.eval("history.forward()"),
        "reload" => w.reload(),
        "zoom" => w.set_zoom(config.zoom),
        "external" => {
            return crate::actions::shell_open(
                validate_url(w.url().map_err(|e| e.to_string())?.as_str())?.as_str(),
            );
        }
        _ => return Err("Ação de navegador inválida.".into()),
    }
    .map_err(|e| e.to_string())
}
#[tauri::command]
// discard: close the tabs for good (used by Tentar novamente). Otherwise the browser is parked.
pub fn browser_close(
    app: tauri::AppHandle,
    widget_id: String,
    discard: Option<bool>,
) -> Result<(), String> {
    let is_current = app
        .state::<BrowserState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .status
        .id
        == widget_id;
    if is_current && !discard.unwrap_or(false) {
        park_current(&app);
        return Ok(());
    }
    if is_current {
        let _ = remember_tabs(&app, &widget_id);
        if let Some(w) = active_view(&app) {
            if let Ok(url) = w.url() {
                let _ = remember(&app, &widget_id, url.as_str());
            }
        }
        if let Some(view) = app.get_webview(EXIT_LABEL) {
            let _ = view.close();
        }
        close_all_tabs(&app);
    }
    Ok(())
}
// ---- Keeping tabs alive while another page/profile is shown ----
fn close_tabs(app: &tauri::AppHandle, tabs: &[TabInfo]) {
    for tab in tabs {
        if let Some(view) = app.get_webview(&tab_label(tab.id)) {
            let _ = view.close();
        }
    }
}
// Close parked sessions: all of them, or only the ones whose widget is not in `keep`.
fn close_parked(app: &tauri::AppHandle, keep: Option<&std::collections::HashSet<String>>) {
    let removed: Vec<Parked> = {
        let state = app.state::<BrowserState>();
        let Ok(mut guard) = state.0.lock() else {
            return;
        };
        let doomed: Vec<String> = guard
            .parked
            .keys()
            .filter(|id| keep.is_none_or(|ids| !ids.contains(*id)))
            .cloned()
            .collect();
        doomed.iter().filter_map(|id| guard.parked.remove(id)).collect()
    };
    for parked in removed {
        close_tabs(app, &parked.tabs);
    }
}
// Called when the configuration changes: a deleted browser widget (or page/profile) takes
// its tabs with it.
pub fn prune(app: &tauri::AppHandle, valid: &std::collections::HashSet<String>) {
    close_parked(app, Some(valid));
    let gone = {
        let state = app.state::<BrowserState>();
        state
            .0
            .lock()
            .map(|g| !g.status.id.is_empty() && !valid.contains(&g.status.id))
            .unwrap_or(false)
    };
    if gone {
        if let Some(view) = app.get_webview(EXIT_LABEL) {
            let _ = view.close();
        }
        close_all_tabs(app);
    }
}
#[cfg(windows)]
fn suspend_view(view: &tauri::Webview) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_3;
    use windows_core::Interface;
    let _ = view.eval(PAUSE_JS);
    let _ = view.hide();
    let _ = view.with_webview(|platform| unsafe {
        let Ok(core) = platform.controller().CoreWebView2() else {
            return;
        };
        let Ok(core3) = core.cast::<ICoreWebView2_3>() else {
            return;
        };
        let handler = webview2_com::TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(())));
        let _ = core3.TrySuspend(&handler);
    });
}
#[cfg(windows)]
fn resume_view(view: &tauri::Webview) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_3;
    use windows_core::Interface;
    let _ = view.with_webview(|platform| unsafe {
        let Ok(core) = platform.controller().CoreWebView2() else {
            return;
        };
        if let Ok(core3) = core.cast::<ICoreWebView2_3>() {
            let _ = core3.Resume();
        }
    });
}
// The browser leaves the screen: remember its tabs, pause the pages and keep them in memory.
fn park_current(app: &tauri::AppHandle) {
    let widget = {
        let state = app.state::<BrowserState>();
        let Ok(guard) = state.0.lock() else {
            return;
        };
        if guard.status.id.is_empty() || guard.tabs.is_empty() {
            return;
        }
        guard.status.id.clone()
    };
    let _ = remember_tabs(app, &widget);
    if let Some(overlay) = app.get_webview(EXIT_LABEL) {
        let _ = overlay.close();
    }
    let (tabs, active) = {
        let state = app.state::<BrowserState>();
        let Ok(mut guard) = state.0.lock() else {
            return;
        };
        let tabs = std::mem::take(&mut guard.tabs);
        let active = guard.active;
        guard.active = 0;
        guard.status = Status::default();
        (tabs, active)
    };
    #[cfg(windows)]
    for tab in &tabs {
        if let Some(view) = app.get_webview(&tab_label(tab.id)) {
            if crate::browser_download::active_in_tab(tab.id) {
                // Downloading: hidden and muted, but not suspended.
                let _ = view.eval(PAUSE_JS);
                let _ = view.hide();
            } else {
                suspend_view(&view);
            }
        }
    }
    let evicted: Vec<Parked> = {
        let state = app.state::<BrowserState>();
        let Ok(mut guard) = state.0.lock() else {
            return;
        };
        guard.parked.insert(
            widget,
            Parked {
                tabs,
                active,
                at: Instant::now(),
            },
        );
        let mut evicted = Vec::new();
        // Memory cap: the oldest parked browsers go first.
        while guard.parked.values().map(|p| p.tabs.len()).sum::<usize>() > MAX_PARKED_TABS {
            let Some(oldest) = guard
                .parked
                .iter()
                .min_by_key(|(_, p)| p.at)
                .map(|(id, _)| id.clone())
            else {
                break;
            };
            if let Some(p) = guard.parked.remove(&oldest) {
                evicted.push(p);
            }
        }
        evicted
    };
    for parked in evicted {
        close_tabs(app, &parked.tabs);
    }
}
// Bring a parked browser back exactly as it was.
fn restore_parked(
    app: &tauri::AppHandle,
    widget_id: String,
    bounds: Bounds,
    parked: Parked,
    zoom: f64,
) -> Result<Status, String> {
    let live: Vec<TabInfo> = parked
        .tabs
        .iter()
        .filter(|t| t.url.is_empty() || app.get_webview(&tab_label(t.id)).is_some())
        .cloned()
        .collect();
    if live.is_empty() {
        close_tabs(app, &parked.tabs);
        return Err("parked-empty".into());
    }
    {
        let state = app.state::<BrowserState>();
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        guard.status = Status {
            id: widget_id.clone(),
            ..Default::default()
        };
        guard.active = if live.iter().any(|t| t.id == parked.active) {
            parked.active
        } else {
            live[0].id
        };
        guard.tabs = live.clone();
        guard.bounds = Some(bounds);
        guard.visible = true;
        sync_status(&mut guard);
    }
    #[cfg(windows)]
    for tab in &live {
        if let Some(view) = app.get_webview(&tab_label(tab.id)) {
            resume_view(&view);
        }
    }
    apply_tabs(app)?;
    #[cfg(windows)]
    create_exit_overlay(app, &widget_id)?;
    if let Some(view) = active_view(app) {
        let _ = view.set_zoom(zoom);
    }
    browser_snapshot(app.clone(), widget_id)
}
// ---- Privacy: password saving and clearing browsing data ----
fn privacy_file(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    session_path(app).map(|p| p.with_file_name("browser-privacy.json"))
}
// Saved passwords are off until the user turns them on (a preference of this PC, not part of
// the panel backup).
fn read_save_passwords(app: &tauri::AppHandle) -> bool {
    privacy_file(app)
        .ok()
        .and_then(|p| std::fs::read(p).ok())
        .and_then(|b| serde_json::from_slice::<serde_json::Value>(&b).ok())
        .and_then(|v| v["savePasswords"].as_bool())
        .unwrap_or(false)
}
#[cfg(windows)]
fn apply_privacy(view: &tauri::Webview, save_passwords: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Settings4;
    use windows_core::Interface;
    let _ = view.with_webview(move |platform| unsafe {
        let Ok(core) = platform.controller().CoreWebView2() else {
            return;
        };
        let Ok(settings) = core.Settings() else {
            return;
        };
        if let Ok(settings4) = settings.cast::<ICoreWebView2Settings4>() {
            let _ = settings4.SetIsPasswordAutosaveEnabled(save_passwords);
            // Addresses and cards are never offered for autofill.
            let _ = settings4.SetIsGeneralAutofillEnabled(false);
        }
    });
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivacyState {
    save_passwords: bool,
}
#[tauri::command]
pub fn browser_privacy_state(app: tauri::AppHandle) -> Result<PrivacyState, String> {
    Ok(PrivacyState {
        save_passwords: read_save_passwords(&app),
    })
}
fn all_tab_ids(app: &tauri::AppHandle) -> Vec<u32> {
    let state = app.state::<BrowserState>();
    let Ok(guard) = state.0.lock() else {
        return Vec::new();
    };
    guard
        .tabs
        .iter()
        .map(|t| t.id)
        .chain(guard.parked.values().flat_map(|p| p.tabs.iter().map(|t| t.id)))
        .collect()
}
#[tauri::command]
pub fn browser_privacy_set(
    app: tauri::AppHandle,
    save_passwords: bool,
) -> Result<PrivacyState, String> {
    crate::storage::atomic_write(
        &privacy_file(&app)?,
        &serde_json::to_vec(&serde_json::json!({ "savePasswords": save_passwords }))
            .map_err(|e| e.to_string())?,
    )?;
    #[cfg(windows)]
    for id in all_tab_ids(&app) {
        if let Some(view) = app.get_webview(&tab_label(id)) {
            apply_privacy(&view, save_passwords);
        }
    }
    Ok(PrivacyState { save_passwords })
}
// A hidden WebView on the browser's profile, used only to reach it when no tab is open.
fn temp_profile_view(app: &tauri::AppHandle) -> Result<tauri::Webview, String> {
    if let Some(old) = app.get_webview("browser-clear") {
        let _ = old.close();
    }
    let path = session_path(app)?;
    let builder = WebviewBuilder::new(
        "browser-clear",
        tauri::WebviewUrl::External(url::Url::parse("about:blank").map_err(|e| e.to_string())?),
    )
    .data_directory(path.parent().unwrap().join("browser-data"))
    .additional_browser_args(WEBVIEW_ARGUMENTS)
    .on_permission_request(|_, _| PermissionResponse::Deny);
    let view = app
        .get_window("main")
        .ok_or("Janela principal indisponível.")?
        .add_child(
            builder,
            tauri::LogicalPosition::new(-200.0, -200.0),
            tauri::LogicalSize::new(10.0, 10.0),
        )
        .map_err(|e| e.to_string())?;
    let _ = view.hide();
    Ok(view)
}
// kinds: logins (cookies and site data), cache, history, passwords, permissions, deck
// (most visited and saved icons) and all.
#[tauri::command]
pub async fn browser_clear(app: tauri::AppHandle, kinds: Vec<String>) -> Result<(), String> {
    #[cfg(not(windows))]
    {
        let _ = (app, kinds);
        return Err("Disponível apenas no Windows.".into());
    }
    #[cfg(windows)]
    {
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            ICoreWebView2Profile2, ICoreWebView2_13, COREWEBVIEW2_BROWSING_DATA_KINDS,
            COREWEBVIEW2_BROWSING_DATA_KINDS_ALL_PROFILE, COREWEBVIEW2_BROWSING_DATA_KINDS_ALL_SITE,
            COREWEBVIEW2_BROWSING_DATA_KINDS_BROWSING_HISTORY,
            COREWEBVIEW2_BROWSING_DATA_KINDS_DISK_CACHE,
            COREWEBVIEW2_BROWSING_DATA_KINDS_DOWNLOAD_HISTORY,
            COREWEBVIEW2_BROWSING_DATA_KINDS_GENERAL_AUTOFILL,
            COREWEBVIEW2_BROWSING_DATA_KINDS_PASSWORD_AUTOSAVE,
            COREWEBVIEW2_BROWSING_DATA_KINDS_SETTINGS,
        };
        use windows_core::Interface;
        let mut mask = 0i32;
        let mut deck = false;
        let mut reload = false;
        for kind in &kinds {
            match kind.as_str() {
                "logins" => {
                    mask |= COREWEBVIEW2_BROWSING_DATA_KINDS_ALL_SITE.0;
                    reload = true;
                }
                "cache" => mask |= COREWEBVIEW2_BROWSING_DATA_KINDS_DISK_CACHE.0,
                "history" => {
                    mask |= COREWEBVIEW2_BROWSING_DATA_KINDS_BROWSING_HISTORY.0
                        | COREWEBVIEW2_BROWSING_DATA_KINDS_DOWNLOAD_HISTORY.0
                }
                "passwords" => {
                    mask |= COREWEBVIEW2_BROWSING_DATA_KINDS_PASSWORD_AUTOSAVE.0
                        | COREWEBVIEW2_BROWSING_DATA_KINDS_GENERAL_AUTOFILL.0
                }
                "permissions" => mask |= COREWEBVIEW2_BROWSING_DATA_KINDS_SETTINGS.0,
                "deck" => deck = true,
                "all" => {
                    mask |= COREWEBVIEW2_BROWSING_DATA_KINDS_ALL_PROFILE.0;
                    deck = true;
                    reload = true;
                }
                _ => return Err("Tipo de dado inválido.".into()),
            }
        }
        if mask == 0 && !deck {
            return Err("Escolha o que limpar.".into());
        }
        if mask != 0 {
            let (existing, temp) = match all_tab_ids(&app)
                .into_iter()
                .find_map(|id| app.get_webview(&tab_label(id)))
            {
                Some(view) => (view, false),
                None => (temp_profile_view(&app)?, true),
            };
            let (tx, rx) = std::sync::mpsc::sync_channel::<Result<(), String>>(1);
            let sender = tx.clone();
            existing
                .with_webview(move |platform| unsafe {
                    let outcome = (|| -> windows::core::Result<()> {
                        let core = platform.controller().CoreWebView2()?;
                        let profile = core
                            .cast::<ICoreWebView2_13>()?
                            .Profile()?
                            .cast::<ICoreWebView2Profile2>()?;
                        let done = sender.clone();
                        let handler = webview2_com::ClearBrowsingDataCompletedHandler::create(
                            Box::new(move |result| {
                                let _ = done.send(result.map_err(|e| e.to_string()));
                                Ok(())
                            }),
                        );
                        profile.ClearBrowsingData(COREWEBVIEW2_BROWSING_DATA_KINDS(mask), &handler)
                    })();
                    if let Err(e) = outcome {
                        let _ = sender.send(Err(e.to_string()));
                    }
                })
                .map_err(|e| e.to_string())?;
            let result = tauri::async_runtime::spawn_blocking(move || {
                rx.recv_timeout(Duration::from_secs(60))
                    .map_err(|_| "A limpeza demorou demais.".to_string())?
            })
            .await
            .map_err(|e| e.to_string())?;
            if temp {
                let _ = existing.close();
            }
            result?;
        }
        if deck {
            {
                let state = app.state::<BrowserState>();
                let mut guard = state.0.lock().map_err(|e| e.to_string())?;
                guard.frequent.clear();
                guard.frequent_dirty = true;
            }
            let _ = save_frequent(&app);
            if let Ok(dir) = app.path().app_local_data_dir() {
                let _ = std::fs::remove_dir_all(dir.join("browser-icons"));
            }
        }
        if reload {
            // Open pages learn they were signed out.
            let ids: Vec<u32> = {
                let state = app.state::<BrowserState>();
                let guard = state.0.lock().map_err(|e| e.to_string())?;
                guard.tabs.iter().filter(|t| !t.url.is_empty()).map(|t| t.id).collect()
            };
            for id in ids {
                if let Some(view) = app.get_webview(&tab_label(id)) {
                    let _ = view.reload();
                }
            }
        }
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn browser_rejects_local_protocols_and_credentials() {
        for url in [
            "javascript:alert(1)",
            "file:///C:/Windows/win.ini",
            "data:text/html,test",
            "https://name:pass@example.org",
            "http://tauri.localhost",
            "http://ipc.localhost",
        ] {
            assert!(validate_url(url).is_err(), "{url}");
        }
        for url in [
            "https://www.youtube.com/watch?v=abc",
            "http://127.0.0.1:4567/test",
        ] {
            assert!(validate_url(url).is_ok());
        }
    }
}
