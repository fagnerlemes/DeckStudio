//! Folder synchronization. Each installation owns one head file: Drive never has
//! to arbitrate concurrent writes to the same file. Causal ancestry, not clocks,
//! decides whether a remote panel is newer or conflicts with local work.
use crate::{
    model::Config,
    storage::{atomic_write, Store},
    AppState,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::Path,
    sync::atomic::{AtomicU64, Ordering},
};
use tauri::Manager;

const LOCAL: &[&str] = &[
    "monitor",
    "fullscreen",
    "lifecycle",
    "dockShortcut",
    "collapseAnimation",
    "sidebarCollapsed",
    "activeProfileId",
];
const LIMIT: u64 = 40 * 1024 * 1024;
fn nonce() -> String {
    static SEQ: AtomicU64 = AtomicU64::new(0);
    format!(
        "{:x}-{:x}-{:x}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos(),
        std::process::id(),
        SEQ.fetch_add(1, Ordering::Relaxed)
    )
}
fn encode<T: Serialize>(v: &T) -> Result<Vec<u8>, String> {
    serde_json::to_vec(v).map_err(|e| e.to_string())
}
fn read<T: serde::de::DeserializeOwned>(p: &Path) -> Result<T, String> {
    // The local commit journal contains both the old/base snapshot and the
    // materialized panel; it can legitimately be twice a shared head's size.
    let limit = if p.file_name().and_then(|s| s.to_str()) == Some("sync-pending.json") {
        LIMIT * 2
    } else {
        LIMIT
    };
    if fs::metadata(p).map_err(|e| e.to_string())?.len() > limit {
        return Err("Arquivo de sincronização excede 40 MB.".into());
    }
    serde_json::from_slice(&fs::read(p).map_err(|e| e.to_string())?)
        .map_err(|e| format!("Arquivo incompleto ou incompatível; painel preservado: {e}"))
}
#[derive(Clone, Serialize, Deserialize, PartialEq, Debug)]
struct Document {
    panel: Value,
    environments: BTreeMap<String, Value>,
    defaults: Value,
}
#[derive(Clone, Serialize, Deserialize)]
struct Head {
    format: String,
    version: u32,
    id: String,
    ancestors: BTreeSet<String>,
    environment: String,
    document: Document,
}
#[derive(Clone, Serialize, Deserialize)]
struct Local {
    device: String,
    folder: Option<String>,
    environment: String,
    enabled: bool,
    base: Option<Head>,
}
impl Default for Local {
    fn default() -> Self {
        Self {
            device: nonce(),
            folder: None,
            environment: "casa".into(),
            enabled: false,
            base: None,
        }
    }
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    folder: Option<String>,
    environment: String,
    enabled: bool,
    message: String,
    conflicts: Vec<Conflict>,
}
#[derive(Serialize)]
pub struct Conflict {
    id: String,
    environment: String,
}
#[derive(Serialize)]
pub struct Reply {
    status: Status,
    config: Option<Config>,
    pending: bool,
}
struct Prepared {
    reply: Reply,
    local: Local,
    persist: bool,
}
#[derive(Serialize, Deserialize)]
struct Pending {
    config: Config,
    local: Local,
}

// Recover the two-file local commit before the panel is loaded. A crash after
// config.json was replaced must also acknowledge its matching environment/base.
pub(crate) fn recover(dir: &Path) -> Result<(), String> {
    let path = dir.join("sync-pending.json");
    if !path.exists() {
        return Ok(());
    }
    let pending: Pending = read(&path)?;
    crate::model::validate(&pending.config)?;
    let current: Config = read(&dir.join("config.json"))?;
    if encode(&current)? == encode(&pending.config)? {
        atomic_write(&dir.join("sync-local.json"), &encode(&pending.local)?)?;
    }
    fs::remove_file(path).map_err(|e| e.to_string())
}
fn commit(store: &mut Store, prepared: Prepared) -> Result<Reply, String> {
    if prepared.persist || prepared.reply.config.is_some() {
        let pending = Pending {
            config: prepared
                .reply
                .config
                .clone()
                .unwrap_or_else(|| store.config.clone().unwrap()),
            local: prepared.local,
        };
        atomic_write(&store.dir.join("sync-pending.json"), &encode(&pending)?)?;
        if let Some(config) = &prepared.reply.config {
            store.save(config.clone())?;
        }
        atomic_write(&store.dir.join("sync-local.json"), &encode(&pending.local)?)?;
        fs::remove_file(store.dir.join("sync-pending.json")).map_err(|e| e.to_string())?;
    }
    Ok(prepared.reply)
}

