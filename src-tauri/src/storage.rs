use crate::model::{validate, Config};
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
fn read(path: &Path) -> Result<Config, String> {
    if fs::metadata(path).map_err(|e| e.to_string())?.len() > MAX_BYTES {
        return Err("Arquivo de configuração excede 32 MB.".into());
    }
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    let mut value: serde_json::Value = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    let version = value.get("schemaVersion").and_then(|v| v.as_u64());
    if !matches!(version, Some(1 | 2)) {
        return Err("VERSAO: configuração de outra versão; dados preservados.".into());
    }
    if version == Some(1) {
        value["schemaVersion"] = 2.into();
    }
    let config: Config = serde_json::from_value(value).map_err(|e| e.to_string())?;
    validate(&config)?;
    // Keep the original v1 bytes, independent of the rotating save backup.
    if version == Some(1) {
        let backup = path.with_file_name("config.v1.backup.json");
        if !backup.exists() {
            atomic_write(&backup, &bytes)?;
        }
    }
    Ok(config)
}
impl Store {
    pub fn open(dir: PathBuf) -> Result<Self, String> {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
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
fn atomic_write(path: &Path, bytes: &[u8]) -> Result<(), String> {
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
    use super::*;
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
        assert_eq!(config.schema_version, 2);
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
