// Site icons for the new-tab page. The icon is requested once, straight from the site
// itself (no third-party icon service, so no site list leaves the PC), and cached on disk.
// Anything that is not a small image is ignored and the interface shows a letter instead.
use base64::Engine;
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    time::{Duration, SystemTime},
};
use tauri::Manager;

const MAX_ICON: u64 = 100_000;
const RETRY_AFTER: Duration = Duration::from_secs(7 * 24 * 3600);

fn mime(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(&[0x89, b'P', b'N', b'G']) {
        Some("image/png")
    } else if bytes.starts_with(&[0, 0, 1, 0]) {
        Some("image/x-icon")
    } else if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("image/jpeg")
    } else if bytes.starts_with(b"GIF8") {
        Some("image/gif")
    } else {
        None
    }
}
fn data_url(bytes: &[u8]) -> Option<String> {
    let kind = mime(bytes)?;
    Some(format!(
        "data:{kind};base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}
fn cache_name(host: &str) -> String {
    host.chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '.' || c == '-' { c } else { '_' })
        .collect()
}
fn fetch(url: &str) -> Option<Vec<u8>> {
    let _ = rustls::crypto::ring::default_provider().install_default();
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(4))
        .connect_timeout(Duration::from_secs(3))
        .redirect(reqwest::redirect::Policy::limited(3))
        .user_agent("DeckStudio")
        .build()
        .ok()?;
    let response = client.get(url).send().ok()?;
    if !response.status().is_success() || response.content_length().is_some_and(|n| n > MAX_ICON) {
        return None;
    }
    let mut bytes = Vec::new();
    response.take(MAX_ICON + 1).read_to_end(&mut bytes).ok()?;
    (bytes.len() as u64 <= MAX_ICON && mime(&bytes).is_some()).then_some(bytes)
}
fn recent(path: &Path) -> bool {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| SystemTime::now().duration_since(t).ok())
        .is_some_and(|age| age < RETRY_AFTER)
}
fn icon_for(dir: PathBuf, scheme: String, host: String) -> Option<String> {
    let name = cache_name(&host);
    let file = dir.join(format!("{name}.icon"));
    let miss = dir.join(format!("{name}.none"));
    if let Ok(bytes) = fs::read(&file) {
        return data_url(&bytes);
    }
    if recent(&miss) {
        return None;
    }
    fs::create_dir_all(&dir).ok()?;
    match fetch(&format!("{scheme}://{host}/favicon.ico")) {
        Some(bytes) => {
            let _ = fs::write(&file, &bytes);
            data_url(&bytes)
        }
        None => {
            let _ = fs::write(&miss, b"");
            None
        }
    }
}
#[tauri::command]
pub async fn browser_favicon(app: tauri::AppHandle, url: String) -> Result<Option<String>, String> {
    let parsed = crate::browser::validate_url(&url)?;
    let host = parsed.host_str().unwrap_or_default().to_ascii_lowercase();
    // Local and bare-address sites never trigger a request; they get a letter tile.
    if host == "localhost" || host.parse::<std::net::IpAddr>().is_ok() || !host.contains('.') {
        return Ok(None);
    }
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("browser-icons");
    let scheme = parsed.scheme().to_string();
    tauri::async_runtime::spawn_blocking(move || icon_for(dir, scheme, host))
        .await
        .map_err(|e| e.to_string())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_small_images_are_accepted_and_names_are_safe() {
        assert_eq!(mime(&[0x89, b'P', b'N', b'G', 1]), Some("image/png"));
        assert_eq!(mime(&[0, 0, 1, 0, 1]), Some("image/x-icon"));
        assert_eq!(mime(b"<html>not an icon"), None);
        assert!(data_url(b"<!doctype html>").is_none());
        assert_eq!(cache_name("a/b\\c:d.example.com"), "a_b_c_d.example.com");
    }
    // Needs internet: run with `cargo test --lib favicon -- --ignored`.
    #[test]
    #[ignore]
    fn favicon_download_works_over_https() {
        let bytes = fetch("https://www.wikipedia.org/favicon.ico").expect("icon over https");
        assert!(data_url(&bytes).is_some());
    }
}
