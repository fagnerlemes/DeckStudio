// Optional Edge integration, prepared from inside the app so that a patch (which only
// replaces deck-studio.exe) and a full install behave the same. The extension files and the
// native helper are embedded in the executable. "Prepare" writes them to fixed folders in the
// user's own profile and registers the helper for Edge (current Windows user only). The last
// step stays with the user: loading the extension folder in edge://extensions.
use serde::Serialize;
use std::{fs, path::{Path, PathBuf}};
use tauri::Manager;

const MANIFEST: &[u8] = include_bytes!("../../edge-extension/manifest.json");
const BACKGROUND: &[u8] = include_bytes!("../../edge-extension/background.js");
const HELPER: &[u8] = include_bytes!("../../edge-extension/DeckStudioEdge.exe");
const EXTENSION_ID: &str = include_str!("../../edge-extension/extension-id.txt");
const HOST: &str = "com.deckstudio.tabs";
const PIPE: &str = r"\\.\pipe\DeckStudio.EdgeBridge";
#[cfg(windows)]
const REGISTRY_KEY: &str = r"HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.deckstudio.tabs";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EdgeState {
    folder: String,
    prepared: bool,
    registered: bool,
    connected: bool,
}

fn extension_id() -> Result<String, String> {
    let id = EXTENSION_ID.trim();
    if id.len() == 32 && id.bytes().all(|b| (b'a'..=b'p').contains(&b)) {
        Ok(id.to_string())
    } else {
        Err("Identificador da extensão inválido.".into())
    }
}
fn extension_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("edge-extension"))
}
// Same folder the manual Registrar.ps1 used, so both ways agree on one helper.
fn helper_dir() -> Result<PathBuf, String> {
    let base = std::env::var_os("LOCALAPPDATA").ok_or("Pasta do usuário indisponível.")?;
    Ok(PathBuf::from(base).join("DeckStudioEdge"))
}
fn host_manifest(helper: &Path, id: &str) -> String {
    serde_json::json!({
        "name": HOST,
        "description": "Deck Studio Edge bridge",
        "path": helper.to_string_lossy(),
        "type": "stdio",
        "allowed_origins": [format!("chrome-extension://{id}/")]
    })
    .to_string()
}
fn write_if_changed(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if fs::read(path).is_ok_and(|current| current == bytes) {
        return Ok(());
    }
    fs::write(path, bytes).map_err(|e| e.to_string())
}
fn registered_path() -> Option<String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let out = std::process::Command::new("reg")
            .args(["query", REGISTRY_KEY, "/ve"])
            .creation_flags(0x0800_0000)
            .output()
            .ok()?;
        if !out.status.success() {
            return None;
        }
        let text = String::from_utf8_lossy(&out.stdout).into_owned();
        return text
            .lines()
            .find(|l| l.contains("REG_SZ"))
            .and_then(|l| l.split("REG_SZ").nth(1))
            .map(|v| v.trim().to_string());
    }
    #[cfg(not(windows))]
    None
}
fn state(app: &tauri::AppHandle) -> Result<EdgeState, String> {
    let folder = extension_dir(app)?;
    let helper = helper_dir()?;
    let manifest = helper.join(format!("{HOST}.json"));
    let prepared = fs::read(folder.join("manifest.json")).is_ok_and(|b| b == MANIFEST)
        && fs::read(folder.join("background.js")).is_ok_and(|b| b == BACKGROUND)
        && fs::read(helper.join("DeckStudioEdge.exe")).is_ok_and(|b| b == HELPER);
    let registered = registered_path()
        .is_some_and(|p| p.eq_ignore_ascii_case(&manifest.to_string_lossy()))
        && fs::read_to_string(&manifest).is_ok_and(|m| m.contains(&extension_id().unwrap_or_default()));
    Ok(EdgeState {
        folder: folder.to_string_lossy().into_owned(),
        prepared,
        registered,
        connected: Path::new(PIPE).exists(),
    })
}
#[tauri::command]
pub fn edge_integration_state(app: tauri::AppHandle) -> Result<EdgeState, String> {
    state(&app)
}
#[tauri::command]
pub fn edge_integration_prepare(app: tauri::AppHandle) -> Result<EdgeState, String> {
    #[cfg(not(windows))]
    {
        let _ = app;
        return Err("Disponível apenas no Windows.".into());
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let id = extension_id()?;
        let folder = extension_dir(&app)?;
        let helper_folder = helper_dir()?;
        fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
        fs::create_dir_all(&helper_folder).map_err(|e| e.to_string())?;
        write_if_changed(&folder.join("manifest.json"), MANIFEST)?;
        write_if_changed(&folder.join("background.js"), BACKGROUND)?;
        let helper = helper_folder.join("DeckStudioEdge.exe");
        write_if_changed(&helper, HELPER).map_err(|_| {
            "Não foi possível atualizar o auxiliar. Feche o Edge e tente de novo.".to_string()
        })?;
        let manifest = helper_folder.join(format!("{HOST}.json"));
        write_if_changed(&manifest, host_manifest(&helper, &id).as_bytes())?;
        let status = std::process::Command::new("reg")
            .args(["add", REGISTRY_KEY, "/ve", "/t", "REG_SZ", "/d"])
            .arg(&manifest)
            .arg("/f")
            .creation_flags(0x0800_0000)
            .status()
            .map_err(|e| e.to_string())?;
        if !status.success() {
            return Err("Não foi possível registrar o auxiliar para o Edge.".into());
        }
        state(&app)
    }
}
#[tauri::command]
pub fn edge_integration_open_folder(app: tauri::AppHandle) -> Result<(), String> {
    let folder = extension_dir(&app)?;
    if !folder.join("manifest.json").exists() {
        return Err("Prepare a integração antes de abrir a pasta.".into());
    }
    std::process::Command::new("explorer.exe")
        .arg(&folder)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn embedded_extension_id_is_valid() {
        assert_eq!(extension_id().unwrap().len(), 32);
    }
    #[test]
    fn host_manifest_allows_only_the_deck_extension() {
        let json: serde_json::Value = serde_json::from_str(&host_manifest(
            Path::new(r"C:\x\DeckStudioEdge.exe"),
            &extension_id().unwrap(),
        ))
        .unwrap();
        assert_eq!(json["name"], HOST);
        assert_eq!(json["allowed_origins"].as_array().unwrap().len(), 1);
        assert!(json["allowed_origins"][0]
            .as_str()
            .unwrap()
            .starts_with("chrome-extension://"));
    }
    #[test]
    fn embedded_files_are_present() {
        assert!(MANIFEST.len() > 100 && BACKGROUND.len() > 100 && HELPER.len() > 1000);
    }
}
