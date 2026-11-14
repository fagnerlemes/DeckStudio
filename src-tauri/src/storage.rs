use crate::model::{upgrade, validate, Config};
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
};
pub struct Store {
    pub dir: PathBuf,
    pub config: Option<Config>,
    pub warning: Option<String>,
}
const MAX_BYTES: u64 = 32 * 1024 * 1024;
#[cfg(test)]
#[test]
fn half_cells_and_folder_locations_survive_v17_upgrade_and_reopen() {
    use serde_json::json;
    let dir = tempfile::tempdir().unwrap();
    let mut old = serde_json::to_value(crate::model::sample()).unwrap();
    old["schemaVersion"] = json!(17);
    old["profiles"][0]["pages"][0]["buttons"] = json!([{"id":"b","name":"Web","kind":"url","target":"https://example.org","icon":"globe","color":"#ffffff","image":null}]);
    old["profiles"][0]["pages"][0]["layout"] = json!({"b":{"x":3,"y":4,"w":3,"h":3}});
    let bytes = serde_json::to_vec(&old).unwrap();
    fs::write(dir.path().join("config.json"), &bytes).unwrap();
    let mut store = Store::open(dir.path().into()).unwrap();
    let mut config = store.config.clone().unwrap();
    assert_eq!(
        fs::read(dir.path().join("config.v17.backup.json")).unwrap(),
        bytes
    );
    assert_eq!(config.profiles[0].pages[0].layout["b"].x, 3.0);
    let page = &mut config.profiles[0].pages[0];
    page.grid_rows = Some(15);
    page.layout.insert(
        "b".into(),
        crate::model::GridRect {
            x: 1.5,
            y: 4.5,
            w: 1.5,
            h: 1.5,
        },
    );
    page.widgets.push(serde_json::from_value(json!({"id":"files","kind":"folders","placement":"bottom","tasks":[],"source":"C:\\","folderTabs":[{"id":"a","source":"C:\\","startup":"last","location":{"kind":"folder","path":"D:\\Work"}}],"folderFavorites":["C:\\"],"activeFolderTab":"a"})).unwrap());
    store.save(config.clone()).unwrap();
    let reopened = Store::open(dir.path().into()).unwrap().config.unwrap();
    assert_eq!(
        serde_json::to_value(&reopened).unwrap(),
        serde_json::to_value(&config).unwrap()
    );
    config.profiles[0].pages[0].layout.get_mut("b").unwrap().x = 1.25;
    assert!(store.save(config).is_err());
    assert_eq!(
        Store::open(dir.path().into())
            .unwrap()
            .config
            .unwrap()
            .profiles[0]
            .pages[0]
            .layout["b"]
            .x,
        1.5
    );
}
#[cfg(test)]
#[test]
fn half_cell_widgets_need_schema_19_and_keep_the_v18_backup() {
    use serde_json::json;
    let dir = tempfile::tempdir().unwrap();
    let mut old = serde_json::to_value(crate::model::sample()).unwrap();
    old["schemaVersion"] = json!(18);
    old["profiles"][0]["pages"][0]["widgets"] =
        json!([{"id":"m","kind":"media","placement":"bottom","tasks":[]}]);
    old["profiles"][0]["pages"][0]["layout"] = json!({"m":{"x":0,"y":0,"w":6,"h":3}});
    let bytes = serde_json::to_vec(&old).unwrap();
    fs::write(dir.path().join("config.json"), &bytes).unwrap();
    let mut store = Store::open(dir.path().into()).unwrap();
    let mut config = store.config.clone().unwrap();
    assert_eq!(config.schema_version, 19);
    // The exact 1.2.2 file is preserved before the first 1.2.3 write.
    assert_eq!(
        fs::read(dir.path().join("config.v18.backup.json")).unwrap(),
        bytes
    );
    // Half-cell widget sizes are saved and reopened unchanged.
    config.profiles[0].pages[0].layout.get_mut("m").unwrap().h = 3.5;
    store.save(config.clone()).unwrap();
    let reopened = Store::open(dir.path().into()).unwrap().config.unwrap();
    assert_eq!(reopened.profiles[0].pages[0].layout["m"].h, 3.5);
    assert!(!dir.path().join("config.v19.backup.json").exists());
    // Anything that is not a multiple of 0,5 is still refused.
    config.profiles[0].pages[0].layout.get_mut("m").unwrap().h = 3.3;
    assert!(store.save(config).is_err());
    assert_eq!(
        Store::open(dir.path().into()).unwrap().config.unwrap().profiles[0].pages[0].layout["m"].h,
        3.5
    );
}
fn read(path: &Path) -> Result<Config, String> {
    if fs::metadata(path).map_err(|e| e.to_string())?.len() > MAX_BYTES {
        return Err("Arquivo de configuração excede 32 MB.".into());
    }
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    let value: serde_json::Value = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    let version = value.get("schemaVersion").and_then(|v| v.as_u64());
    if !matches!(version, Some(1..=19)) {
        return Err("VERSAO: configuração de outra versão; dados preservados.".into());
    }
    let mut config: Config = serde_json::from_value(value).map_err(|e| e.to_string())?;
    upgrade(&mut config);
    validate(&config)?;
    // Keep original bytes of each prior schema, independent of the rotating backup.
    if version != Some(19) {
        let backup = path.with_file_name(format!("config.v{}.backup.json", version.unwrap()));
        if !backup.exists() {
            atomic_write(&backup, &bytes)?;
        }
    }
    Ok(config)
}
impl Store {
    pub fn open(dir: PathBuf) -> Result<Self, String> {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        crate::sync::recover(&dir)?;
        let path = dir.join("config.json");
        if !path.exists() {
            return Ok(Self {
                dir,
                config: None,
                warning: None,
            });
        }
        match read(&path) {
            Ok(config) => Ok(Self {
                dir,
                config: Some(config),
                warning: None,
            }),
            Err(e) if e.starts_with("VERSAO:") => Err(e),
            Err(e) => {
                let backup = read(&dir.join("config.backup.json")).map_err(|_| format!("Não foi possível ler a configuração: {e}. Os arquivos foram preservados. Pasta: {}", dir.display()))?;
                let stamp = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_millis();
                fs::copy(&path, dir.join(format!("config.damaged-{stamp}.json")))
                    .map_err(|e| e.to_string())?;
                // Restore a validated backup so the next save cannot replace the good backup with corrupt data.
                let bytes = serde_json::to_vec_pretty(&backup).map_err(|e| e.to_string())?;
                atomic_write(&path, &bytes)?;
                Ok(Self { dir, config: Some(backup), warning: Some("A configuração anterior foi recuperada da cópia de segurança. O arquivo danificado foi preservado.".into()) })
            }
        }
    }
    pub fn save(&mut self, config: Config) -> Result<(), String> {
        validate(&config)?;
        let bytes = serde_json::to_vec_pretty(&config).map_err(|e| e.to_string())?;
        if bytes.len() as u64 > MAX_BYTES {
            return Err("Configuração excede 32 MB. Remova algumas imagens.".into());
        }
        if let Some(previous) = &self.config {
            atomic_write(
                &self.dir.join("config.backup.json"),
                &serde_json::to_vec_pretty(previous).map_err(|e| e.to_string())?,
            )?;
        }
        atomic_write(&self.dir.join("config.json"), &bytes)?;
        self.config = Some(config);
        Ok(())
    }
}
pub(crate) fn atomic_write(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let temp = path.with_extension("tmp");
    let mut file = fs::File::create(&temp).map_err(|e| e.to_string())?;
    file.write_all(bytes)
        .and_then(|_| file.sync_all())
        .map_err(|e| e.to_string())?;
    drop(file);
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::Storage::FileSystem::{
            MoveFileExW, MOVEFILE_REPLACE_EXISTING, MOVEFILE_WRITE_THROUGH,
        };
        let from: Vec<u16> = temp.as_os_str().encode_wide().chain(Some(0)).collect();
        let to: Vec<u16> = path.as_os_str().encode_wide().chain(Some(0)).collect();
        if unsafe {
            MoveFileExW(
                from.as_ptr(),
                to.as_ptr(),
                MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH,
            )
        } == 0
        {
            return Err(std::io::Error::last_os_error().to_string());
        }
    }
    #[cfg(not(windows))]
    fs::rename(&temp, path).map_err(|e| e.to_string())?;
    Ok(())
}
#[cfg(test)]
mod tests {
    #[test]
    fn v16_keeps_launch_target_preferences_and_exact_backup_with_separate_window_binding() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 16.into();
        old["profiles"][0]["pages"][0]["buttons"] = serde_json::json!([{
            "id":"steam", "name":"Steam", "kind":"application", "target":"C:\\Steam\\steam.exe",
            "icon":"app", "color":"#4285ff", "image":null,
            "application":{"mode":"activate", "appId":"Valve.Steam.Client", "arguments":"-original", "workingDirectory":"C:\\Steam"}
        }]);
        let bytes = serde_json::to_vec_pretty(&old).unwrap();
        std::fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = super::Store::open(dir.path().into()).unwrap();
        let mut config = store.config.clone().unwrap();
        assert_eq!(config.schema_version, 19);
        assert_eq!(
            std::fs::read(dir.path().join("config.v16.backup.json")).unwrap(),
            bytes
        );
        let b = &mut config.profiles[0].pages[0].buttons[0];
        assert_eq!(b.application.mode, crate::model::ApplicationMode::Activate);
        b.application.window_path = Some("C:\\Steam\\bin\\cef\\steamwebhelper.exe".into());
        store.save(config).unwrap();
        let reopened = super::Store::open(dir.path().into())
            .unwrap()
            .config
            .unwrap();
        let b = &reopened.profiles[0].pages[0].buttons[0];
        assert_eq!(b.target, "C:\\Steam\\steam.exe");
        assert_eq!(b.application.arguments.as_deref(), Some("-original"));
        assert_eq!(
            b.application.window_path.as_deref(),
            Some("C:\\Steam\\bin\\cef\\steamwebhelper.exe")
        );
        assert_eq!(
            std::fs::read(dir.path().join("config.v16.backup.json")).unwrap(),
            bytes
        );
    }
    #[test]
    fn v15_preserves_folder_root_layout_and_exact_backup_then_saves_tabs() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 15.into();
        old["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([{
            "id":"files", "kind":"folders", "placement":"bottom", "tasks":[],
            "source":"C:\\Users", "folderView":"icons", "controlsHidden":true
        }]);
        old["profiles"][0]["pages"][0]["layout"] =
            serde_json::json!({"files":{"x":0,"y":0,"w":9,"h":4}});
        let bytes = serde_json::to_vec_pretty(&old).unwrap();
        std::fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = super::Store::open(dir.path().into()).unwrap();
        let mut config = store.config.clone().unwrap();
        assert_eq!(config.schema_version, 19);
        assert_eq!(
            std::fs::read(dir.path().join("config.v15.backup.json")).unwrap(),
            bytes
        );
        let page = &mut config.profiles[0].pages[0];
        assert_eq!(page.layout["files"].w, 9.0);
        let w = &mut page.widgets[0];
        assert_eq!(w.source.as_deref(), Some("C:\\Users"));
        assert!(w.controls_hidden);
        assert_eq!(w.folder_view, crate::model::FolderView::Icons);
        w.folder_tabs = vec![
            crate::model::FolderTab {
                location: None,
                startup: Default::default(),
                id: "first".into(),
                source: w.source.clone(),
            },
            crate::model::FolderTab {
                location: None,
                startup: Default::default(),
                id: "second".into(),
                source: Some("D:\\".into()),
            },
        ];
        w.active_folder_tab = Some("second".into());
        store.save(config).unwrap();
        let next = super::Store::open(dir.path().into())
            .unwrap()
            .config
            .unwrap();
        assert_eq!(next.profiles[0].pages[0].widgets[0].folder_tabs.len(), 2);
        assert_eq!(
            next.profiles[0].pages[0].widgets[0]
                .active_folder_tab
                .as_deref(),
            Some("second")
        );
    }
    #[test]
    fn v14_keeps_exact_backup_and_persists_folder_controls() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 14.into();
        old["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([{
            "id":"files", "kind":"folders", "placement":"bottom", "tasks":[],
            "source":"C:\\Users"
        }]);
        for profile in old["profiles"].as_array_mut().unwrap() {
            for page in profile["pages"].as_array_mut().unwrap() {
                for widget in page["widgets"].as_array_mut().unwrap() {
                    widget.as_object_mut().unwrap().remove("controlsHidden");
                    widget.as_object_mut().unwrap().remove("folderView");
                }
            }
        }
        let bytes = serde_json::to_vec_pretty(&old).unwrap();
        std::fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = super::Store::open(dir.path().into()).unwrap();
        let mut next = store.config.clone().unwrap();
        assert_eq!(next.schema_version, 19);
        assert_eq!(
            std::fs::read(dir.path().join("config.v14.backup.json")).unwrap(),
            bytes
        );
        assert!(!next.profiles[0].pages[0].widgets[0].controls_hidden);
        next.profiles[0].pages[0].widgets[0].controls_hidden = true;
        next.profiles[0].pages[0].widgets[0].folder_view = crate::model::FolderView::Icons;
        store.save(next).unwrap();
        let restored = super::Store::open(dir.path().into())
            .unwrap()
            .config
            .unwrap();
        assert!(restored.profiles[0].pages[0].widgets[0].controls_hidden);
        assert_eq!(
            restored.profiles[0].pages[0].widgets[0].folder_view,
            crate::model::FolderView::Icons
        );
    }
    #[test]
    fn v13_preserves_panel_and_exact_backup_before_folders_schema() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 13.into();
        let bytes = serde_json::to_vec_pretty(&old).unwrap();
        std::fs::write(dir.path().join("config.json"), &bytes).unwrap();
        std::fs::write(
            dir.path().join("quick-guide.json"),
            b"{\"hideOnStartup\":true}",
        )
        .unwrap();
        let store = super::Store::open(dir.path().into()).unwrap();
        let next = serde_json::to_value(store.config.unwrap()).unwrap();
        assert_eq!(next["schemaVersion"], 19);
        for (key, value) in old.as_object().unwrap() {
            if key != "schemaVersion" {
                assert_eq!(&next[key], value, "{key}");
            }
        }
        assert_eq!(
            std::fs::read(dir.path().join("config.v13.backup.json")).unwrap(),
            bytes
        );
        assert_eq!(
            std::fs::read(dir.path().join("quick-guide.json")).unwrap(),
            b"{\"hideOnStartup\":true}"
        );
    }
    #[test]
    fn v12_migration_preserves_content_and_creates_exact_backup() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 12.into();
        old.as_object_mut().unwrap().remove("dockShortcut");
        old["sidebarCollapsed"] = true.into();
        let bytes = serde_json::to_vec_pretty(&old).unwrap();
        std::fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = super::Store::open(dir.path().into()).unwrap();
        let next = store.config.clone().unwrap();
        assert_eq!(next.schema_version, 19);
        assert_eq!(next.dock_shortcut, "Ctrl+Alt+D");
        assert!(next.sidebar_collapsed);
        assert_eq!(
            serde_json::to_value(&next.profiles).unwrap(),
            old["profiles"]
        );
        store.save(next).unwrap();
        assert_eq!(
            std::fs::read(dir.path().join("config.v12.backup.json")).unwrap(),
            bytes
        );
    }
    #[test]
    fn v11_preserves_profiles_and_keeps_exact_backup_before_v12() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 11.into();
        old.as_object_mut().unwrap().remove("sidebarCollapsed");
        old.as_object_mut().unwrap().remove("collapseAnimation");
        let bytes = serde_json::to_vec_pretty(&old).unwrap();
        std::fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let store = super::Store::open(dir.path().into()).unwrap();
        let config = store.config.unwrap();
        assert_eq!(config.schema_version, 19);
        assert!(!config.sidebar_collapsed);
        assert!(config.collapse_animation);
        assert_eq!(
            serde_json::to_value(&config).unwrap()["profiles"],
            old["profiles"]
        );
        assert_eq!(
            std::fs::read(dir.path().join("config.v11.backup.json")).unwrap(),
            bytes
        );
    }
    #[test]
    fn v10_upgrade_keeps_original_theme_and_exact_backup() {
        let dir = tempfile::tempdir().unwrap();
        let mut value = serde_json::to_value(crate::model::sample()).unwrap();
        value["schemaVersion"] = 10.into();
        value["appearance"]["background"] = "#aabbcc".into();
        let bytes = serde_json::to_vec_pretty(&value).unwrap();
        std::fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = super::Store::open(dir.path().into()).unwrap();
        let config = store.config.clone().unwrap();
        assert_eq!(config.schema_version, 19);
        assert_eq!(config.appearance.background, "#aabbcc");
        assert!(config.profiles[0].appearance.is_none());
        store.save(config).unwrap();
        assert_eq!(
            std::fs::read(dir.path().join("config.v10.backup.json")).unwrap(),
            bytes
        );
    }
    use super::*;
    #[test]
    fn v6_layout_is_preserved_and_sensor_drive_roundtrips() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 6.into();
        let bytes = serde_json::to_vec(&old).unwrap();
        fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let upgraded = Store::open(dir.path().into()).unwrap().config.unwrap();
        assert_eq!(upgraded.schema_version, 19);
        assert_eq!(
            fs::read(dir.path().join("config.v6.backup.json")).unwrap(),
            bytes
        );
        let mut new = serde_json::to_value(upgraded).unwrap();
        assert_eq!(new["profiles"], old["profiles"]);
        new["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([{"id":"disk-widget","kind":"storage","placement":"bottom","tasks":[],"source":null,"drive":"D:\\"}]);
        let config: Config = serde_json::from_value(new.clone()).unwrap();
        validate(&config).unwrap();
        assert_eq!(
            serde_json::to_value(config).unwrap()["profiles"][0]["pages"][0]["widgets"][0]["drive"],
            "D:\\"
        );
        new["profiles"][0]["pages"][0]["widgets"][0]["drive"] = "C:\\Windows".into();
        assert!(validate(&serde_json::from_value(new).unwrap()).is_err());
    }
    #[test]
    fn migrates_v1_without_losing_profiles_and_keeps_original() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 1.into();
        old.as_object_mut().unwrap().remove("lifecycle");
        old["profiles"][0]["pages"][0]
            .as_object_mut()
            .unwrap()
            .remove("widgets");
        let bytes = serde_json::to_vec(&old).unwrap();
        fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = Store::open(dir.path().into()).unwrap();
        let config = store.config.clone().unwrap();
        assert_eq!(config.schema_version, 19);
        assert_eq!(config.profiles[0].name, "Design");
        assert_eq!(
            config.lifecycle.close_behavior,
            crate::model::CloseBehavior::Ask
        );
        assert!(config.profiles[0].pages[0].widgets.is_empty());
        store.save(config).unwrap();
        assert_eq!(
            fs::read(dir.path().join("config.v1.backup.json")).unwrap(),
            bytes
        );
        assert_eq!(
            Store::open(dir.path().into())
                .unwrap()
                .config
                .unwrap()
                .schema_version,
            19
        );
    }
    #[test]
    fn migrates_v2_preserving_widgets_tasks_and_lifecycle() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 2.into();
        old["appearance"].as_object_mut().unwrap().remove("blur");
        old["lifecycle"] =
            serde_json::json!({"closeBehavior":"tray","autostart":false,"startMinimized":true});
        old["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([
            {"id":"tasks1","kind":"tasks","placement":"bottom","tasks":[{"id":"task1","text":"Projeto preservado","done":true}],"source":null,"mediaMode":"native"},
            {"id":"music1","kind":"media","placement":"bottom","tasks":[],"source":"YouTube Music","mediaMode":"keys"}
        ]);
        old["profiles"][0]["pages"][0]["layout"] = serde_json::json!({
            "music1": {"x":8,"y":10,"w":8,"h":4},
            "tasks1": {"x":16,"y":10,"w":8,"h":4}
        });
        let bytes = serde_json::to_vec_pretty(&old).unwrap();
        fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = Store::open(dir.path().into()).unwrap();
        let config = store.config.clone().unwrap();
        assert_eq!(config.schema_version, 19);
        assert_eq!(config.appearance.blur, 32);
        let layout = &config.profiles[0].pages[0].layout;
        assert_eq!(
            (
                layout["music1"].x,
                layout["music1"].y,
                layout["music1"].w,
                layout["music1"].h
            ),
            (8.0, 10.0, 6.0, 3.0)
        );
        assert_eq!(
            (
                layout["tasks1"].x,
                layout["tasks1"].y,
                layout["tasks1"].w,
                layout["tasks1"].h
            ),
            (16.0, 10.0, 8.0, 4.0)
        );
        assert_eq!(
            config.lifecycle.close_behavior,
            crate::model::CloseBehavior::Tray
        );
        assert!(config.lifecycle.start_minimized);
        let widgets = &config.profiles[0].pages[0].widgets;
        assert_eq!(widgets.len(), 2);
        assert!(widgets[0].tasks[0].done);
        assert_eq!(widgets[0].tasks[0].text, "Projeto preservado");
        assert_eq!(widgets[1].source.as_deref(), Some("YouTube Music"));
        assert_eq!(widgets[1].media_mode, crate::model::MediaMode::Keys);
        store.save(config).unwrap();
        assert_eq!(
            fs::read(dir.path().join("config.v2.backup.json")).unwrap(),
            bytes
        );
        assert_eq!(
            Store::open(dir.path().into())
                .unwrap()
                .config
                .unwrap()
                .profiles[0]
                .pages[0]
                .widgets
                .len(),
            2
        );
    }
    #[test]
    fn roundtrip_backup_and_recovery() {
        let dir = tempfile::tempdir().unwrap();
        let mut store = Store::open(dir.path().into()).unwrap();
        let c = crate::model::sample();
        store.save(c.clone()).unwrap();
        let mut changed = c;
        changed.appearance.gap = 24;
        store.save(changed).unwrap();
        assert_eq!(
            Store::open(dir.path().into())
                .unwrap()
                .config
                .unwrap()
                .appearance
                .gap,
            24
        );
        fs::write(dir.path().join("config.json"), b"broken").unwrap();
        let recovered = Store::open(dir.path().into()).unwrap();
        assert!(recovered.warning.is_some());
        assert_eq!(recovered.config.unwrap().appearance.gap, 16);
    }
    #[test]
    fn future_schema_is_preserved() {
        let dir = tempfile::tempdir().unwrap();
        let text = br#"{"schemaVersion":99}"#;
        fs::write(dir.path().join("config.json"), text).unwrap();
        assert!(Store::open(dir.path().into()).is_err());
        assert_eq!(fs::read(dir.path().join("config.json")).unwrap(), text);
    }
}