fn move_fields(item: &mut Value, fields: &[&str]) -> Value {
    let mut moved = serde_json::Map::new();
    for key in fields {
        if let Some(v) = item.as_object_mut().and_then(|o| o.remove(*key)) {
            moved.insert((*key).into(), v);
        }
    }
    Value::Object(moved)
}
fn split(c: &Config) -> (Value, Value) {
    let mut panel = serde_json::to_value(c).unwrap();
    move_fields(&mut panel, LOCAL);
    let mut bindings = serde_json::Map::new();
    for profile in panel["profiles"].as_array_mut().unwrap() {
        move_fields(profile, &["activePageId"]);
        for page in profile["pages"].as_array_mut().unwrap() {
            for b in page["buttons"].as_array_mut().unwrap() {
                if b["kind"] != "url" {
                    let key = format!(
                        "button:{}:{}",
                        b["kind"].as_str().unwrap(),
                        b["id"].as_str().unwrap()
                    );
                    bindings.insert(
                        key,
                        move_fields(b, &["target", "application", "iconSource"]),
                    );
                }
            }
            for w in page["widgets"].as_array_mut().unwrap() {
                let fields: &[&str] = match w["kind"].as_str().unwrap_or("") {
                    "folders" => &["source", "folderTabs", "folderFavorites", "activeFolderTab"],
                    "storage" => &["drive"],
                    _ => &[],
                };
                if !fields.is_empty() {
                    let key = format!(
                        "widget:{}:{}",
                        w["kind"].as_str().unwrap(),
                        w["id"].as_str().unwrap()
                    );
                    bindings.insert(key, move_fields(w, fields));
                }
            }
        }
    }
    (panel, Value::Object(bindings))
}
fn capture(c: &Config, env: &str, previous: Option<&Document>) -> Document {
    let (panel, bindings) = split(c);
    let mut doc = previous.cloned().unwrap_or(Document {
        panel: panel.clone(),
        environments: BTreeMap::new(),
        defaults: json!({}),
    });
    doc.panel = panel;
    // A new shortcut gets a usable initial destination in other environments.
    // Editing an existing destination only changes the selected environment.
    for (k, v) in bindings.as_object().unwrap() {
        if doc.defaults.get(k).is_none() {
            doc.defaults[k] = v.clone();
        }
    }
    doc.environments.insert(env.into(), bindings);
    doc
}
fn materialize(doc: &Document, env: &str, current: &Config) -> Result<Config, String> {
    let local = serde_json::to_value(current).map_err(|e| e.to_string())?;
    let mut panel = doc.panel.clone();
    // Panels from 1.2.2 (schema 18) stay valid; 19 adds half-cell widget sizes, 20 the pinned sites and 21 their defaults.
    if !matches!(panel["schemaVersion"].as_u64(), Some(18..=21)) {
        return Err("Esta sincronização exige uma versão compatível do Deck Studio.".into());
    }
    panel["schemaVersion"] = serde_json::json!(21);
    for key in LOCAL {
        panel[*key] = local[*key].clone();
    }
    let profiles = panel["profiles"].as_array_mut().ok_or("Painel inválido.")?;
    for p in profiles.iter_mut() {
        let old = local["profiles"]
            .as_array()
            .unwrap()
            .iter()
            .find(|v| v["id"] == p["id"]);
        let active = old.map(|v| v["activePageId"].clone());
        let pages = p["pages"].as_array_mut().ok_or("Páginas inválidas.")?;
        for page in pages.iter_mut() {
            for (group, prefix) in [("buttons", "button"), ("widgets", "widget")] {
                for item in page[group].as_array_mut().ok_or("Itens inválidos.")? {
                    let key = format!(
                        "{prefix}:{}:{}",
                        item["kind"].as_str().ok_or("Item sem tipo.")?,
                        item["id"].as_str().ok_or("Item sem identificação.")?
                    );
                    let value = doc
                        .environments
                        .get(env)
                        .and_then(|v| v.get(&key))
                        .or_else(|| doc.defaults.get(&key));
                    if let Some(fields) = value.and_then(Value::as_object) {
                        for (k, v) in fields {
                            item[k] = v.clone();
                        }
                    }
                }
            }
        }
        let selected = active
            .filter(|id| pages.iter().any(|v| v["id"] == *id))
            .unwrap_or_else(|| {
                pages
                    .first()
                    .map(|v| v["id"].clone())
                    .unwrap_or(Value::Null)
            });
        p["activePageId"] = selected;
    }
    if !profiles.iter().any(|p| p["id"] == local["activeProfileId"]) {
        panel["activeProfileId"] = profiles
            .first()
            .map(|p| p["id"].clone())
            .unwrap_or(Value::Null);
    }
    let c: Config = serde_json::from_value(panel).map_err(|e| e.to_string())?;
    crate::model::validate(&c)?;
    Ok(c)
}
fn heads(folder: &Path, current: &Config) -> Result<Vec<Head>, String> {
    let dir = folder.join("DeckStudio-sync");
    if !folder.is_dir() {
        return Err("Pasta indisponível. Alterações continuam salvas neste computador.".into());
    }
    if !dir.exists() {
        return Ok(vec![]);
    }
    let mut all = Vec::<Head>::new();
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let path = entry.map_err(|e| e.to_string())?.path();
        if path.extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }
        let head: Head = read(&path)?;
        if head.format != "deck-studio-sync" || head.version != 1 || head.id.is_empty() {
            return Err(
                "Formato de sincronização incompatível; nenhum dado foi substituído.".into(),
            );
        }
        materialize(&head.document, "casa", current)?;
        materialize(&head.document, "trabalho", current)?;
        if all
            .iter()
            .any(|h| h.id == head.id && h.document != head.document)
        {
            return Err(
                "Revisões divergentes com a mesma identificação. Arquivos preservados.".into(),
            );
        }
        if !all.iter().any(|h| h.id == head.id) {
            all.push(head);
        }
    }
    let ancestors: BTreeSet<_> = all
        .iter()
        .flat_map(|h| h.ancestors.iter().cloned())
        .collect();
    all.retain(|h| !ancestors.contains(&h.id));
    Ok(all)
}
fn publish(local: &mut Local, document: Document, parents: &[Head]) -> Result<(), String> {
    let folder = Path::new(local.folder.as_ref().ok_or("Escolha uma pasta.")?);
    if !folder.is_dir() {
        return Err("Pasta de sincronização indisponível.".into());
    }
    let dir = folder.join("DeckStudio-sync");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let mut ancestors = BTreeSet::new();
    for h in parents {
        ancestors.insert(h.id.clone());
        ancestors.extend(h.ancestors.clone());
    }
    if let Some(h) = &local.base {
        ancestors.insert(h.id.clone());
        ancestors.extend(h.ancestors.clone());
    }
    let head = Head {
        format: "deck-studio-sync".into(),
        version: 1,
        id: nonce(),
        ancestors,
        environment: local.environment.clone(),
        document,
    };
    let bytes = encode(&head)?;
    if bytes.len() as u64 > LIMIT {
        return Err("Sincronização excede 40 MB; reduza imagens antes de continuar.".into());
    }
    atomic_write(&dir.join(format!("{}.json", local.device)), &bytes)?;
    local.base = Some(head);
    Ok(())
}
fn snapshot(store: &Store, current: &Config, remotes: &[Head]) -> Result<(), String> {
    let dir = store.dir.join("sync-recovery").join(nonce());
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    atomic_write(
        &dir.join("painel-local.deckstudio.json"),
        &encode(&json!({"format":"deck-studio-backup","version":1,"config":current}))?,
    )?;
    for (i, h) in remotes.iter().enumerate() {
        atomic_write(&dir.join(format!("alternativa-{i}.json")), &encode(h)?)?;
    }
    Ok(())
}

