use crate::model::{BrowserSettings, WidgetKind};
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, sync::Mutex};
use tauri::{
    webview::{NewWindowResponse, PageLoadEvent, PermissionResponse, WebviewBuilder},
    Manager,
};

const LABEL: &str = "browser-surface";
pub fn close_active(app: &tauri::AppHandle) {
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
}
#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    id: String,
    url: String,
    title: String,
    loading: bool,
    error: String,
}
#[derive(Deserialize)]
pub struct Bounds {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}
impl Bounds {
    fn rect(&self) -> Result<tauri::Rect, String> {
        if ![self.x, self.y, self.width, self.height]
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
        .disable_drag_drop_handler()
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
    if let Some(w) = app.get_webview(LABEL) {
        if visible {
            settings(&app, &widget_id)?;
            w.set_bounds(bounds.rect()?).map_err(|e| e.to_string())?;
            w.show().map_err(|e| e.to_string())?;
        } else {
            w.hide().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}
#[tauri::command]
pub fn browser_snapshot(app: tauri::AppHandle, widget_id: String) -> Result<Status, String> {
    settings(&app, &widget_id)?;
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
