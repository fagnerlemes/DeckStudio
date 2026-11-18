//! Read-only import source for the panel browser: Microsoft Edge favorites.
//! Reads `Local State` (profile names) and each profile's `Bookmarks` JSON. Nothing in
//! Edge is changed; only http(s) addresses are returned.
use serde::Serialize;
use serde_json::Value;
use std::path::Path;

const MAX_PER_PROFILE: usize = 2000;

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EdgeBookmark {
    title: String,
    url: String,
    /// Folder path inside the favorites, for display ("Barra de favoritos / Trabalho").
    folder: String,
}
#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct EdgeProfile {
    name: String,
    bookmarks: Vec<EdgeBookmark>,
}

fn root_name(key: &str) -> &str {
    match key {
        "bookmark_bar" => "Barra de favoritos",
        "other" => "Outros favoritos",
        "synced" => "Favoritos do celular",
        _ => "Favoritos",
    }
}
fn walk(node: &Value, folder: &str, out: &mut Vec<EdgeBookmark>) {
    if out.len() >= MAX_PER_PROFILE {
        return;
    }
    match node.get("type").and_then(Value::as_str) {
        Some("url") => {
            let Some(url) = node.get("url").and_then(Value::as_str) else { return };
            if crate::browser::validate_url(url).is_err() {
                return;
            }
            let title: String = node
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .chars()
                .filter(|c| !c.is_control())
                .take(80)
                .collect();
            if !out.iter().any(|b| b.url == url) {
                out.push(EdgeBookmark { title: title.trim().to_owned(), url: url.to_owned(), folder: folder.to_owned() });
            }
        }
        Some("folder") => {
            let name = node.get("name").and_then(Value::as_str).unwrap_or_default();
            let path = if folder.is_empty() { name.to_owned() } else { format!("{folder} / {name}") };
            for child in node.get("children").and_then(Value::as_array).into_iter().flatten() {
                walk(child, &path, out);
            }
        }
        _ => {}
    }
}
/// Favorites of one `Bookmarks` file, in Edge's own order.
fn parse_bookmarks(text: &str) -> Vec<EdgeBookmark> {
    let Ok(json) = serde_json::from_str::<Value>(text) else { return vec![] };
    let mut out = Vec::new();
    for key in ["bookmark_bar", "other", "synced"] {
        let Some(root) = json.pointer(&format!("/roots/{key}")) else { continue };
        for child in root.get("children").and_then(Value::as_array).into_iter().flatten() {
            walk(child, root_name(key), &mut out);
        }
    }
    out
}
/// (folder name, display name) of every profile listed in `Local State`.
fn profiles(user_data: &Path) -> Vec<(String, String)> {
    let mut list: Vec<(String, String)> = std::fs::read_to_string(user_data.join("Local State"))
        .ok()
        .and_then(|t| serde_json::from_str::<Value>(&t).ok())
        .and_then(|j| j.pointer("/profile/info_cache").and_then(Value::as_object).cloned())
        .map(|cache| {
            cache
                .iter()
                .map(|(dir, info)| {
                    let name = info.get("name").and_then(Value::as_str).unwrap_or(dir);
                    (dir.clone(), name.to_owned())
                })
                .collect()
        })
        .unwrap_or_default();
    if list.is_empty() {
        list.push(("Default".into(), "Perfil padrão".into()));
    }
    // Profile folders are plain names ("Default", "Profile 1"): never follow anything else.
    list.retain(|(dir, _)| !dir.is_empty() && !dir.contains(['\\', '/', ':']) && dir != "." && dir != "..");
    list.sort_by(|a, b| (a.0 != "Default").cmp(&(b.0 != "Default")).then(a.1.cmp(&b.1)));
    list
}

#[tauri::command]
pub async fn edge_bookmarks() -> Result<Vec<EdgeProfile>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let base = std::env::var_os("LOCALAPPDATA").ok_or("Pasta do usuário indisponível.")?;
        let user_data = Path::new(&base).join("Microsoft").join("Edge").join("User Data");
        if !user_data.is_dir() {
            return Err("O Microsoft Edge não foi encontrado neste computador.".to_owned());
        }
        Ok(profiles(&user_data)
            .into_iter()
            .filter_map(|(dir, name)| {
                let text = std::fs::read_to_string(user_data.join(&dir).join("Bookmarks")).ok()?;
                let bookmarks = parse_bookmarks(&text);
                (!bookmarks.is_empty()).then_some(EdgeProfile { name, bookmarks })
            })
            .collect())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn favorites_are_flattened_with_folders_and_only_web_addresses() {
        let text = r#"{"roots":{
          "bookmark_bar":{"type":"folder","children":[
            {"type":"url","name":"WhatsApp","url":"https://web.whatsapp.com/"},
            {"type":"folder","name":"Trabalho","children":[
              {"type":"url","name":"Drive","url":"https://drive.google.com/"},
              {"type":"url","name":"Script","url":"javascript:alert(1)"},
              {"type":"url","name":"Arquivo","url":"file:///C:/x.txt"}
            ]}
          ]},
          "other":{"type":"folder","children":[
            {"type":"url","name":"Repetido","url":"https://web.whatsapp.com/"},
            {"type":"url","name":"  Nome\u0007 longo  ","url":"http://example.org/"}
          ]}
        }}"#;
        let list = parse_bookmarks(text);
        let urls: Vec<_> = list.iter().map(|b| b.url.as_str()).collect();
        assert_eq!(urls, ["https://web.whatsapp.com/", "https://drive.google.com/", "http://example.org/"]);
        assert_eq!(list[1].folder, "Barra de favoritos / Trabalho");
        assert_eq!(list[2].title, "Nome longo");
        assert!(parse_bookmarks("not json").is_empty());
    }
    #[test]
    fn profile_folders_never_escape_user_data() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(
            dir.path().join("Local State"),
            r#"{"profile":{"info_cache":{"Default":{"name":"Pessoal"},"Profile 1":{"name":"Trabalho"},"..\\x":{"name":"x"}}}}"#,
        )
        .unwrap();
        let list = profiles(dir.path());
        assert_eq!(list, [("Default".into(), "Pessoal".into()), ("Profile 1".into(), "Trabalho".into())]);
    }
}