// Folder I/O runs on a blocking worker without holding the application lock.
// The caller checks its starting snapshot again before committing a replacement.
fn plan(
    store: &Store,
    expected: Option<Config>,
    action: &str,
    folder: Option<String>,
    environment: Option<String>,
    choice: Option<String>,
) -> Result<Prepared, String> {
    let path = store.dir.join("sync-local.json");
    let mut local: Local = if path.exists() {
        read(&path)?
    } else {
        Local::default()
    };
    let old_local = encode(&local)?;
    let current = store.config.clone().ok_or("Painel indisponível.")?;
    if let Some(expected) = expected {
        if encode(&current)? != encode(&expected)? {
            return Err("O painel mudou. Aguarde e tente novamente.".into());
        }
    }
    let before = encode(&current)?;
    let mut next = current.clone();
    let mut message = "Sincronização desativada.".to_string();
    let mut conflicts = vec![];
    let mut pending = false;
    if action == "pause" {
        local.enabled = false;
    }
    if action == "resume" {
        if local.folder.is_none() {
            return Err("Escolha uma pasta primeiro.".into());
        }
        local.enabled = true;
    }
    if action == "disconnect" {
        local.folder = None;
        local.base = None;
        local.enabled = false;
    }
    if action == "connect" {
        let folder = folder.ok_or("Escolha uma pasta local do Google Drive.")?;
        let environment = environment.ok_or("Escolha Casa ou Trabalho.")?;
        if !["casa", "trabalho"].contains(&environment.as_str()) {
            return Err("Ambiente inválido.".into());
        }
        let remote = heads(Path::new(&folder), &current)?;
        snapshot(store, &current, &remote)?;
        local.folder = Some(folder);
        local.environment = environment;
        local.base = None;
        match choice.as_deref() {
            Some("local") if remote.is_empty() => { let doc = capture(&current, &local.environment, None); publish(&mut local, doc, &[])?; }
            Some("remote") if remote.len() == 1 => {
                next = materialize(&remote[0].document, &local.environment, &current)?;
                local.base = Some(remote[0].clone());
            }
            _ => return Err(if remote.is_empty() { "Esta pasta ainda não tem um painel. Use ‘Enviar este painel’." } else { "Esta pasta já contém um painel. Use ‘Receber painel da pasta’. Se há conflito, resolva no computador já conectado." }.into()),
        }
        local.enabled = true;
        message = "Pasta conectada. O Google Drive transporta os arquivos entre os PCs.".into();
    } else if action == "environment" {
        let env = environment.ok_or("Escolha um ambiente.")?;
        if !["casa", "trabalho"].contains(&env.as_str()) {
            return Err("Ambiente inválido.".into());
        }
        if let Some(base) = &local.base {
            if split(&current) != split(&materialize(&base.document, &local.environment, &current)?)
            {
                return Err(
                    "Sincronize as alterações pendentes antes de trocar o ambiente.".into(),
                );
            }
            next = materialize(&base.document, &env, &current)?;
        }
        local.environment = env;
        message = "Ambiente salvo somente neste computador.".into();
    } else if (local.enabled && ["tick", "status"].contains(&action)) || action == "resolve" {
        let remote = heads(
            Path::new(local.folder.as_ref().ok_or("Escolha uma pasta.")?),
            &current,
        )?;
        let base = local
            .base
            .as_ref()
            .ok_or("Reconecte a pasta de sincronização.")?;
        // Compare only this environment and the shared structure, so a newly
        // joined environment with inherited defaults does not count as an edit.
        let projected_base = materialize(&base.document, &local.environment, &current)?;
        let changed = split(&current) != split(&projected_base);
        let advanced = remote.len() != 1 || remote[0].id != base.id;
        if action == "resolve" {
            snapshot(store, &current, &remote)?;
            let doc = if choice.as_deref() == Some("local") {
                capture(&current, &local.environment, Some(&base.document))
            } else {
                remote
                    .iter()
                    .find(|h| Some(h.id.as_str()) == choice.as_deref())
                    .ok_or("A revisão mudou. Atualize as opções antes de escolher.")?
                    .document
                    .clone()
            };
            next = materialize(&doc, &local.environment, &current)?;
            publish(&mut local, doc, &remote)?;
            message =
                "Conflito resolvido. As alternativas foram guardadas em sync-recovery.".into();
        } else if remote.is_empty() {
            return Err(
                "A pasta está aguardando arquivos do Drive. Painel local preservado.".into(),
            );
        } else if remote.len() > 1
            || (advanced && changed)
            || (advanced && !remote[0].ancestors.contains(&base.id))
        {
            conflicts = remote
                .iter()
                .map(|h| Conflict {
                    id: h.id.clone(),
                    environment: h.environment.clone(),
                })
                .collect();
            message = "Há alterações diferentes. Escolha qual painel usar; as alternativas serão preservadas.".into();
        } else if action == "status" {
            pending = changed || advanced;
            message = if changed || advanced { "Há alterações pendentes. Use Sincronizar agora ou feche as Configurações para continuar automaticamente." } else { "Painel atualizado na pasta local. O envio à nuvem é feito pelo Google Drive." }.into();
        } else if advanced {
            atomic_write(
                &store.dir.join("sync-before-receive.deckstudio.json"),
                &encode(&json!({"format":"deck-studio-backup","version":1,"config":current}))?,
            )?;
            next = materialize(&remote[0].document, &local.environment, &current)?;
            local.base = Some(remote[0].clone());
            message = "Painel recebido da pasta.".into();
        } else if changed {
            let doc = capture(&current, &local.environment, Some(&base.document));
            publish(&mut local, doc, &remote)?;
            message = "Alterações salvas na pasta. Aguarde a sincronização do Google Drive.".into();
        } else {
            message =
                "Painel atualizado na pasta local. O envio à nuvem é feito pelo Google Drive."
                    .into();
        }
    } else if local.folder.is_some() {
        message = if local.enabled {
            "Sincronização automática ativada."
        } else {
            "Pausada. Suas alterações continuam salvas neste PC."
        }
        .into();
    }
    let new_local = encode(&local)?;
    Ok(Prepared {
        persist: !path.exists() || old_local != new_local,
        local: local.clone(),
        reply: Reply {
            pending,
            status: Status {
                folder: local.folder,
                environment: local.environment,
                enabled: local.enabled,
                message,
                conflicts,
            },
            config: if encode(&next)? != before {
                Some(next)
            } else {
                None
            },
        },
    })
}