#[cfg(test)]
mod upgrade_eight_tests {
    use super::*;
    #[test]
    fn v9_migration_preserves_bytes_layout_and_roundtrips_surface_overrides() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 9.into();
        for key in ["theme", "accent", "surface", "backgroundImage"] {
            old["appearance"].as_object_mut().unwrap().remove(key);
        }
        old["profiles"][0]["pages"][0]["widgets"] =
            serde_json::json!([{"id":"cpu","kind":"cpu","placement":"top","tasks":[]}]);
        old["profiles"][0]["pages"][0]["layout"] =
            serde_json::json!({"cpu":{"x":3,"y":1,"w":4,"h":4}});
        let original = serde_json::to_vec_pretty(&old).unwrap();
        fs::write(dir.path().join("config.json"), &original).unwrap();
        let mut store = Store::open(dir.path().into()).unwrap();
        let mut next = store.config.clone().unwrap();
        assert_eq!(next.schema_version, 19);
        next.appearance.theme = crate::model::Theme::Neon;
        next.appearance.surface.opacity = Some(22);
        next.profiles[0].pages[0].widgets[0].surface.blur = Some(0);
        store.save(next).unwrap();
        assert_eq!(
            fs::read(dir.path().join("config.v9.backup.json")).unwrap(),
            original
        );
        let reopened = Store::open(dir.path().into()).unwrap().config.unwrap();
        assert_eq!(reopened.appearance.surface.opacity, Some(22));
        assert_eq!(
            reopened.profiles[0].pages[0].widgets[0].surface.blur,
            Some(0)
        );
        assert_eq!(reopened.profiles[0].pages[0].layout["cpu"].x, 3.0);
    }
    #[test]
    fn upgrades_v8_without_moving_items_and_preserves_original_bytes() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 8.into();
        let page = &mut old["profiles"][0]["pages"][0];
        page.as_object_mut().unwrap().remove("locked");
        page["widgets"] = serde_json::json!([{"id":"b","kind":"cpu","placement":"top","tasks":[]}]);
        page["layout"] = serde_json::json!({"b":{"x":7,"y":5,"w":4,"h":4}});
        let bytes = serde_json::to_vec_pretty(&old).unwrap();
        fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = Store::open(dir.path().into()).unwrap();
        let mut next = store.config.clone().unwrap();
        assert_eq!(next.schema_version, 19);
        assert!(next.profiles[0].pages[0].locked.is_empty());
        assert_eq!(next.profiles[0].pages[0].layout["b"].x, 7.0);
        next.profiles[0].pages[0].locked.push("b".into());
        store.save(next).unwrap();
        assert_eq!(
            fs::read(dir.path().join("config.v8.backup.json")).unwrap(),
            bytes
        );
        let reopened = Store::open(dir.path().into()).unwrap().config.unwrap();
        assert_eq!(reopened.profiles[0].pages[0].locked, vec!["b"]);
        assert_eq!(reopened.profiles[0].pages[0].layout["b"].y, 5.0);
    }
    #[test]
    fn preserves_v7_bytes_and_combines_sensor_widgets_without_moving_usage() {
        let dir = tempfile::tempdir().unwrap();
        let mut old = serde_json::to_value(crate::model::sample()).unwrap();
        old["schemaVersion"] = 7.into();
        old["profiles"][0]["pages"][0]["widgets"] = serde_json::json!([
            {"id":"usage","kind":"cpu","placement":"top","tasks":[]},
            {"id":"temperature","kind":"cputemp","placement":"bottom","tasks":[]},
            {"id":"orphan","kind":"gputemp","placement":"bottom","tasks":[]}
        ]);
        old["profiles"][0]["pages"][0]["layout"] = serde_json::json!({
            "usage":{"x":0,"y":0,"w":4,"h":4},
            "temperature":{"x":4,"y":0,"w":3,"h":4},
            "orphan":{"x":7,"y":0,"w":3,"h":4}
        });
        old["profiles"][0]["pages"][0]["buttons"] = serde_json::json!([{"id":"app","name":"Old app","kind":"application","target":"C:\\Windows\\notepad.exe","icon":"app","color":"#ffffff","image":null}]);
        let bytes = serde_json::to_vec(&old).unwrap();
        fs::write(dir.path().join("config.json"), &bytes).unwrap();
        let mut store = Store::open(dir.path().into()).unwrap();
        let next = store.config.clone().unwrap();
        assert_eq!(next.schema_version, 19);
        let page = &next.profiles[0].pages[0];
        assert_eq!(page.widgets.len(), 2);
        assert_eq!(page.widgets[0].kind, crate::model::WidgetKind::Cpu);
        assert_eq!(page.widgets[1].kind, crate::model::WidgetKind::Gpu);
        assert_eq!(page.layout["usage"].x, 0.0);
        assert_eq!(page.layout["orphan"].x, 7.0);
        assert!(!page.layout.contains_key("temperature"));
        assert_eq!(
            page.buttons[0].application.mode,
            crate::model::ApplicationMode::Launch
        );
        store.save(next).unwrap();
        assert_eq!(
            fs::read(dir.path().join("config.v7.backup.json")).unwrap(),
            bytes
        );
        assert_eq!(
            Store::open(dir.path().into())
                .unwrap()
                .config
                .unwrap()
                .schema_version,
            19
        );
    }
}
