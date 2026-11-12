use crate::{
    actions,
    model::{ActionKind, DeckButton, WidgetKind},
    AppState,
};
use serde::Serialize;
use std::{
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};
use tauri::{Manager, State};

pub struct FolderIo(pub Arc<tokio::sync::Semaphore>);
impl Default for FolderIo {
    fn default() -> Self {
        Self(Arc::new(tokio::sync::Semaphore::new(4)))
    }
}

pub fn validate_path(value: &str) -> Result<PathBuf, String> {
    if value.is_empty()
        || value.len() > 32760
        || value.chars().any(char::is_control)
        || value.contains('"')
        || value.starts_with("\\\\.\\")
        || value.starts_with("\\\\?\\")
        || !Path::new(value).is_absolute()
    {
        return Err("Escolha uma pasta com caminho absoluto do Windows.".into());
    }
    Ok(PathBuf::from(value))
}
fn home(state: &State<AppState>, id: &str) -> Result<Option<String>, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    guard
        .as_ref()
        .map_err(Clone::clone)?
        .config
        .as_ref()
        .and_then(|c| {
            c.profiles
                .iter()
                .flat_map(|p| &p.pages)
                .flat_map(|p| &p.widgets)
                .find(|w| w.id == id && w.kind == WidgetKind::Folders)
        })
        .map(|w| {
            w.source
                .clone()
                .or_else(|| w.folder_tabs.iter().find_map(|tab| tab.source.clone()))
        })
        .ok_or("Widget de arquivos não encontrado.".into())
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entry {
    name: String,
    path: String,
    directory: bool,
    modified_at: Option<u64>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Listing {
    path: String,
    parent: Option<String>,
    entries: Vec<Entry>,
    truncated: bool,
}

fn list(value: &str) -> Result<Listing, String> {
    let path = validate_path(value)?;
    let iter = std::fs::read_dir(&path)
        .map_err(|e| format!("Não foi possível acessar esta pasta: {e}"))?;
    let mut entries = Vec::new();
    let mut truncated = false;
    for (index, item) in iter.enumerate() {
        if index == 5000 {
            truncated = true;
            break;
        }
        let item = item.map_err(|e| format!("Não foi possível ler a pasta: {e}"))?;
        if entries.len() == 1000 {
            truncated = true;
            break;
        }
        let Ok(metadata) = item.metadata() else {
            continue;
        };
        #[cfg(windows)]
        {
            use std::os::windows::fs::MetadataExt;
            if metadata.file_attributes() & (0x2 | 0x4) != 0 {
                continue;
            }
        }
        let name = item.file_name().to_string_lossy().to_string();
        entries.push(Entry {
            name,
            path: item.path().to_string_lossy().to_string(),
            directory: metadata.is_dir(),
            modified_at: metadata
                .modified()
                .ok()
                .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|duration| duration.as_millis().min(u64::MAX as u128) as u64),
        });
    }
    entries.sort_by(|a, b| {
        b.directory
            .cmp(&a.directory)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Ok(Listing {
        path: path.to_string_lossy().to_string(),
        parent: path.parent().map(|p| p.to_string_lossy().to_string()),
        entries,
        truncated,
    })
}
async fn io<T: Send + 'static>(
    app: &tauri::AppHandle,
    work: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    let gate = app.state::<FolderIo>().0.clone();
    let permit = tokio::time::timeout(Duration::from_secs(8), gate.acquire_owned())
        .await
        .map_err(|_| "Aguarde as leituras anteriores terminarem.".to_string())?
        .map_err(|e| e.to_string())?;
    let task = tauri::async_runtime::spawn_blocking(move || {
        let _permit = permit;
        work()
    });
    tokio::time::timeout(Duration::from_secs(8), task)
        .await
        .map_err(|_| {
            "A pasta demorou para responder. Verifique a unidade e tente novamente.".to_string()
        })?
        .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn folder_choose(app: tauri::AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Escolha a pasta inicial do widget")
            .blocking_pick_folder()
            .map(|p| {
                p.into_path()
                    .map(|p| p.to_string_lossy().to_string())
                    .map_err(|e| e.to_string())
            })
            .transpose()
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn folder_list(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    widget_id: String,
    directory: Option<String>,
) -> Result<Listing, String> {
    let root = home(&state, &widget_id)?;
    let target = directory.or(root);
    io(&app, move || match target {
        Some(path) => list(&path),
        None => computer(),
    })
    .await
}
#[tauri::command]
pub async fn folder_open(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    widget_id: String,
    target: String,
) -> Result<(), String> {
    home(&state, &widget_id)?;
    io(&app, move || {
        let path = validate_path(&target)?;
        let kind = if path.is_dir() {
            ActionKind::Folder
        } else {
            ActionKind::File
        };
        let button = DeckButton {
            id: "folder-open".into(),
            name: "Arquivo".into(),
            kind,
            target,
            icon: "folder".into(),
            color: "#ffffff".into(),
            image: None,
            icon_source: None,
            surface: Default::default(),
            application: Default::default(),
        };
        actions::execute(&button)
    })
    .await
}
#[tauri::command]
pub async fn folder_context_menu(
    window: tauri::Window,
    state: State<'_, AppState>,
    widget_id: String,
    target: String,
    x: i32,
    y: i32,
) -> Result<(), String> {
    home(&state, &widget_id)?;
    let check = target.clone();
    io(window.app_handle(), move || {
        let path = validate_path(&check)?;
        std::fs::metadata(path)
            .map(|_| ())
            .map_err(|e| format!("O arquivo não está disponível: {e}"))
    })
    .await?;
    crate::file_menu::open(window, target, x, y).await
}

#[cfg(test)]
mod tests {
    #[test]
    fn listing_sorts_folders_first_and_never_changes_contents() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::create_dir(dir.path().join("Z pasta")).unwrap();
        std::fs::write(dir.path().join("ação.txt"), "same bytes").unwrap();
        let listing = super::list(dir.path().to_str().unwrap()).unwrap();
        assert_eq!(listing.entries.len(), 2);
        assert!(listing.entries[0].directory);
        assert_eq!(listing.entries[1].name, "ação.txt");
        let modified = std::fs::metadata(dir.path().join("ação.txt"))
            .unwrap()
            .modified()
            .unwrap()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis() as u64;
        assert_eq!(listing.entries[1].modified_at, Some(modified));
        assert!(listing.parent.is_some());
        assert!(!listing.truncated);
        assert_eq!(
            std::fs::read_to_string(dir.path().join("ação.txt")).unwrap(),
            "same bytes"
        );
        assert!(super::list(dir.path().join("missing").to_str().unwrap()).is_err());
    }
    #[test]
    fn paths_reject_commands_and_relative_targets() {
        for value in [
            "relative",
            "https://example.com",
            "C:\\Folder\ncmd",
            "\\\\.\\PhysicalDrive0",
            "\\\\?\\GLOBALROOT\\Device",
            "C:\\a\"b",
        ] {
            assert!(super::validate_path(value).is_err());
        }
    }
}

fn computer() -> Result<Listing, String> {
    let mask = unsafe { windows::Win32::Storage::FileSystem::GetLogicalDrives() };
    if mask == 0 {
        return Err("Não foi possível listar as unidades.".into());
    }
    let entries = (0..26)
        .filter(|bit| mask & (1 << bit) != 0)
        .map(|bit| {
            let path = format!("{}:\\", (b'A' + bit) as char);
            Entry {
                name: path.clone(),
                path,
                directory: true,
                modified_at: None,
            }
        })
        .collect();
    Ok(Listing {
        path: String::new(),
        parent: None,
        entries,
        truncated: false,
    })
}
#[tauri::command]
pub async fn folder_computer(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    widget_id: String,
) -> Result<Listing, String> {
    home(&state, &widget_id)?;
    io(&app, computer).await
}
#[tauri::command]
pub async fn folder_explorer(
    window: tauri::Window,
    state: State<'_, AppState>,
    widget_id: String,
    target: Option<String>,
    select: bool,
) -> Result<(), String> {
    home(&state, &widget_id)?;
    crate::file_transfer::run(
        window,
        target,
        if select {
            crate::file_transfer::Operation::Reveal
        } else {
            crate::file_transfer::Operation::Open
        },
    )
    .await
}
#[tauri::command]
pub async fn folder_drag(
    window: tauri::Window,
    state: State<'_, AppState>,
    widget_id: String,
    target: String,
) -> Result<(), String> {
    home(&state, &widget_id)?;
    crate::file_transfer::run(window, Some(target), crate::file_transfer::Operation::Drag).await
}
