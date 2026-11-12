use serde::Serialize;
use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::Duration,
};
use tauri::{Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};
use url::Url;

const RELEASE_PATH: &str = "/fagnerlemes/DeckStudio/releases/download/";

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    phase: String,
    current_version: String,
    version: Option<String>,
    notes: String,
    downloaded_bytes: u64,
    total_bytes: Option<u64>,
    error: String,
    can_install: bool,
}
impl Default for Status {
    fn default() -> Self {
        Self {
            phase: "idle".into(),
            current_version: env!("CARGO_PKG_VERSION").into(),
            version: None,
            notes: String::new(),
            downloaded_bytes: 0,
            total_bytes: None,
            error: String::new(),
            can_install: !cfg!(debug_assertions),
        }
    }
}
#[derive(Default)]
pub struct Updates {
    busy: AtomicBool,
    status: Mutex<Status>,
    pending: Mutex<Option<Update>>,
    downloaded: Mutex<Option<Vec<u8>>>,
}
pub(crate) struct Operation<'a>(&'a AtomicBool);
impl Drop for Operation<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}
impl Updates {
    pub(crate) fn begin(&self) -> Result<Operation<'_>, String> {
        self.busy
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .map_err(|_| "Uma operação de atualização já está em andamento.".to_string())?;
        Ok(Operation(&self.busy))
    }
    fn modify(&self, change: impl FnOnce(&mut Status)) {
        if let Ok(mut status) = self.status.lock() {
            change(&mut status);
        }
    }
    fn failure(&self, error: String) -> String {
        self.modify(|s| {
            s.phase = "error".into();
            s.error = error.clone();
        });
        error
    }
}

fn approved_download(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str() == Some("github.com")
        && url.username().is_empty()
        && url.password().is_none()
        && url.port().is_none()
        && url.query().is_none()
        && url.fragment().is_none()
        && url.path().starts_with(RELEASE_PATH)
        && url.path().ends_with(".exe")
}

#[cfg(debug_assertions)]
fn test_endpoint() -> Option<Url> {
    std::env::var_os("DECK_STUDIO_TEST_DATA_DIR")?;
    let url = Url::parse(&std::env::var("DECK_STUDIO_TEST_UPDATE_URL").ok()?).ok()?;
    (url.scheme() == "http" && url.host_str() == Some("127.0.0.1")).then_some(url)
}

fn updater(app: &tauri::AppHandle) -> Result<tauri_plugin_updater::Updater, String> {
    #[allow(unused_mut)]
    let mut builder = app
        .updater_builder()
        .timeout(Duration::from_secs(30))
        .version_comparator(|current, release| {
            release.version > current && release.version.pre.is_empty()
        });
    #[cfg(debug_assertions)]
    if let Some(url) = test_endpoint() {
        builder = builder.endpoints(vec![url]).map_err(|e| e.to_string())?;
    }
    builder
        .build()
        .map_err(|_| "Não foi possível iniciar a consulta de atualizações.".into())
}

fn describe_error(error: &tauri_plugin_updater::Error) -> String {
    use tauri_plugin_updater::Error;
    match error {
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::SignedVersionMismatch { .. }
        | Error::MissingSignedVersion => {
            "A assinatura da atualização não confere. Nenhum arquivo foi instalado.".into()
        }
        Error::Reqwest(_) | Error::Network(_) => {
            "Não foi possível acessar a atualização. Verifique a conexão e tente novamente.".into()
        }
        Error::ReleaseNotFound => {
            "O canal de atualizações está indisponível. Tente novamente mais tarde.".into()
        }
        _ => {
            "Não foi possível validar a atualização. Verifique novamente antes de tentar instalar."
                .into()
        }
    }
}

