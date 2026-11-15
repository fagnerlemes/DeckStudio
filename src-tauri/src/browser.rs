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
    // Microphone and camera show WebView2's own per-site prompt (the answer is remembered
    // in the browser profile); every other permission stays denied.
    .on_permission_request(|_, kind| match kind {
        PermissionKind::Microphone | PermissionKind::Camera => PermissionResponse::Default,
        _ => PermissionResponse::Deny,
    })
    .on_download(move |_, _| {
        update(&download_app, |s| {
            s.error = "Para baixar arquivos, use Abrir no navegador.".into()
        });
        false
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
        video_messages(app, &webview, widget_id, false)?;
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
                        .unwrap_or(config.home_url.clone())],
                    0,
                )
            }
        } else {
            (vec![config.home_url.clone()], 0)
        }
    };
    let urls = if urls.is_empty() {
        vec![config.home_url.clone()]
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
        guard.next_tab = 1;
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
                loading: true,
            });
            if index == active_index {
                guard.active = id;
            }
            sync_status(&mut guard);
            id
        };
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
pub fn browser_close(app: tauri::AppHandle, widget_id: String) -> Result<(), String> {
    let is_current = app
        .state::<BrowserState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .status
        .id
        == widget_id;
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
}#[cfg(test)]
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
