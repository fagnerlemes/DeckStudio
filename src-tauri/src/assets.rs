use crate::{
    model::{ActionKind, DeckButton},
    AppState,
};
use tauri::{Manager, State};
#[tauri::command]
pub async fn check_targets(
    state: State<'_, AppState>,
    page_id: String,
) -> Result<std::collections::BTreeMap<String, String>, String> {
    let buttons = {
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
                    .find(|p| p.id == page_id)
            })
            .ok_or("Página não encontrada.")?
            .buttons
            .clone()
    };
    tauri::async_runtime::spawn_blocking(move || {
        buttons
            .iter()
            .filter(|b| b.kind != ActionKind::Url)
            .filter_map(|b| {
                crate::actions::validate_target(b, true)
                    .err()
                    .map(|e| (b.id.clone(), e))
            })
            .collect()
    })
    .await
    .map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn application_icon(path: String) -> Result<String, String> {
    let button = DeckButton {
        surface: Default::default(),
        id: "icon".into(),
        name: "Ícone".into(),
        kind: ActionKind::Application,
        target: path.clone(),
        icon: "app".into(),
        color: "#ffffff".into(),
        image: None,
        icon_source: None,
        application: Default::default(),
    };
    crate::actions::validate_target(&button, true)?;
    tauri::async_runtime::spawn_blocking(move || extract(&path))
        .await
        .map_err(|e| e.to_string())?
}
#[cfg(windows)]
pub(crate) fn extract(path: &str) -> Result<String, String> {
    use base64::Engine;
    use std::os::windows::ffi::OsStrExt;
    use windows::{
        core::PCWSTR,
        Win32::{Foundation::SIZE, Graphics::Gdi::*, System::Com::*, UI::Shell::*},
    };
    struct ComGuard;
    impl Drop for ComGuard {
        fn drop(&mut self) {
            unsafe { CoUninitialize() }
        }
    }
    struct Bitmap(HBITMAP);
    impl Drop for Bitmap {
        fn drop(&mut self) {
            unsafe {
                let _ = DeleteObject(self.0.into());
            }
        }
    }
    struct Dc(HDC);
    impl Drop for Dc {
        fn drop(&mut self) {
            unsafe {
                let _ = DeleteDC(self.0);
            }
        }
    }
    unsafe {
        CoInitializeEx(None, COINIT_MULTITHREADED)
            .ok()
            .map_err(|e| e.to_string())?;
        let _com = ComGuard;
        let wide: Vec<u16> = std::ffi::OsStr::new(path)
            .encode_wide()
            .chain(Some(0))
            .collect();
        let factory: IShellItemImageFactory =
            SHCreateItemFromParsingName(PCWSTR(wide.as_ptr()), None).map_err(|e| e.to_string())?;
        let bitmap = Bitmap(
            factory
                .GetImage(
                    SIZE { cx: 128, cy: 128 },
                    SIIGBF_ICONONLY | SIIGBF_BIGGERSIZEOK,
                )
                .map_err(|e| e.to_string())?,
        );
        let mut details = BITMAP::default();
        if GetObjectW(
            bitmap.0.into(),
            std::mem::size_of::<BITMAP>() as i32,
            Some(&mut details as *mut _ as _),
        ) == 0
        {
            return Err("Não foi possível ler o ícone.".into());
        }
        let (width, height) = (details.bmWidth as u32, details.bmHeight.unsigned_abs());
        if width == 0 || height == 0 || width > 1024 || height > 1024 {
            return Err("Ícone com tamanho inválido.".into());
        }
        let dc = Dc(CreateCompatibleDC(None));
        if dc.0.is_invalid() {
            return Err("Falha ao preparar o ícone.".into());
        }
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width as i32,
                biHeight: -(height as i32),
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut pixels = vec![0u8; (width * height * 4) as usize];
        if GetDIBits(
            dc.0,
            bitmap.0,
            0,
            height,
            Some(pixels.as_mut_ptr() as _),
            &mut info,
            DIB_RGB_COLORS,
        ) == 0
        {
            return Err("Falha ao converter o ícone.".into());
        }
        let has_alpha = pixels.as_chunks::<4>().0.iter().any(|p| p[3] != 0);
        for p in pixels.as_chunks_mut::<4>().0 {
            p.swap(0, 2);
            if !has_alpha {
                p[3] = 255;
            } else if p[3] > 0 && p[3] < 255 {
                let a = p[3] as u16;
                for channel in &mut p[..3] {
                    *channel = ((*channel as u16 * 255 / a).min(255)) as u8;
                }
            }
        }
        let mut data = vec![];
        {
            let mut encoder = png::Encoder::new(&mut data, width, height);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            encoder
                .write_header()
                .map_err(|e| e.to_string())?
                .write_image_data(&pixels)
                .map_err(|e| e.to_string())?;
        }
        Ok(format!(
            "data:image/png;base64,{}",
            base64::engine::general_purpose::STANDARD.encode(data)
        ))
    }
}
#[cfg(not(windows))]
fn extract(_: &str) -> Result<String, String> {
    Err("Ícones de aplicativos estão disponíveis no Windows.".into())
}