#[tauri::command]
pub fn update_state(state: State<Updates>) -> Result<Status, String> {
    state
        .status
        .lock()
        .map(|s| s.clone())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn check_update(
    app: tauri::AppHandle,
    state: State<'_, Updates>,
) -> Result<Status, String> {
    let _operation = state.begin()?;
    *state.pending.lock().map_err(|e| e.to_string())? = None;
    *state.downloaded.lock().map_err(|e| e.to_string())? = None;
    state.modify(|s| {
        *s = Status::default();
        s.phase = "checking".into();
    });
    let result = async {
        let candidate = updater(&app)?
            .check()
            .await
            .map_err(|e| describe_error(&e))?;
        if let Some(update) = &candidate {
            #[allow(unused_mut)]
            let mut allowed = approved_download(&update.download_url);
            #[cfg(debug_assertions)]
            if let Some(endpoint) = test_endpoint() {
                allowed |= update.download_url.origin() == endpoint.origin();
            }
            if !allowed {
                return Err("O pacote não pertence ao canal oficial do Deck Studio.".into());
            }
            state.modify(|s| {
                s.phase = "available".into();
                s.version = Some(update.version.clone());
                s.notes = update
                    .body
                    .as_deref()
                    .unwrap_or_default()
                    .chars()
                    .take(8000)
                    .collect();
            });
        } else {
            state.modify(|s| s.phase = "current".into());
        }
        *state.pending.lock().map_err(|e| e.to_string())? = candidate;
        state
            .status
            .lock()
            .map(|s| s.clone())
            .map_err(|e| e.to_string())
    }
    .await;
    result.map_err(|e| state.failure(e))
}

#[tauri::command]
pub async fn download_update(state: State<'_, Updates>) -> Result<Status, String> {
    let _operation = state.begin()?;
    let mut update = state
        .pending
        .lock()
        .map_err(|e| e.to_string())?
        .clone()
        .ok_or("Verifique se existe uma nova versão antes de baixar.")?;
    *state.downloaded.lock().map_err(|e| e.to_string())? = None;
    update.timeout = Some(Duration::from_secs(180));
    state.modify(|s| {
        s.phase = "downloading".into();
        s.error.clear();
        s.downloaded_bytes = 0;
        s.total_bytes = None;
    });
    let bytes = update
        .download(
            |chunk, total| {
                state.modify(|s| {
                    s.downloaded_bytes += chunk as u64;
                    s.total_bytes = total;
                });
            },
            || state.modify(|s| s.phase = "verifying".into()),
        )
        .await
        .map_err(|e| state.failure(describe_error(&e)))?;
    *state.downloaded.lock().map_err(|e| e.to_string())? = Some(bytes);
    state.modify(|s| s.phase = "ready".into());
    state
        .status
        .lock()
        .map(|s| s.clone())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn install_update(
    app: tauri::AppHandle,
    state: State<'_, Updates>,
) -> Result<(), String> {
    let _operation = state.begin()?;
    if cfg!(debug_assertions) {
        return Err("A prévia permite verificar e baixar. A instalação pelo Deck fica disponível na versão instalada.".into());
    }
    if crate::lifecycle::is_editing() {
        return Err("Conclua ou cancele a organização do painel antes de atualizar.".into());
    }
    if let Some(window) = app.get_window("main") {
        crate::window_placement::record(&window);
    }
    let update = state
        .pending
        .lock()
        .map_err(|e| e.to_string())?
        .clone()
        .ok_or("Verifique a atualização novamente.")?;
    let bytes = state
        .downloaded
        .lock()
        .map_err(|e| e.to_string())?
        .take()
        .ok_or("Baixe e verifique a atualização antes de instalar.")?;
    update
        .verify(&bytes)
        .map_err(|e| state.failure(describe_error(&e)))?;
    // Config includes all panel images; website sessions are kept in place by NSIS.
    {
        let saved = app.state::<crate::AppState>();
        let guard = saved.0.lock().map_err(|e| e.to_string())?;
        let store = guard.as_ref().map_err(Clone::clone)?;
        if store.dir.join("config.json").exists() {
            std::fs::copy(
                store.dir.join("config.json"),
                store.dir.join("config.before-update.json"),
            )
            .map_err(|_| {
                state.failure("Não foi possível guardar o painel antes da atualização.".into())
            })?;
        }
    }
    state.modify(|s| {
        s.phase = "installing".into();
        s.error.clear();
    });
    let result = tauri::async_runtime::spawn_blocking(move || update.install(bytes))
        .await
        .map_err(|e| state.failure(e.to_string()))?;
    result.map_err(|e| state.failure(describe_error(&e)))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn official_installer_only() {
        for value in [
            "http://github.com/fagnerlemes/DeckStudio/releases/download/v1.0.1/setup.exe",
            "https://github.com.evil.test/fagnerlemes/DeckStudio/releases/download/v1.0.1/setup.exe",
            "https://github.com/another/DeckStudio/releases/download/v1.0.1/setup.exe",
            "https://github.com/fagnerlemes/DeckStudio/releases/download/v1.0.1/run.ps1",
            "https://user@github.com/fagnerlemes/DeckStudio/releases/download/v1.0.1/setup.exe",
        ] { assert!(!approved_download(&Url::parse(value).unwrap()), "{value}"); }
        assert!(approved_download(&Url::parse("https://github.com/fagnerlemes/DeckStudio/releases/download/v1.0.1/DeckStudio-1.0.1-x64.exe").unwrap()));
    }
    #[test]
    fn concurrent_update_operations_are_rejected_and_lock_is_released() {
        let state = Updates::default();
        let operation = state.begin().unwrap();
        assert!(state.begin().is_err());
        drop(operation);
        assert!(state.begin().is_ok());
    }
}
