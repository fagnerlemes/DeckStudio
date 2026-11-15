use crate::model::{BrowserSettings, WidgetKind};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{
    webview::{NewWindowResponse, PageLoadEvent, PermissionResponse, WebviewBuilder},
    Emitter, Manager,
};

const LABEL: &str = "browser-surface";
const EXIT_LABEL: &str = "browser-video-exit";
// Keep Wry's default browser behavior, but never register Deck's own WebViews
// as Windows media-key players. All views sharing a data folder need identical args.
pub const WEBVIEW_ARGUMENTS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,HardwareMediaKeyHandling --autoplay-policy=no-user-gesture-required";
pub fn close_active(app: &tauri::AppHandle) {
    if let Some(view) = app.get_webview(EXIT_LABEL) {
        let _ = view.close();
    }
    if let Some(view) = app.get_webview(LABEL) {
        let _ = view.close();
    }
    update(app, |s| *s = Status::default());
}
#[derive(Default)]
pub struct BrowserState(Mutex<Session>);
#[derive(Default)]
struct Session {
    status: Status,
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
                    if let Some(view) = app.get_webview(LABEL) {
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
                    update(&callback_app, |s| {
                        if s.id == callback_id {
                            s.fullscreen = fullscreen.as_bool();
                            active = true;
                        }
                    });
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
#[tauri::command]
pub async fn browser_attach(
    app: tauri::AppHandle,
    widget_id: String,
    bounds: Bounds,
) -> Result<Status, String> {
    bounds.rect()?;
    let config = settings(&app, &widget_id)?;
    let path = session_path(&app)?;
    let start = {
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
            guard.loaded = true;
        }
        if guard.status.id == widget_id && app.get_webview(LABEL).is_some() {
            drop(guard);
            browser_bounds(app.clone(), widget_id.clone(), bounds, true)?;
            app.get_webview(LABEL)
                .unwrap()
                .set_zoom(config.zoom)
                .map_err(|e| e.to_string())?;
            return browser_snapshot(app, widget_id);
        }
        if config.restore_last {
            guard
                .last_urls
                .get(&widget_id)
                .cloned()
                .unwrap_or(config.home_url.clone())
        } else {
            config.home_url.clone()
        }
    };
    if let Some(old) = app.get_webview(LABEL) {
        old.close().map_err(|e| e.to_string())?;
    }
    update(&app, |s| {
        *s = Status {
            id: widget_id.clone(),
            url: start.clone(),
            loading: true,
            ..Default::default()
        }
    });
    let nav_app = app.clone();
    let popup_app = app.clone();
    let load_app = app.clone();
    let title_app = app.clone();
    let download_app = app.clone();
    let builder = WebviewBuilder::new(LABEL, tauri::WebviewUrl::External(validate_url(&start)?))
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
        .on_new_window(move |url, _| {
            if validate_url(url.as_str()).is_ok() {
                if let Some(w) = popup_app.get_webview(LABEL) {
                    let _ = w.navigate(url);
                }
            }
            NewWindowResponse::Deny
        })
        .on_permission_request(|_, _| PermissionResponse::Deny)
        .on_download(move |_, _| {
            update(&download_app, |s| {
                s.error = "Para baixar arquivos, use Abrir no navegador.".into()
            });
            false
        })
        .on_document_title_changed(move |_, title| {
            update(&title_app, |s| s.title = title.chars().take(200).collect())
        })
        .on_page_load(move |_, p| {
            update(&load_app, |s| {
                s.loading = p.event() == PageLoadEvent::Started;
                s.url = p.url().to_string();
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
    webview.set_zoom(config.zoom).map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        clip_surface(&app, &webview, &bounds)?;
        observe_fullscreen(&app, &webview, &widget_id)?;
        video_messages(&app, &webview, &widget_id, false)?;
        create_exit_overlay(&app, &widget_id)?;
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
    let state = app
        .state::<BrowserState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .status
        .clone();
    if state.id != widget_id {
        return Ok(());
    }
    if let Ok(mut guard) = app.state::<BrowserState>().inner().0.lock() {
        guard.bounds = Some(bounds.clone());
        guard.visible = visible;
    }
    if let Some(w) = app.get_webview(LABEL) {
        if visible {
            settings(&app, &widget_id)?;
            w.set_bounds(bounds.rect()?).map_err(|e| e.to_string())?;
            #[cfg(windows)]
            clip_surface(&app, &w, &bounds)?;
            w.show().map_err(|e| e.to_string())?;
        } else {
            w.hide().map_err(|e| e.to_string())?;
        }
    }
    refresh_exit(&app);
    Ok(())
}
#[tauri::command]
pub fn browser_snapshot(app: tauri::AppHandle, widget_id: String) -> Result<Status, String> {
    settings(&app, &widget_id)?;
    refresh_exit(&app);
    let mut status = app
        .state::<BrowserState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .status
        .clone();
    if status.id != widget_id {
        return Err("Navegador ainda não aberto.".into());
    }
    if let Some(w) = app.get_webview(LABEL) {
        if let Ok(url) = w.url() {
            if validate_url(url.as_str()).is_ok() {
                status.url = url.to_string();
                if let Err(e) = remember(&app, &widget_id, &status.url) {
                    status.error = format!("Não foi possível salvar a última página: {e}");
                }
            }
        }
    }
    Ok(status)
}
// WebView2's document.visibilityState does not reliably reflect an embedded
// controller being hidden. Native regression tests query the controller itself.
// This read-only command is excluded from release builds and remote webviews.
#[cfg(debug_assertions)]
#[tauri::command]
pub async fn browser_native_visibility(app: tauri::AppHandle) -> Result<bool, String> {
    let view = app.get_webview(LABEL).ok_or("Navegador indisponível")?;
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
    let status = app
        .state::<BrowserState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .status
        .clone();
    if status.id != widget_id {
        return Err("Navegador indisponível.".into());
    }
    let w = app
        .get_webview(LABEL)
        .ok_or("Navegador ainda não aberto.")?;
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
    let status = app
        .state::<BrowserState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .status
        .clone();
    if status.id == widget_id {
        if let Some(view) = app.get_webview(EXIT_LABEL) {
            let _ = view.close();
        }
        if let Some(w) = app.get_webview(LABEL) {
            if let Ok(url) = w.url() {
                let _ = remember(&app, &widget_id, url.as_str());
            }
            w.close().map_err(|e| e.to_string())?;
        }
        update(&app, |s| *s = Status::default());
    }
    Ok(())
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