#[derive(serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Backup {
    format: String,
    version: u32,
    config: crate::model::Config,
}
fn validate_backup(bytes: &[u8]) -> Result<Backup, String> {
    if bytes.len() > 34 * 1024 * 1024 {
        return Err("Backup excede 34 MB.".into());
    }
    let value: serde_json::Value =
        serde_json::from_slice(bytes).map_err(|_| "Arquivo de backup inválido.")?;
    if value["format"] != "deck-studio-backup" || value["version"] != 1 {
        return Err("Este arquivo não é um backup compatível do Deck Studio.".into());
    }
    let version = value["config"]["schemaVersion"]
        .as_u64()
        .ok_or("Backup sem versão.")?;
    if !(1..=21).contains(&version) {
        return Err("Backup criado por uma versão incompatível.".into());
    }
    let mut backup: Backup =
        serde_json::from_value(value).map_err(|e| format!("Backup inválido: {e}"))?;
    crate::model::upgrade(&mut backup.config);
    crate::model::validate(&backup.config)?;
    Ok(backup)
}
fn test_backup_path() -> Option<std::path::PathBuf> {
    #[cfg(debug_assertions)]
    if std::env::var_os("DECK_STUDIO_TEST_DATA_DIR").is_some() {
        return std::env::var_os("DECK_STUDIO_TEST_BACKUP_PATH").map(std::path::PathBuf::from);
    }
    None
}
#[tauri::command]
pub async fn export_backup(app: tauri::AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let config = {
        let state = app.state::<AppState>();
        let guard = state.0.lock().map_err(|e| e.to_string())?;
        guard
            .as_ref()
            .map_err(Clone::clone)?
            .config
            .clone()
            .ok_or("Configuração indisponível.")?
    };
    let path = if let Some(path) = test_backup_path() {
        Some(path)
    } else {
        app.dialog()
            .file()
            .set_title("Salvar backup completo do painel")
            .set_file_name("DeckStudio-backup.deckstudio.json")
            .add_filter("Backup Deck Studio", &["json"])
            .blocking_save_file()
            .map(|p| p.into_path().map_err(|e| e.to_string()))
            .transpose()?
    };
    if let Some(path) = path {
        let bytes = serde_json::to_vec_pretty(&Backup {
            format: "deck-studio-backup".into(),
            version: 1,
            config,
        })
        .map_err(|e| e.to_string())?;
        crate::storage::atomic_write(&path, &bytes)?;
        Ok(Some(path.to_string_lossy().to_string()))
    } else {
        Ok(None)
    }
}
#[tauri::command]
pub async fn read_backup(app: tauri::AppHandle) -> Result<Option<Backup>, String> {
    use tauri_plugin_dialog::DialogExt;
    let path = if let Some(path) = test_backup_path() {
        Some(path)
    } else {
        app.dialog()
            .file()
            .set_title("Escolher backup do Deck Studio")
            .add_filter("Backup Deck Studio", &["json"])
            .blocking_pick_file()
            .map(|p| p.into_path().map_err(|e| e.to_string()))
            .transpose()?
    };
    if let Some(path) = path {
        if std::fs::metadata(&path).map_err(|e| e.to_string())?.len() > 34 * 1024 * 1024 {
            return Err("Backup excede 34 MB.".into());
        }
        Ok(Some(validate_backup(
            &std::fs::read(path).map_err(|e| e.to_string())?,
        )?))
    } else {
        Ok(None)
    }
}
#[tauri::command]
pub fn restore_backup(
    app: tauri::AppHandle,
    backup: Backup,
) -> Result<crate::model::Config, String> {
    let mut restored =
        validate_backup(&serde_json::to_vec(&backup).map_err(|e| e.to_string())?)?.config;
    // Import never executes targets, changes monitor or enables Windows startup.
    // A new installation has already registered the default machine shortcut.
    restored.dock_shortcut = crate::shortcuts::default_shortcut();
    let state = app.state::<AppState>();
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    let store = guard.as_mut().map_err(|e| e.clone())?;
    if let Some(old) = &store.config {
        restored.lifecycle = old.lifecycle.clone();
        restored.monitor = old.monitor.clone();
        restored.fullscreen = old.fullscreen;
        restored.dock_shortcut = old.dock_shortcut.clone();
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        crate::storage::atomic_write(
            &store
                .dir
                .join(format!("config.before-restore-{stamp}.json")),
            &serde_json::to_vec_pretty(old).map_err(|e| e.to_string())?,
        )?;
    }
    // Missing local programs are retained and marked for repair by check_targets.
    store.save(restored.clone())?;
    drop(guard);
    crate::browser::close_active(&app);
    Ok(restored)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn current_and_previous_backups_can_be_imported_without_losing_data() {
        for version in [10, 11, 12, 13, 14, 15, 16, 17, 18] {
            let mut config = crate::model::sample();
            config.schema_version = version;
            let old = serde_json::to_value(&config.profiles).unwrap();
            let bytes = serde_json::to_vec(&Backup {
                format: "deck-studio-backup".into(),
                version: 1,
                config,
            })
            .unwrap();
            let parsed = validate_backup(&bytes).unwrap();
            assert_eq!(parsed.config.schema_version, 21);
            assert_eq!(serde_json::to_value(parsed.config.profiles).unwrap(), old);
        }
    }
    #[test]
    fn backup_rejects_foreign_format_and_invalid_configuration() {
        assert!(validate_backup(br#"{"format":"other","version":1}"#).is_err());
        let mut b = serde_json::to_value(Backup {
            format: "deck-studio-backup".into(),
            version: 1,
            config: crate::model::sample(),
        })
        .unwrap();
        b["config"]["schemaVersion"] = 99.into();
        assert!(validate_backup(&serde_json::to_vec(&b).unwrap()).is_err());
    }
}
