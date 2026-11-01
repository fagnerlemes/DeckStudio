use crate::{storage::atomic_write, AppState};
use serde::{Deserialize, Serialize};
use std::path::Path;
use tauri::{State, Window};

// Machine preference, separate from profiles and portable panel backups.
#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Preference {
    #[serde(default)]
    hide_on_startup: bool,
}
fn read(dir: &Path) -> Result<Preference, String> {
    match std::fs::read(dir.join("quick-guide.json")) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|e| e.to_string()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Preference::default()),
        Err(e) => Err(e.to_string()),
    }
}
fn save(dir: &Path, hide: bool) -> Result<(), String> {
    let bytes = serde_json::to_vec_pretty(&Preference {
        hide_on_startup: hide,
    })
    .map_err(|e| e.to_string())?;
    atomic_write(&dir.join("quick-guide.json"), &bytes)
}
#[tauri::command]
pub fn quick_guide_state(state: State<AppState>) -> Result<Preference, String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    let store = guard.as_ref().map_err(Clone::clone)?;
    read(&store.dir)
}
#[tauri::command]
pub fn set_quick_guide(state: State<AppState>, hide: bool) -> Result<(), String> {
    let guard = state.0.lock().map_err(|e| e.to_string())?;
    let store = guard.as_ref().map_err(Clone::clone)?;
    save(&store.dir, hide)
}
#[tauri::command]
pub fn panel_visible(window: Window) -> Result<bool, String> {
    Ok(window.is_visible().map_err(|e| e.to_string())?
        && !window.is_minimized().map_err(|e| e.to_string())?)
}
#[cfg(test)]
mod tests {
    #[test]
    fn preference_persists_separately_without_changing_panel_or_backup() {
        let dir = tempfile::tempdir().unwrap();
        for file in ["config.json", "config.backup.json"] {
            std::fs::write(dir.path().join(file), b"unchanged panel").unwrap();
        }
        assert!(!super::read(dir.path()).unwrap().hide_on_startup);
        super::save(dir.path(), true).unwrap();
        assert!(super::read(dir.path()).unwrap().hide_on_startup);
        super::save(dir.path(), false).unwrap();
        assert!(!super::read(dir.path()).unwrap().hide_on_startup);
        for file in ["config.json", "config.backup.json"] {
            assert_eq!(
                std::fs::read(dir.path().join(file)).unwrap(),
                b"unchanged panel"
            );
        }
    }
}
