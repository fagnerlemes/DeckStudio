//! One verified patch checkpoint. Program replacement is last, after compatible data.
use crate::storage::atomic_write;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    process::Command,
};
use tauri::Manager;

// Known uninstallers: the one shipped up to the 1.2.2 patches, and the one inside the
// complete 1.2.2 installer built with the Claude workflow (the base of the 1.2.3 patch).
const UNINSTALLERS: &[&str] = &[
    "4C2D8278A4F6DC3D1256E9D262F145EE64B3EB082D1E263D05D6F49FEC93192C",
    "7671C9E0DA236C3C662E3F7FDC132830A87E2C19493A92BE6EF260A3805F69E4",
    // Complete 1.2.10 installer (28/11/2026), the base of the 1.2.11 patch.
    "6E492B21B259C7780E23A306714C0D656462443216DE3B1CDA5EDF2CC2CF9816",
];
// deck-studio.exe of the complete 1.2.2 installer (12/11/2026). Its recovery copy,
// created by the 1.2.3 patch, is named deck-studio.1.2.2-before-1.2.3.exe.
const BASE_122_INSTALLER: &str = "02AF55F26FCEC781B7CAFADBCBB940FC24E45FE572EAB4B77953BBCD6D2A9A18";
// First 1.2.3 build (installed through the first 1.2.3 patch on 12/11/2026). The Revision 2
// patch keeps it as deck-studio.1.2.3-before-1.2.3-rev2.exe.
const BASE_123_FIRST: &str = "A8D01270F87C5C958DF522F4E54E7A7C5C81284D7FC6ECAD2B9C9F036D15101C";
// 1.2.3 Revision 2 build (also the executable inside the complete 1.2.3 installer). The
// Revision 3 patch keeps it as deck-studio.1.2.3-before-1.2.3-rev3.exe.
const BASE_123_REV2: &str = "8D8AAE59F53A66F3DE1E263F5499454FABA3E1A5906D66C3DB8EE76DDBA95A91";
// 1.2.3 Revision 3 build (14/11/2026). The 1.2.4 patch keeps it as
// deck-studio.1.2.3-before-1.2.4.exe.
const BASE_123_REV3: &str = "0D3A8A9E52666C233B02424F71E9C663BA7666C3AD0F0AC0A1B903FADF9F4160";
// 1.2.4 build (14/11/2026). The 1.2.5 patch keeps it as deck-studio.1.2.4-before-1.2.5.exe.
const BASE_124: &str = "B2BB5A8135A80DD404B92111C5D59BF1FDC68F0DD8737C5372731071C35F20CD";
// 1.2.5 build (14/11/2026). The 1.2.6 patch keeps it as deck-studio.1.2.5-before-1.2.6.exe.
const BASE_125: &str = "81F270B1A3B77D0CF16EECF94312AE6F48396D633FFBA83C137467D4BB5EDDEB";
// 1.2.6 build (15/11/2026). The 1.2.7 patch keeps it as deck-studio.1.2.6-before-1.2.7.exe.
const BASE_126: &str = "F132C759E475317B53C36C8547CD5F434992E6D3C3F2225EF03DC166F3606E62";
// 1.2.7 build (15/11/2026). The 1.2.8 patch keeps it as deck-studio.1.2.7-before-1.2.8.exe. The same
// patch also accepts the 1.2.6 build and keeps it under the existing 1.2.7 recovery name.
const BASE_127: &str = "13D46C5F037FF27E4FD9C68D493BCE80AD0E81DA8EC31FF003FBBBE76AF888E9";
// 1.2.8 build (16/11/2026, same exe as the complete 1.2.8 installer). The 1.2.9 patch keeps it
// as deck-studio.1.2.8-before-1.2.9.exe.
const BASE_128: &str = "B116BB8077BEAA3795B3032369831DA702654B08F236B2880B3FDD9D3441A8ED";
// First 1.2.9 build (17/11/2026, patch tested by the user). The 1.2.9 Revision 2 patch keeps it
// as deck-studio.1.2.9-before-1.2.9-rev2.exe.
const BASE_129: &str = "9466FA45DD22AB77C4E07364B0F8DE5C951F281F49E858E645150C5141307803";
// 1.2.9 Revision 2 build (18/11/2026, applied by the user). The Revision 3 correction patch keeps it
// as deck-studio.1.2.9-before-1.2.9-rev3.exe.
const BASE_129_REV2: &str = "6B8EEF83B0F9358653F04A35AD39BADE16CD7E9DB011C2909F4DABD32F2EBDE4";
// 1.2.10 build (28/11/2026, complete installer). The 1.2.11 patch keeps it as
// deck-studio.1.2.10-before-1.2.11.exe.
const BASE_1210: &str = "90AA2358FB39AF0528876289FDC9E949D91AB887E8F262D6669AE5ADD3899BC3";
const BASES: &[(&str, &str)] = &[
    ("1.2.10", BASE_1210),
    ("1.2.9", BASE_129_REV2),
    ("1.2.9", BASE_129),
    ("1.2.8", BASE_128),
    ("1.2.7", BASE_127),
    ("1.2.6", BASE_126),
    ("1.2.5", BASE_125),
    ("1.2.4", BASE_124),
    ("1.2.3", BASE_123_REV3),
    ("1.2.3", BASE_123_REV2),
    ("1.2.3", BASE_123_FIRST),
    ("1.2.2", BASE_122_INSTALLER),
    ("1.2.2", "67F11A92702A4B9DC7DCE11E770B0389BB9E3D9037B771275F554C1F40AFA2FE"),
    ("1.2.1", "E3D06773AD681E21BDA7506FDA1B995256470AEDDAF1EC25D1A75A780CD95FE7"),
    ("1.2.1", "253BE5C976C2950AFD4D979375F6CAB35B3FC224ED6435C68869AE05B1CDA966"),
    ("1.2.0", "CE07FCA21948BC65F56760864524FD35974DB905E254DDCB7BABCDA18DECDCA2"),
    (
        "1.2.0",
        "1269855E2D53CF9428B022A5CEE881CF873C95B5A222E48409E60CBE646A97A2",
    ),
    (
        "1.2.0",
        "CEEFB408196BA50B8A338F0583E2D02394F17C43FE68D5B359D01B49BC985194",
    ),
    (
        "1.2.0",
        "046AD987432AC628AB44A80BFAEB0A93F644336DD26AAD6DDD28AD204F148DC5",
    ),
    (
        "1.2.0",
        "8B397D31F1AC03AAD3D1A48C2D9B241D9668BC187524A7542858689CF0B87BC0",
    ),
    (
        "1.2.0",
        "1456F6ED9DE5ADE4E733923DCCC62069C5252F2DB17E0F2D10889987F7F86BCD",
    ),
    (
        "1.1.5",
        "0DA6BC366CDCE18DE2C09D3BE4220F21B8A738B4E37BACB3AC4F52AEC1235150",
    ),
    (
        "1.1.6",
        "34CB27F08562C28181784D51F148038307856878EE85CF4207E611C356741A2C",
    ),
    (
        "1.1.7",
        "9418DAADF4CB2C5307DF876B6A754D40243FFCC21E1F52BFF565A410F0B4D044",
    ),
    (
        "1.1.8",
        "8BB0C65D5D49163403CB5FC7EC8C5558B078DFAF92FDF74B810021EAFF4CB5E6",
    ),
    (
        "1.1.8",
        "B814341AB4F27CFD36AEDFE96D66D4D6286E525F05DAF13FA4D7F56E3956536B",
    ),
    (
        "1.1.8",
        "A7D38EBA2B073B85A99B5F9914AA06CEF7752D09BF02FBB0F057A44FEBA923BC",
    ),
    (
        "1.1.8",
        "085762E039BB8A1348915DA9625164B9C83E29D8F327DEC69CE4C2DF61B8A0D7",
    ),
    (
        "1.1.8",
        "6BC2F0398023ADA32C29543795F0BAB4393D05DEC05078BB23E6E1F638C71A0F",
    ),
    (
        "1.1.9",
        "A55F84B1EF51CAECA5985133CBF78CDBB1EF7465F1216DEE7353EBB34BA305DE",
    ),
];
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Checkpoint {
    install: PathBuf,
    data: PathBuf,
    version: String,
    current: String,
    previous: String,
    config: String,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    available: bool,
    version: Option<String>,
    reason: String,
    recovery_folder: Option<String>,
}
fn hash(path: &Path) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hash = Sha256::new();
    let mut chunk = [0u8; 65536];
    loop {
        let n = file.read(&mut chunk).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hash.update(&chunk[..n]);
    }
    Ok(format!("{:X}", hash.finalize()))
}
fn verified(path: &Path, expected: &str) -> Result<(), String> {
    if hash(path)? != expected {
        return Err(format!(
            "Arquivo de recuperação alterado: {}",
            path.display()
        ));
    }
    Ok(())
}
fn verified_uninstaller(path: &Path) -> Result<(), String> {
    let found = hash(path)?;
    if !UNINSTALLERS.contains(&found.as_str()) {
        return Err(format!(
            "Arquivo de recuperação alterado: {}",
            path.display()
        ));
    }
    Ok(())
}
fn canonical(path: &Path) -> Result<PathBuf, String> {
    path.canonicalize().map_err(|e| e.to_string())
}
fn config_bytes(path: &Path) -> Result<Vec<u8>, String> {
    if fs::metadata(path).map_err(|e| e.to_string())?.len() > 32 * 1024 * 1024 {
        return Err("Painel excede o limite de recuperação.".into());
    }
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    let value: serde_json::Value = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    if !value.is_object() || value.get("profiles").and_then(|p| p.as_array()).is_none() {
        return Err("Painel de recuperação inválido.".into());
    }
    Ok(bytes)
}
fn root(data: &Path, current: &str) -> PathBuf {
    data.join("update-recovery").join(current)
}
// Name suffix of the recovery copy a patch leaves next to the installed executable.
fn backup_suffix<'a>(version: &str, previous: &str) -> &'a str {
    if previous == BASE_1210 { return "1.2.11"; }
    if previous == BASE_129_REV2 { return "1.2.9-rev3"; }
    if previous == BASE_129 { return "1.2.9-rev2"; }
    if previous == BASE_128 { return "1.2.9"; }
    if previous == BASE_127 { return "1.2.8"; }
    if previous == BASE_126 { return "1.2.7"; }
    if previous == BASE_125 { return "1.2.6"; }
    if previous == BASE_124 { return "1.2.5"; }
    if previous == BASE_123_REV3 { return "1.2.4"; }
    if previous == BASE_123_REV2 { return "1.2.3-rev3"; }
    if previous == BASE_123_FIRST { return "1.2.3-rev2"; }
    if previous == BASE_122_INSTALLER { return "1.2.3"; }
    if version == "1.2.2" { return "1.2.2-rev2"; }
    if version == "1.2.0" || version == "1.2.1" {
        "1.2.2"
    } else {
        "1.2.0"
    }
}
fn previous(c: &Checkpoint) -> PathBuf {
    c.install.join(format!(
        "deck-studio.{}-before-{}.exe",
        c.version,
        backup_suffix(&c.version, &c.previous)
    ))
}
fn read_checkpoint(dir: &Path) -> Result<Checkpoint, String> {
    let file = dir.join("checkpoint.json");
    if fs::metadata(&file)
        .map_err(|_| "Não há uma atualização anterior com recuperação disponível.".to_string())?
        .len()
        > 8192
    {
        return Err("Registro de recuperação inválido.".into());
    }
    let c: Checkpoint = serde_json::from_slice(&fs::read(file).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    if !BASES
        .iter()
        .any(|(v, h)| *v == c.version && *h == c.previous)
        || c.current.len() != 64
        || !c.current.bytes().all(|b| b.is_ascii_hexdigit())
    {
        return Err("Versão de recuperação não reconhecida.".into());
    }
    if canonical(dir)? != canonical(&root(&c.data, &c.current))? {
        return Err("Pasta de recuperação divergente.".into());
    }
    verified(&c.install.join("deck-studio.exe"), &c.current)?;
    verified(&previous(&c), &c.previous)?;
    verified_uninstaller(&c.install.join("uninstall.exe"))?;
    verified(&dir.join("config.before-update.json"), &c.config)?;
    config_bytes(&dir.join("config.before-update.json"))?;
    Ok(c)
}
// Called before deserializing/migrating or saving any 1.2.0 configuration.
pub fn capture(data: &Path) -> Result<(), String> {
    if cfg!(debug_assertions) {
        return Ok(());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    capture_at(data, &exe)
}
fn capture_at(data: &Path, exe: &Path) -> Result<(), String> {
    crate::sync::recover(data)?;
    let install = canonical(exe.parent().ok_or("Instalação indisponível")?)?;
    let current = hash(&exe)?;
    let dir = root(data, &current);
    if dir.join("checkpoint.json").exists() && !dir.join("rollback-completed").exists() {
        return Ok(());
    }
    let Some((version, old_hash)) = BASES.iter().find(|(v, h)| {
        hash(&install.join(format!("deck-studio.{v}-before-{}.exe", backup_suffix(v, h))))
            .is_ok_and(|value| value == *h)
    }) else {
        return Ok(());
    };
    verified_uninstaller(&install.join("uninstall.exe"))?;
    let bytes = config_bytes(&data.join("config.json"))?;
    // Never call a newly created 1.2.0 panel a pre-update checkpoint. Only bases older
    // than 1.2.0 can have a panel without these features; 1.2.x panels legitimately have them.
    let value: serde_json::Value = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    if version.starts_with("1.1.")
        && (value
            .pointer("/lifecycle/motion")
            .is_some_and(|v| !v.is_null())
            || value
                .pointer("/appearance/shader")
                .is_some_and(|v| !v.is_null())
            || value["profiles"].as_array().is_some_and(|p| {
                p.iter().any(|p| {
                    p.pointer("/appearance/shader")
                        .is_some_and(|v| !v.is_null())
                })
            }))
    {
        return Err("O painel já contém recursos da 1.2.0; a reversão não será habilitada sem uma cópia anterior.".into());
    }
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    atomic_write(&dir.join("config.before-update.json"), &bytes)?;
    let c = Checkpoint {
        install,
        data: canonical(data)?,
        version: version.to_string(),
        current,
        previous: old_hash.to_string(),
        config: hash(&dir.join("config.before-update.json"))?,
    };
    atomic_write(
        &dir.join("checkpoint.json"),
        &serde_json::to_vec(&c).map_err(|e| e.to_string())?,
    )?;
    if dir.join("rollback-completed").exists() {
        fs::remove_file(dir.join("rollback-completed")).map_err(|e| e.to_string())?;
    }
    Ok(())
}
fn location(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let state = app.state::<crate::AppState>();
    let store = state.0.lock().map_err(|e| e.to_string())?;
    let data = &store.as_ref().map_err(|e| e.clone())?.dir;
    Ok(root(
        data,
        &hash(&std::env::current_exe().map_err(|e| e.to_string())?)?,
    ))
}
#[tauri::command]
pub async fn rollback_status(app: tauri::AppHandle) -> Status {
    tauri::async_runtime::spawn_blocking(move || {
        let result = location(&app).and_then(|dir| read_checkpoint(&dir).map(|c| (dir, c)));
        match result {
            Ok((dir, c)) => Status {
                available: !cfg!(debug_assertions),
                version: Some(c.version),
                reason: String::new(),
                recovery_folder: Some(dir.display().to_string()),
            },
            Err(e) => Status {
                available: false,
                version: None,
                reason: e,
                recovery_folder: None,
            },
        }
    })
    .await
    .unwrap_or(Status {
        available: false,
        version: None,
        reason: "Não foi possível conferir a recuperação.".into(),
        recovery_folder: None,
    })
}
#[tauri::command]
pub async fn rollback_update(app: tauri::AppHandle) -> Result<(), String> {
    if cfg!(debug_assertions) {
        return Err("Reversão disponível somente na instalação publicada.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let updates = app.state::<crate::updates::Updates>();
        let _guard = updates.begin()?;
        if crate::lifecycle::is_editing() || crate::file_menu::is_open() {
            return Err(
                "Conclua a organização ou a operação de arquivos antes de reverter.".into(),
            );
        }
        let dir = location(&app)?;
        let c = read_checkpoint(&dir)?;
        let runner = dir.join("rollback-runner.exe");
        fs::copy(c.install.join("deck-studio.exe"), &runner).map_err(|e| e.to_string())?;
        verified(&runner, &c.current)?;
        // The child signals readiness only after holding a handle to this exact process.
        let ready = dir.join("runner.ready");
        if ready.exists() {
            fs::remove_file(&ready).map_err(|e| e.to_string())?;
        }
        use std::os::windows::process::CommandExt;
        Command::new(runner)
            .arg("--rollback-helper")
            .arg(std::process::id().to_string())
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| e.to_string())?;
        for _ in 0..100 {
            if ready.exists() {
                app.exit(0);
                return Ok(());
            }
            std::thread::sleep(std::time::Duration::from_millis(50));
        }
        Err("O auxiliar não iniciou. O Deck e o painel foram preservados.".into())
    })
    .await
    .map_err(|e| e.to_string())?
}
fn apply(dir: &Path, c: &Checkpoint) -> Result<PathBuf, String> {
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let attempt = dir.join(format!("before-rollback-{stamp}"));
    fs::create_dir(&attempt).map_err(|e| e.to_string())?;
    crate::sync::recover(&c.data)?;
    let current = config_bytes(&c.data.join("config.json"))?;
    let restored = config_bytes(&dir.join("config.before-update.json"))?;
    let panel: serde_json::Value = serde_json::from_slice(&current).map_err(|e| e.to_string())?;
    atomic_write(
        &attempt.join("Painel-atual.deckstudio.json"),
        &serde_json::to_vec_pretty(
            &serde_json::json!({"format":"deck-studio-backup","version":1,"config":panel}),
        )
        .map_err(|e| e.to_string())?,
    )?;
    let names = ["config.json", "config.backup.json", "sync-local.json"];
    let mut backups = Vec::new();
    for name in names {
        let path = c.data.join(name);
        let bytes = if path.exists() {
            Some(fs::read(&path).map_err(|e| e.to_string())?)
        } else {
            None
        };
        if let Some(bytes) = &bytes {
            atomic_write(&attempt.join(name), bytes)?;
        }
        backups.push((path, bytes));
    }
    fs::copy(
        c.install.join("deck-studio.exe"),
        attempt.join("deck-studio-1.2.0.exe"),
    )
    .map_err(|e| e.to_string())?;
    verified(&attempt.join("deck-studio-1.2.0.exe"), &c.current)?;
    let old_exe = fs::read(previous(c)).map_err(|e| e.to_string())?;
    let result = (|| {
        if let Some((path, Some(bytes))) =
            backups.iter().find(|(p, _)| p.ends_with("sync-local.json"))
        {
            let mut local: serde_json::Value =
                serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
            local["enabled"] = serde_json::json!(false);
            atomic_write(
                path,
                &serde_json::to_vec(&local).map_err(|e| e.to_string())?,
            )?;
        }
        atomic_write(&c.data.join("config.backup.json"), &restored)?;
        atomic_write(&c.data.join("config.json"), &restored)?;
        // Last fallible mutation: a prior version must never read the newer panel.
        atomic_write(&c.install.join("deck-studio.exe"), &old_exe)
    })();
    if let Err(error) = result {
        let mut failures = Vec::new();
        for (path, bytes) in backups {
            let restored = match bytes {
                Some(b) => atomic_write(&path, &b),
                None => {
                    if path.exists() {
                        fs::remove_file(path).map_err(|e| e.to_string())
                    } else {
                        Ok(())
                    }
                }
            };
            if let Err(e) = restored {
                failures.push(e);
            }
        }
        return Err(format!(
            "Reversão interrompida: {error}. Cópia atual em {}. {}",
            attempt.display(),
            failures.join("; ")
        ));
    }
    Ok(attempt)
}
fn consume_recovery_pair(c: &Checkpoint, attempt: &Path) -> Result<(), String> {
    // Keep the consumed pair with the recovery record, not in the install folder:
    // the next application of the patch must not collide with an existing backup.
    // `None` means "any known uninstaller".
    for (source, name, expected) in [
        (previous(c), "restored-base.exe", Some(c.previous.as_str())),
        (
            c.install.join(format!(
                "uninstall.{}-before-{}.exe",
                c.version,
                backup_suffix(&c.version, &c.previous)
            )),
            "restored-uninstaller.exe",
            None,
        ),
    ] {
        if !source.exists() {
            continue;
        }
        let check = |path: &Path| match expected {
            Some(hash) => verified(path, hash),
            None => verified_uninstaller(path),
        };
        check(&source)?;
        let saved = attempt.join(name);
        fs::copy(&source, &saved).map_err(|e| e.to_string())?;
        check(&saved)?;
        fs::remove_file(&source).map_err(|e| e.to_string())?;
    }
    Ok(())
}
fn record_version(c: &Checkpoint) -> Result<(), String> {
    use windows::{
        core::{w, PCWSTR},
        Win32::{Foundation::ERROR_SUCCESS, System::Registry::*},
    };
    let mut installed = [0u16; 32768];
    let mut size = (installed.len() * 2) as u32;
    let code = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            w!("Software\\fagnerlemes\\Deck Studio"),
            PCWSTR::null(),
            RRF_RT_REG_SZ,
            None,
            Some(installed.as_mut_ptr().cast()),
            Some(&mut size),
        )
    };
    if code != ERROR_SUCCESS {
        return Ok(());
    }
    let len = installed
        .iter()
        .position(|c| *c == 0)
        .unwrap_or(installed.len());
    let registered = PathBuf::from(String::from_utf16_lossy(&installed[..len]));
    if canonical(&registered).ok() != canonical(&c.install).ok() {
        return Ok(());
    }
    let version: Vec<u16> = c.version.encode_utf16().chain(Some(0)).collect();
    let code = unsafe {
        RegSetKeyValueW(
            HKEY_CURRENT_USER,
            w!("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Deck Studio"),
            w!("DisplayVersion"),
            REG_SZ.0,
            Some(version.as_ptr().cast()),
            (version.len() * 2) as u32,
        )
    };
    if code != ERROR_SUCCESS {
        return Err(format!("Programa revertido, mas a versão na lista de aplicativos do Windows não pôde ser atualizada: {}",code.0));
    }
    Ok(())
}
pub fn helper_entry() -> bool {
    let args: Vec<_> = std::env::args().collect();
    if args.get(1).map(String::as_str) != Some("--rollback-helper") {
        return false;
    }
    let result = (|| -> Result<(), String> {
        use windows::Win32::{
            Foundation::{CloseHandle, WAIT_OBJECT_0},
            System::Threading::{OpenProcess, WaitForSingleObject, PROCESS_SYNCHRONIZE},
        };
        let pid = args
            .get(2)
            .and_then(|s| s.parse::<u32>().ok())
            .ok_or("Processo de origem inválido")?;
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let dir = exe.parent().ok_or("Auxiliar sem pasta")?;
        if exe.file_name().and_then(|s| s.to_str()) != Some("rollback-runner.exe") {
            return Err("Auxiliar fora da pasta de recuperação.".into());
        }
        let c = read_checkpoint(dir)?;
        verified(&exe, &c.current)?;
        let process =
            unsafe { OpenProcess(PROCESS_SYNCHRONIZE, false, pid) }.map_err(|e| e.to_string())?;
        let ready = atomic_write(&dir.join("runner.ready"), b"ready");
        let wait = if ready.is_ok() {
            unsafe { WaitForSingleObject(process, 30000) }
        } else {
            windows::Win32::Foundation::WAIT_FAILED
        };
        let _ = unsafe { CloseHandle(process) };
        ready?;
        if wait != WAIT_OBJECT_0 {
            return Err("O Deck não encerrou; nenhum arquivo foi substituído.".into());
        }
        // Revalidate after the original process is gone, before any mutation.
        let c = read_checkpoint(dir)?;
        let result = apply(dir, &c);
        if result.is_ok() {
            let _ = atomic_write(&dir.join("rollback-completed"), b"complete");
            if let Ok(attempt) = &result {
                if let Err(e) = consume_recovery_pair(&c, attempt) {
                    let _=atomic_write(&dir.join("cleanup-warning.txt"),format!("Reversão concluída. Antes de reaplicar o patch, confira os arquivos de recuperação ainda na pasta de instalação: {e}").as_bytes());
                }
            }
            if let Err(e) = record_version(&c) {
                let _ = atomic_write(&dir.join("registry-warning.txt"), e.as_bytes());
            }
        }
        let message = match &result {
            Ok(path) => format!(
                "Reversão para {} concluída. Painel anterior à reversão: {}",
                c.version,
                path.display()
            ),
            Err(e) => e.clone(),
        };
        let _ = atomic_write(&dir.join("last-result.txt"), message.as_bytes());
        use std::os::windows::process::CommandExt;
        let skip_restart = cfg!(debug_assertions)
            && std::env::var_os("DECK_STUDIO_TEST_ROLLBACK_NO_RESTART").is_some()
            && std::env::var_os("DECK_STUDIO_TEST_DATA_DIR").is_some_and(|p| {
                canonical(Path::new(&p)).is_ok_and(|p| canonical(&c.data).is_ok_and(|d| d == p))
            });
        if !skip_restart {
            Command::new(c.install.join("deck-studio.exe"))
                .current_dir(&c.install)
                .creation_flags(0x08000000)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
        result.map(|_| ())
    })();
    if let Err(e) = result {
        use windows::{
            core::PCWSTR,
            Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK},
        };
        let text: Vec<u16> = format!("Não foi possível concluir a reversão.\n{e}")
            .encode_utf16()
            .chain(Some(0))
            .collect();
        unsafe {
            MessageBoxW(
                None,
                PCWSTR(text.as_ptr()),
                windows::core::w!("Deck Studio · Recuperação"),
                MB_OK | MB_ICONERROR,
            );
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "Reads the archived 1.1.9 base; does not launch any application"]
    fn captures_before_migration_and_refreshes_only_after_completed_rollback() {
        let (_temp, dir, c) = fixture();
        let release = Path::new(env!("CARGO_MANIFEST_DIR")).join("../releases/1.1.9");
        fs::copy(release.join("deck-studio.exe"), previous(&c)).unwrap();
        fs::copy(
            release.join("uninstall.exe"),
            c.install.join("uninstall.exe"),
        )
        .unwrap();
        let exe = c.install.join("deck-studio.exe");
        capture_at(&c.data, &exe).unwrap();
        assert_eq!(read_checkpoint(&dir).unwrap().version, "1.1.9");
        let saved = fs::read(dir.join("config.before-update.json")).unwrap();
        fs::write(
            c.data.join("config.json"),
            br#"{"profiles":[],"name":"changed after update"}"#,
        )
        .unwrap();
        capture_at(&c.data, &exe).unwrap();
        assert_eq!(
            fs::read(dir.join("config.before-update.json")).unwrap(),
            saved
        );
        fs::write(dir.join("rollback-completed"), b"complete").unwrap();
        capture_at(&c.data, &exe).unwrap();
        assert_eq!(
            fs::read(dir.join("config.before-update.json")).unwrap(),
            fs::read(c.data.join("config.json")).unwrap()
        );
        assert!(!dir.join("rollback-completed").exists());
        fs::write(previous(&c), b"tampered executable").unwrap();
        assert!(read_checkpoint(&dir).is_err());
    }
    #[test]
    #[ignore = "Reads the archived 1.2.0 base; never launches it"]
    fn captures_original_120_with_shader_and_motion_before_fix_migration() {
        let (_temp, dir, mut c) = fixture();
        c.version = "1.2.0".into();
        let release = Path::new(env!("CARGO_MANIFEST_DIR")).join("../releases/1.2.0");
        fs::copy(release.join("deck-studio.exe"), previous(&c)).unwrap();
        fs::copy(
            release.join("uninstall.exe"),
            c.install.join("uninstall.exe"),
        )
        .unwrap();
        let before = br#"{"profiles":[],"appearance":{"shader":{"preset":"aurora"}},"lifecycle":{"motion":{"level":"full","speed":100}}}"#;
        fs::write(c.data.join("config.json"), before).unwrap();
        capture_at(&c.data, &c.install.join("deck-studio.exe")).unwrap();
        assert_eq!(read_checkpoint(&dir).unwrap().version, "1.2.0");
        assert_eq!(
            fs::read(dir.join("config.before-update.json")).unwrap(),
            before
        );
    }
    fn fixture() -> (tempfile::TempDir, PathBuf, Checkpoint) {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("data");
        let install = temp.path().join("install");
        fs::create_dir_all(&data).unwrap();
        fs::create_dir_all(&install).unwrap();
        fs::write(install.join("deck-studio.exe"), b"current executable").unwrap();
        let current = hash(&install.join("deck-studio.exe")).unwrap();
        let dir = root(&data, &current);
        fs::create_dir_all(&dir).unwrap();
        fs::write(
            dir.join("config.before-update.json"),
            br#"{"profiles":[],"name":"old"}"#,
        )
        .unwrap();
        fs::write(
            data.join("config.json"),
            br#"{"profiles":[],"name":"recent work"}"#,
        )
        .unwrap();
        fs::write(data.join("config.backup.json"), b"prior rotating backup").unwrap();
        fs::write(
            data.join("sync-local.json"),
            br#"{"device":"local","enabled":true,"folder":"drive"}"#,
        )
        .unwrap();
        let c = Checkpoint {
            install,
            data,
            version: "1.1.9".into(),
            current,
            previous: "".into(),
            config: hash(&dir.join("config.before-update.json")).unwrap(),
        };
        fs::write(previous(&c), b"old executable").unwrap();
        (temp, dir, c)
    }
    #[test]
    fn restores_exact_old_panel_and_keeps_recent_work_in_importable_backup() {
        let (_temp, dir, c) = fixture();
        let attempt = apply(&dir, &c).unwrap();
        assert_eq!(
            fs::read(c.install.join("deck-studio.exe")).unwrap(),
            b"old executable"
        );
        assert_eq!(
            fs::read(c.data.join("config.json")).unwrap(),
            fs::read(dir.join("config.before-update.json")).unwrap()
        );
        assert_eq!(
            fs::read(c.data.join("config.backup.json")).unwrap(),
            fs::read(dir.join("config.before-update.json")).unwrap()
        );
        let backup: serde_json::Value = serde_json::from_slice(
            &fs::read(attempt.join("Painel-atual.deckstudio.json")).unwrap(),
        )
        .unwrap();
        assert_eq!(backup["format"], "deck-studio-backup");
        assert_eq!(backup["config"]["name"], "recent work");
        let local: serde_json::Value =
            serde_json::from_slice(&fs::read(c.data.join("sync-local.json")).unwrap()).unwrap();
        assert_eq!(local["enabled"], false);
        assert_eq!(local["folder"], "drive");
        assert_eq!(
            fs::read(attempt.join("deck-studio-1.2.0.exe")).unwrap(),
            b"current executable"
        );
    }
    #[test]
    fn locked_executable_rolls_back_all_data_changes() {
        use std::os::windows::fs::OpenOptionsExt;
        let (_temp, dir, c) = fixture();
        let files = ["config.json", "config.backup.json", "sync-local.json"];
        let before: Vec<_> = files
            .iter()
            .map(|n| fs::read(c.data.join(n)).unwrap())
            .collect();
        let _locked = fs::OpenOptions::new()
            .read(true)
            .share_mode(1)
            .open(c.install.join("deck-studio.exe"))
            .unwrap();
        assert!(apply(&dir, &c).is_err());
        for (name, bytes) in files.iter().zip(before) {
            assert_eq!(fs::read(c.data.join(name)).unwrap(), bytes);
        }
        assert_eq!(
            fs::read(c.install.join("deck-studio.exe")).unwrap(),
            b"current executable"
        );
    }
    #[test]
    fn installer_built_122_is_a_known_base_with_its_own_recovery_name() {
        // The 1.2.3 patch keeps deck-studio.1.2.2-before-1.2.3.exe for this exact base only.
        assert!(BASES
            .iter()
            .any(|(v, h)| *v == "1.2.2" && *h == BASE_122_INSTALLER));
        assert_eq!(backup_suffix("1.2.2", BASE_122_INSTALLER), "1.2.3");
        // The Revision 2 patch also accepts the first 1.2.3 build, with its own recovery name.
        assert!(BASES
            .iter()
            .any(|(v, h)| *v == "1.2.3" && *h == BASE_123_FIRST));
        assert_eq!(backup_suffix("1.2.3", BASE_123_FIRST), "1.2.3-rev2");
        // The Revision 3 patch accepts the Revision 2 build, with its own recovery name.
        assert!(BASES
            .iter()
            .any(|(v, h)| *v == "1.2.3" && *h == BASE_123_REV2));
        assert_eq!(backup_suffix("1.2.3", BASE_123_REV2), "1.2.3-rev3");
        // The 1.2.4 patch accepts the Revision 3 build, with its own recovery name.
        assert!(BASES
            .iter()
            .any(|(v, h)| *v == "1.2.3" && *h == BASE_123_REV3));
        assert_eq!(backup_suffix("1.2.3", BASE_123_REV3), "1.2.4");
        // The 1.2.5 patch accepts the 1.2.4 build, with its own recovery name.
        assert!(BASES.iter().any(|(v, h)| *v == "1.2.4" && *h == BASE_124));
        assert_eq!(backup_suffix("1.2.4", BASE_124), "1.2.5");
        // The 1.2.6 patch accepts the 1.2.5 build, with its own recovery name.
        assert!(BASES.iter().any(|(v, h)| *v == "1.2.5" && *h == BASE_125));
        assert_eq!(backup_suffix("1.2.5", BASE_125), "1.2.6");
        // The 1.2.7 patch accepts the 1.2.6 build, with its own recovery name.
        assert!(BASES.iter().any(|(v, h)| *v == "1.2.6" && *h == BASE_126));
        assert_eq!(backup_suffix("1.2.6", BASE_126), "1.2.7");
        // The 1.2.8 patch also accepts the 1.2.7 build, with its own recovery name.
        assert!(BASES.iter().any(|(v, h)| *v == "1.2.7" && *h == BASE_127));
        assert_eq!(backup_suffix("1.2.7", BASE_127), "1.2.8");
        // The 1.2.9 patch accepts the 1.2.8 build.
        assert!(BASES.iter().any(|(v, h)| *v == "1.2.8" && *h == BASE_128));
        assert_eq!(backup_suffix("1.2.8", BASE_128), "1.2.9");
        // The 1.2.9 Revision 2 patch accepts the first 1.2.9 build.
        assert!(BASES.iter().any(|(v, h)| *v == "1.2.9" && *h == BASE_129));
        assert_eq!(backup_suffix("1.2.9", BASE_129), "1.2.9-rev2");
        // The Revision 3 correction patch accepts the Revision 2 build.
        assert!(BASES.iter().any(|(v, h)| *v == "1.2.9" && *h == BASE_129_REV2));
        assert_eq!(backup_suffix("1.2.9", BASE_129_REV2), "1.2.9-rev3");
        // The 1.2.11 patch accepts the 1.2.10 build.
        assert!(BASES.iter().any(|(v, h)| *v == "1.2.10" && *h == BASE_1210));
        assert_eq!(backup_suffix("1.2.10", BASE_1210), "1.2.11");
        // The older 1.2.2 base and every other base keep their previous names.
        assert_eq!(
            backup_suffix(
                "1.2.2",
                "67F11A92702A4B9DC7DCE11E770B0389BB9E3D9037B771275F554C1F40AFA2FE"
            ),
            "1.2.2-rev2"
        );
        assert_eq!(backup_suffix("1.2.1", "x"), "1.2.2");
        assert_eq!(backup_suffix("1.1.9", ""), "1.2.0");
    }
    #[test]
    fn only_known_uninstallers_are_accepted() {
        let temp = tempfile::tempdir().unwrap();
        let file = temp.path().join("uninstall.exe");
        fs::write(&file, b"not a known uninstaller").unwrap();
        assert!(verified_uninstaller(&file).is_err());
        assert_eq!(UNINSTALLERS.len(), 3);
    }
    #[test]
    fn tampered_or_unknown_recovery_is_not_accepted() {
        let (_temp, dir, c) = fixture();
        assert!(verified(&dir.join("config.before-update.json"), "wrong").is_err());
        atomic_write(
            &dir.join("checkpoint.json"),
            &serde_json::to_vec(&c).unwrap(),
        )
        .unwrap();
        assert!(read_checkpoint(&dir)
            .unwrap_err()
            .contains("não reconhecida"));
        assert_eq!(
            fs::read(c.install.join("deck-studio.exe")).unwrap(),
            b"current executable"
        );
    }
}