#[tauri::command]
pub async fn sync_folder_choose(app: tauri::AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Escolha a pasta local do Google Drive para sincronizar o Deck")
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
pub async fn sync_panel(
    app: tauri::AppHandle,
    expected: Option<Config>,
    action: String,
    folder: Option<String>,
    environment: Option<String>,
    choice: Option<String>,
) -> Result<Reply, String> {
    if ![
        "status",
        "tick",
        "connect",
        "pause",
        "resume",
        "disconnect",
        "environment",
        "resolve",
    ]
    .contains(&action.as_str())
    {
        return Err("Ação inválida.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        static SERIAL: std::sync::Mutex<()> = std::sync::Mutex::new(());
        let _serial = SERIAL.lock().map_err(|e| e.to_string())?;
        let state = app.state::<AppState>();
        let snapshot = {
            let guard = state.0.lock().map_err(|e| e.to_string())?;
            let store = guard.as_ref().map_err(Clone::clone)?;
            Store { dir: store.dir.clone(), config: store.config.clone(), warning: None }
        };
        recover(&snapshot.dir)?;
        let prepared = plan(&snapshot, expected, &action, folder, environment, choice)?;
        let reply = {
            let mut guard = state.0.lock().map_err(|e| e.to_string())?;
            let store = guard.as_mut().map_err(|e| e.clone())?;
            if encode(&store.config)? != encode(&snapshot.config)? { return Err("O painel mudou durante a sincronização. A próxima tentativa preservará suas alterações.".into()); }
            commit(store, prepared)?
        };
        if let Some(config) = &reply.config {
            let has_games = config.profiles.iter().flat_map(|p| &p.pages).flat_map(|p| &p.widgets).any(|w| w.kind == crate::model::WidgetKind::Games);
            crate::games::sync(&app, has_games);
        }
        Ok(reply)
    }).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn interrupted_environment_commit_recovers_only_if_panel_was_written() {
        for after_write in [false, true] {
            let (_root, mut a, _, _) = setup();
            let old: Local = read(&a.dir.join("sync-local.json")).unwrap();
            let mut local = old.clone();
            local.environment = "trabalho".into();
            let mut c = a.config.clone().unwrap();
            c.profiles[0].pages[0].buttons[0].target = "D:\\Work.exe".into();
            atomic_write(
                &a.dir.join("sync-pending.json"),
                &encode(&Pending {
                    config: c.clone(),
                    local,
                })
                .unwrap(),
            )
            .unwrap();
            if after_write {
                a.save(c).unwrap();
            }
            let reopened = Store::open(a.dir.clone()).unwrap();
            let recovered: Local = read(&a.dir.join("sync-local.json")).unwrap();
            assert_eq!(
                recovered.environment,
                if after_write { "trabalho" } else { "casa" }
            );
            assert_eq!(
                reopened.config.unwrap().profiles[0].pages[0].buttons[0].target,
                if after_write {
                    "D:\\Work.exe"
                } else {
                    "C:\\Home\\editor.exe"
                }
            );
            assert!(!a.dir.join("sync-pending.json").exists());
        }
    }
    #[test]
    fn layout_appearance_and_changed_shortcut_kind_roundtrip_without_stale_binding() {
        let (_root, mut a, mut b, _) = setup();
        let mut value = serde_json::to_value(a.config.clone().unwrap()).unwrap();
        value["profiles"][0]["pages"][0]["layout"] =
            json!({"app-sync":{"x":4.5,"y":1.5,"w":1.5,"h":1.5}});
        value["profiles"][0]["pages"][0]["buttons"][0]["kind"] = json!("url");
        value["profiles"][0]["pages"][0]["buttons"][0]["target"] = json!("https://example.com/new");
        value["appearance"]["background"] = json!("#aa55ff");
        a.save(serde_json::from_value(value).unwrap()).unwrap();
        run(&mut a, "tick");
        run(&mut b, "tick");
        assert_eq!(
            split(a.config.as_ref().unwrap()).0,
            split(b.config.as_ref().unwrap()).0
        );
        assert_eq!(
            b.config.as_ref().unwrap().profiles[0].pages[0].buttons[0].target,
            "https://example.com/new"
        );
    }
    fn operate(
        store: &mut Store,
        expected: Option<Config>,
        action: &str,
        folder: Option<String>,
        environment: Option<String>,
        choice: Option<String>,
    ) -> Result<Reply, String> {
        let prepared = plan(store, expected, action, folder, environment, choice)?;
        commit(store, prepared)
    }
    fn config() -> Config {
        let mut c = crate::model::sample();
        c.profiles[0].pages[0].buttons = vec![serde_json::from_value(json!({"id":"app-sync", "name":"Editor", "kind":"application", "target":"C:\\Home\\editor.exe", "icon":"app", "color":"#4285ff", "image":null})).unwrap()];
        c.profiles[0].pages[0].layout.clear();
        c
    }
    fn setup() -> (tempfile::TempDir, Store, Store, String) {
        let root = tempfile::tempdir().unwrap();
        let cloud = root.path().join("Drive");
        fs::create_dir(&cloud).unwrap();
        let mut a = Store::open(root.path().join("A")).unwrap();
        a.save(config()).unwrap();
        let mut b = Store::open(root.path().join("B")).unwrap();
        b.save(config()).unwrap();
        let folder = cloud.to_string_lossy().to_string();
        operate(
            &mut a,
            None,
            "connect",
            Some(folder.clone()),
            Some("casa".into()),
            Some("local".into()),
        )
        .unwrap();
        operate(
            &mut b,
            None,
            "connect",
            Some(folder.clone()),
            Some("trabalho".into()),
            Some("remote".into()),
        )
        .unwrap();
        (root, a, b, folder)
    }
    fn run(s: &mut Store, action: &str) -> Reply {
        operate(s, None, action, None, None, None).unwrap()
    }
    fn edit(s: &mut Store, name: &str, path: Option<&str>) {
        let mut c = s.config.clone().unwrap();
        c.profiles[0].pages[0].buttons[0].name = name.into();
        if let Some(path) = path {
            c.profiles[0].pages[0].buttons[0].target = path.into();
        }
        s.save(c).unwrap();
    }
    #[test]
    fn status_detects_pending_work_without_publishing_or_replacing_the_panel() {
        let (_root, mut a, mut b, _) = setup();
        assert!(!run(&mut a, "status").pending);
        edit(&mut a, "Novo nome", None);
        let local_before = fs::read(a.dir.join("sync-local.json")).unwrap();
        let status = run(&mut a, "status");
        assert!(status.pending);
        assert!(status.config.is_none());
        assert_eq!(
            fs::read(a.dir.join("sync-local.json")).unwrap(),
            local_before
        );
        // Merely checking A did not publish anything for B.
        assert!(!run(&mut b, "status").pending);
        run(&mut a, "tick");
        assert!(!run(&mut a, "status").pending);
        let before = fs::read(b.dir.join("config.json")).unwrap();
        let local_before = fs::read(b.dir.join("sync-local.json")).unwrap();
        let status = run(&mut b, "status");
        assert!(status.pending);
        assert!(status.config.is_none());
        assert_eq!(fs::read(b.dir.join("config.json")).unwrap(), before);
        assert_eq!(
            fs::read(b.dir.join("sync-local.json")).unwrap(),
            local_before
        );
        assert!(run(&mut b, "tick").config.is_some());
        assert!(!run(&mut b, "status").pending);
        edit(&mut b, "Pausado", None);
        run(&mut b, "pause");
        assert!(!run(&mut b, "status").pending);
        run(&mut b, "resume");
        assert!(run(&mut b, "status").pending);
        edit(&mut a, "Outra alteração", None);
        run(&mut a, "tick");
        let conflict = run(&mut b, "status");
        assert!(!conflict.pending);
        assert_eq!(conflict.status.conflicts.len(), 1);
    }
    #[test]
    fn two_computers_sync_layout_but_keep_environment_destinations_and_local_settings() {
        let (_root, mut a, mut b, _) = setup();
        edit(&mut b, "Editor trabalho", Some("D:\\Work\\editor.exe"));
        run(&mut b, "tick");
        run(&mut a, "tick");
        let c = a.config.as_ref().unwrap();
        assert_eq!(c.profiles[0].pages[0].buttons[0].name, "Editor trabalho");
        assert_eq!(
            c.profiles[0].pages[0].buttons[0].target,
            "C:\\Home\\editor.exe"
        );
        let mut c = a.config.clone().unwrap();
        c.monitor = Some("home-monitor".into());
        c.lifecycle.autostart = true;
        c.profiles[0].name = "New shared profile".into();
        a.save(c).unwrap();
        run(&mut a, "tick");
        run(&mut b, "tick");
        let c = b.config.as_ref().unwrap();
        assert_eq!(c.profiles[0].name, "New shared profile");
        assert_eq!(
            c.profiles[0].pages[0].buttons[0].target,
            "D:\\Work\\editor.exe"
        );
        assert_ne!(c.monitor.as_deref(), Some("home-monitor"));
        assert!(!c.lifecycle.autostart);
        let local: Local = read(&b.dir.join("sync-local.json")).unwrap();
        assert_eq!(local.environment, "trabalho");
        let mut reopened = Store::open(b.dir.clone()).unwrap();
        assert!(run(&mut reopened, "tick").config.is_none());
    }
    #[test]
    fn conflicts_never_overwrite_and_resolution_keeps_importable_recovery() {
        let (_root, mut a, mut b, _) = setup();
        edit(&mut a, "A edit", None);
        edit(&mut b, "B edit", None);
        run(&mut a, "tick");
        let r = run(&mut b, "tick");
        assert_eq!(r.status.conflicts.len(), 1);
        assert!(r.config.is_none());
        assert_eq!(
            b.config.as_ref().unwrap().profiles[0].pages[0].buttons[0].name,
            "B edit"
        );
        operate(&mut b, None, "resolve", None, None, Some("local".into())).unwrap();
        run(&mut a, "tick");
        assert_eq!(
            a.config.as_ref().unwrap().profiles[0].pages[0].buttons[0].name,
            "B edit"
        );
        assert!(fs::read_dir(b.dir.join("sync-recovery")).unwrap().count() >= 2);
    }
    #[test]
    fn offline_concurrent_heads_are_detected_after_drive_copies_files() {
        let (_root, mut a, mut b, folder) = setup();
        let offline = a.dir.join("offline");
        fs::create_dir(&offline).unwrap();
        fs::create_dir(offline.join("DeckStudio-sync")).unwrap();
        for entry in fs::read_dir(Path::new(&folder).join("DeckStudio-sync")).unwrap() {
            let e = entry.unwrap();
            fs::copy(
                e.path(),
                offline.join("DeckStudio-sync").join(e.file_name()),
            )
            .unwrap();
        }
        let mut state: Local = read(&b.dir.join("sync-local.json")).unwrap();
        state.folder = Some(offline.to_string_lossy().to_string());
        atomic_write(&b.dir.join("sync-local.json"), &encode(&state).unwrap()).unwrap();
        edit(&mut a, "Offline A", None);
        edit(&mut b, "Offline B", None);
        run(&mut a, "tick");
        run(&mut b, "tick");
        for entry in fs::read_dir(offline.join("DeckStudio-sync")).unwrap() {
            let e = entry.unwrap();
            if e.file_name().to_string_lossy().starts_with(&state.device) {
                fs::copy(
                    e.path(),
                    Path::new(&folder)
                        .join("DeckStudio-sync")
                        .join(e.file_name()),
                )
                .unwrap();
            }
        }
        assert_eq!(run(&mut a, "tick").status.conflicts.len(), 2);
    }
    #[test]
    fn pause_resume_and_pending_after_restart() {
        let (_root, mut a, mut b, _) = setup();
        run(&mut a, "pause");
        edit(&mut a, "Pending", None);
        run(&mut a, "tick");
        run(&mut b, "tick");
        assert_ne!(
            b.config.as_ref().unwrap().profiles[0].pages[0].buttons[0].name,
            "Pending"
        );
        let mut a = Store::open(a.dir.clone()).unwrap();
        assert!(!run(&mut a, "status").status.enabled);
        run(&mut a, "resume");
        run(&mut a, "tick");
        run(&mut b, "tick");
        assert_eq!(
            b.config.as_ref().unwrap().profiles[0].pages[0].buttons[0].name,
            "Pending"
        );
        run(&mut a, "disconnect");
        edit(&mut a, "Local only", None);
        run(&mut a, "tick");
        run(&mut b, "tick");
        assert_eq!(
            b.config.as_ref().unwrap().profiles[0].pages[0].buttons[0].name,
            "Pending"
        );
    }
    #[test]
    fn invalid_or_partial_file_and_stale_expected_config_do_not_replace_panel() {
        let (_root, mut a, _, folder) = setup();
        let before = encode(a.config.as_ref().unwrap()).unwrap();
        let path = Path::new(&folder)
            .join("DeckStudio-sync")
            .join("invalid.json");
        fs::write(&path, b"{").unwrap();
        assert!(operate(&mut a, None, "tick", None, None, None).is_err());
        assert_eq!(before, encode(a.config.as_ref().unwrap()).unwrap());
        fs::remove_file(path).unwrap();
        let expected = a.config.clone();
        edit(&mut a, "Latest", None);
        assert!(operate(&mut a, expected, "tick", None, None, None).is_err());
    }
    #[test]
    fn switching_environment_uses_saved_paths_and_preserves_pending_edits() {
        let (_root, mut a, mut b, _) = setup();
        edit(&mut b, "Editor", Some("D:\\Work.exe"));
        run(&mut b, "tick");
        run(&mut a, "tick");
        operate(
            &mut a,
            None,
            "environment",
            None,
            Some("trabalho".into()),
            None,
        )
        .unwrap();
        assert_eq!(
            a.config.as_ref().unwrap().profiles[0].pages[0].buttons[0].target,
            "D:\\Work.exe"
        );
        edit(&mut a, "Pending", None);
        assert!(operate(&mut a, None, "environment", None, Some("casa".into()), None).is_err());
    }
    #[test]
    fn existing_remote_requires_explicit_receive_and_keeps_initial_backup() {
        let (_root, _, mut b, folder) = setup();
        run(&mut b, "disconnect");
        edit(&mut b, "Keep me", None);
        assert!(operate(
            &mut b,
            None,
            "connect",
            Some(folder.clone()),
            Some("trabalho".into()),
            Some("local".into())
        )
        .is_err());
        assert_eq!(
            b.config.as_ref().unwrap().profiles[0].pages[0].buttons[0].name,
            "Keep me"
        );
        operate(
            &mut b,
            None,
            "connect",
            Some(folder),
            Some("trabalho".into()),
            Some("remote".into()),
        )
        .unwrap();
        let backups = fs::read_dir(b.dir.join("sync-recovery")).unwrap().count();
        assert!(backups >= 2);
    }
}
