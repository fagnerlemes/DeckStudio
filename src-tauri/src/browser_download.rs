// Downloads started inside the panel's browser (request of 25/11/2026).
// WebView2 raises `DownloadStarting`; Tauri exposes it as `DownloadEvent::Requested`
// with a writable destination. The file goes straight to the Windows Downloads
// folder, under a cleaned and unique name, without the WebView2 dialog. Nothing is
// ever opened or executed automatically: the interface only offers "Abrir pasta".
use serde::Serialize;
use std::{
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{webview::DownloadEvent, Emitter, Manager};

pub const EVENT: &str = "browser-download";
const MAX_NAME_CHARS: usize = 180;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Notice {
    widget_id: String,
    id: u64,
    /// "started" | "completed" | "failed" | "external"
    state: &'static str,
    name: String,
    path: String,
}

struct Pending {
    id: u64,
    tab: u32,
    url: String,
    path: PathBuf,
    name: String,
    widget: String,
    /// Times WebView2 restarted the transfer after a network interruption.
    retries: u32,
    size: u64,
    progress_at: std::time::Instant,
}

/// A transfer that was interrupted and resumed, then stops growing for this long, is
/// reported as failed: WebView2 gives up on its automatic retries without raising a
/// final event. Healthy downloads (no retries) are never flagged, however slow.
const STALLED_AFTER_RETRY: std::time::Duration = std::time::Duration::from_secs(20);

fn watch(app: tauri::AppHandle, id: u64) {
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_secs(2));
        let failed = {
            let Ok(mut registry) = DOWNLOADS.lock() else { return };
            let Some(index) = registry.pending.iter().position(|p| p.id == id) else {
                return;
            };
            let item = &mut registry.pending[index];
            let size = std::fs::metadata(&item.path).map(|m| m.len()).unwrap_or(0);
            if size != item.size {
                item.size = size;
                item.progress_at = std::time::Instant::now();
            }
            if item.retries > 0 && item.progress_at.elapsed() >= STALLED_AFTER_RETRY {
                Some(registry.pending.remove(index))
            } else {
                None
            }
        };
        if let Some(done) = failed {
            emit(
                &app,
                Notice {
                    widget_id: done.widget,
                    id: done.id,
                    state: "failed",
                    name: done.name,
                    path: String::new(),
                },
            );
            return;
        }
    });
}

struct Registry {
    next: u64,
    pending: Vec<Pending>,
}

static DOWNLOADS: Mutex<Registry> = Mutex::new(Registry {
    next: 1,
    pending: Vec::new(),
});

/// True while a tab has a download in progress. Such a tab is hidden but not
/// suspended when its browser leaves the screen, so the transfer keeps going.
pub fn active_in_tab(tab: u32) -> bool {
    DOWNLOADS
        .lock()
        .map(|r| r.pending.iter().any(|p| p.tab == tab))
        .unwrap_or(false)
}

/// A name Windows accepts, never a path: only the last component is kept,
/// forbidden characters become "_", reserved device names get a prefix.
pub fn sanitize_file_name(raw: &str) -> String {
    let last = raw
        .rsplit(['/', '\\'])
        .find(|part| !part.trim().is_empty())
        .unwrap_or("");
    let mut name: String = last
        .chars()
        .map(|c| {
            if c.is_control() || matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') {
                '_'
            } else {
                c
            }
        })
        .collect();
    // Windows drops trailing dots and spaces; leading ones hide or confuse the name.
    name = name
        .trim_matches(|c: char| c == ' ' || c == '.')
        .to_string();
    if name.is_empty() {
        name = "download".into();
    }
    let reserved = [
        "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7",
        "COM8", "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
    ];
    let stem = split_name(&name).0.trim().to_owned();
    if reserved.iter().any(|r| r.eq_ignore_ascii_case(&stem)) {
        name = format!("_{name}");
    }
    if name.chars().count() > MAX_NAME_CHARS {
        let (stem, ext) = split_name(&name);
        let ext: String = ext.chars().take(20).collect();
        let keep = MAX_NAME_CHARS - ext.chars().count();
        name = format!("{}{}", stem.chars().take(keep).collect::<String>(), ext);
    }
    name
}

/// ("relatorio", ".pdf"); a leading dot is part of the stem (".gitignore").
fn split_name(name: &str) -> (&str, &str) {
    match name.rfind('.') {
        Some(i) if i > 0 => (&name[..i], &name[i..]),
        _ => (name, ""),
    }
}

/// `nome.ext`, then `nome (1).ext`, `nome (2).ext`... in `dir`, skipping taken paths.
pub fn unique_path(dir: &Path, name: &str, taken: impl Fn(&Path) -> bool) -> PathBuf {
    let first = dir.join(name);
    if !taken(&first) {
        return first;
    }
    let (stem, ext) = split_name(name);
    for n in 1..10_000 {
        let candidate = dir.join(format!("{stem} ({n}){ext}"));
        if !taken(&candidate) {
            return candidate;
        }
    }
    dir.join(format!("{stem} ({}){ext}", std::process::id()))
}

/// Last useful segment of the URL path, used when WebView2 suggests no name.
fn name_from_url(url: &url::Url) -> String {
    url.path_segments()
        .and_then(|mut s| s.rfind(|p| !p.is_empty()).map(str::to_owned))
        .map(|s| {
            // Paths do not use "+" for spaces; keep a literal plus sign.
            url::form_urlencoded::parse(format!("x={}", s.replace('+', "%2B")).as_bytes())
                .next()
                .map(|(_, v)| v.into_owned())
                .unwrap_or(s)
        })
        .unwrap_or_default()
}

/// The Windows Downloads known folder. Native tests (debug build with isolated data
/// only) may point it to their own folder; the release build ignores the variable.
fn downloads_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    #[cfg(debug_assertions)]
    if std::env::var_os("DECK_STUDIO_TEST_DATA_DIR").is_some() {
        if let Some(dir) = std::env::var_os("DECK_STUDIO_TEST_DOWNLOAD_DIR") {
            return Some(PathBuf::from(dir));
        }
    }
    app.path().download_dir().ok()
}

fn emit(app: &tauri::AppHandle, notice: Notice) {
    let _ = app.emit(EVENT, notice);
}

/// Handler for every browser tab (`WebviewBuilder::on_download`).
pub fn handle(app: &tauri::AppHandle, widget: &str, tab: u32, event: DownloadEvent<'_>) -> bool {

    match event {
        DownloadEvent::Requested { url, destination } => {
            let suggested = destination
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .filter(|n| !n.trim().is_empty())
                .unwrap_or_else(|| name_from_url(&url));
            let name = sanitize_file_name(&suggested);
            let dir = match downloads_dir(app) {
                Some(dir) if dir.is_dir() => dir,
                // No Downloads folder: let Windows' default browser download it.
                _ => {
                    open_external(app, widget, &url, &name);
                    return false;
                }
            };
            let Ok(mut registry) = DOWNLOADS.lock() else {
                open_external(app, widget, &url, &name);
                return false;
            };
            // WebView2 resumes an interrupted transfer by raising DownloadStarting again
            // for the same URL: keep the same file and notice instead of "nome (1)".
            if let Some(retry) = registry
                .pending
                .iter_mut()
                .find(|p| p.tab == tab && p.url == url.as_str())
            {
                retry.retries += 1;
                retry.progress_at = std::time::Instant::now();
                *destination = retry.path.clone();
                return true;
            }
            let path = unique_path(&dir, &name, |p| {
                p.exists() || registry.pending.iter().any(|x| x.path == p)
            });
            let id = registry.next;
            registry.next += 1;
            let name = path
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or(name);
            registry.pending.push(Pending {
                id,
                tab,
                url: url.to_string(),
                path: path.clone(),
                name: name.clone(),
                widget: widget.to_owned(),
                retries: 0,
                size: 0,
                progress_at: std::time::Instant::now(),
            });
            drop(registry);
            watch(app.clone(), id);
            *destination = path.clone();
            emit(
                app,
                Notice {
                    widget_id: widget.to_owned(),
                    id,
                    state: "started",
                    name,
                    path: path.to_string_lossy().into_owned(),
                },
            );
            true
        }
        DownloadEvent::Finished { url, path, success } => {
            let finished = DOWNLOADS.lock().ok().and_then(|mut registry| {
                let index = registry
                    .pending
                    .iter()
                    .position(|p| path.as_ref().is_some_and(|done| *done == p.path))
                    .or_else(|| {
                        registry
                            .pending
                            .iter()
                            .position(|p| p.tab == tab && p.url == url.as_str())
                    })?;
                Some(registry.pending.remove(index))
            });
            if let Some(done) = finished {
                emit(
                    app,
                    Notice {
                        widget_id: done.widget,
                        id: done.id,
                        state: if success { "completed" } else { "failed" },
                        name: done.name,
                        path: path
                            .unwrap_or(done.path)
                            .to_string_lossy()
                            .into_owned(),
                    },
                );
            } else if let (true, Some(done)) = (success, path) {
                // Finished after the watchdog had reported a failure: say it worked.
                emit(
                    app,
                    Notice {
                        widget_id: widget.to_owned(),
                        id: 0,
                        state: "completed",
                        name: done
                            .file_name()
                            .map(|n| n.to_string_lossy().into_owned())
                            .unwrap_or_default(),
                        path: done.to_string_lossy().into_owned(),
                    },
                );
            }
            true
        }
        _ => true,
    }
}

fn open_external(app: &tauri::AppHandle, widget: &str, url: &url::Url, name: &str) {
    let target = url.to_string();
    if crate::browser::validate_url(&target).is_err() {
        return;
    }
    std::thread::spawn(move || {
        let _ = crate::actions::shell_open(&target);
    });
    emit(
        app,
        Notice {
            widget_id: widget.to_owned(),
            id: 0,
            state: "external",
            name: name.to_owned(),
            path: String::new(),
        },
    );
}

/// "Abrir pasta": Explorer with the file selected. Only files inside Downloads.
#[tauri::command]
pub fn browser_download_reveal(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let downloads = downloads_dir(&app)
        .and_then(|d| d.canonicalize().ok())
        .ok_or_else(|| "Pasta Downloads indisponível.".to_string())?;
    let file = Path::new(&path)
        .canonicalize()
        .map_err(|_| "O arquivo não está mais na pasta Downloads.".to_string())?;
    if file.parent() != Some(downloads.as_path()) || !file.is_file() {
        return Err("O arquivo não está mais na pasta Downloads.".into());
    }
    let shown = dunce_path(&file);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // Explorer only understands /select when the path itself is quoted.
        std::process::Command::new("explorer.exe")
            .raw_arg(format!("/select,\"{shown}\""))
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(not(windows))]
    {
        let _ = shown;
        Err("Disponível somente no Windows.".into())
    }
}

/// `\\?\C:\...` (from canonicalize) back to `C:\...` for Explorer.
fn dunce_path(path: &Path) -> String {
    let text = path.to_string_lossy();
    if let Some(unc) = text.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{unc}")
    } else {
        text.strip_prefix(r"\\?\").unwrap_or(&text).to_owned()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_keeps_normal_names() {
        assert_eq!(sanitize_file_name("Relatório 2026.pdf"), "Relatório 2026.pdf");
        assert_eq!(sanitize_file_name(".gitignore"), "gitignore");
    }

    #[test]
    fn sanitize_never_returns_a_path_or_forbidden_characters() {
        assert_eq!(sanitize_file_name(r"..\..\Windows\evil.exe"), "evil.exe");
        assert_eq!(sanitize_file_name("../../etc/passwd"), "passwd");
        assert_eq!(sanitize_file_name("a<b>c:d\"e|f?g*h.txt"), "a_b_c_d_e_f_g_h.txt");
        assert_eq!(sanitize_file_name("nome\u{0}\u{1f}.txt"), "nome__.txt");
        assert_eq!(sanitize_file_name("arquivo.txt. . "), "arquivo.txt");
    }

    #[test]
    fn sanitize_handles_empty_and_reserved_names() {
        assert_eq!(sanitize_file_name(""), "download");
        assert_eq!(sanitize_file_name(" .. "), "download");
        assert_eq!(sanitize_file_name("con.txt"), "_con.txt");
        assert_eq!(sanitize_file_name("LPT1"), "_LPT1");
        assert_eq!(sanitize_file_name("console.txt"), "console.txt");
    }

    #[test]
    fn sanitize_limits_length_and_keeps_extension() {
        let long = format!("{}.zip", "a".repeat(400));
        let clean = sanitize_file_name(&long);
        assert_eq!(clean.chars().count(), MAX_NAME_CHARS);
        assert!(clean.ends_with(".zip"));
    }

    #[test]
    fn unique_path_adds_numbered_suffixes() {
        let dir = tempfile::tempdir().unwrap();
        let first = unique_path(dir.path(), "foto.png", |p| p.exists());
        assert_eq!(first, dir.path().join("foto.png"));
        std::fs::write(&first, b"1").unwrap();
        let second = unique_path(dir.path(), "foto.png", |p| p.exists());
        assert_eq!(second, dir.path().join("foto (1).png"));
        std::fs::write(&second, b"2").unwrap();
        assert_eq!(
            unique_path(dir.path(), "foto.png", |p| p.exists()),
            dir.path().join("foto (2).png")
        );
    }

    #[test]
    fn unique_path_respects_reserved_and_extensionless_names() {
        let dir = Path::new(r"C:\Downloads");
        let busy = [dir.join("LEIAME"), dir.join("LEIAME (1)")];
        assert_eq!(
            unique_path(dir, "LEIAME", |p| busy.iter().any(|b| b == p)),
            dir.join("LEIAME (2)")
        );
        assert_eq!(
            unique_path(dir, "pacote.tar.gz", |p| p == dir.join("pacote.tar.gz")),
            dir.join("pacote.tar (1).gz")
        );
    }

    #[test]
    fn url_names_are_decoded() {
        let url = url::Url::parse("https://exemplo.com/arquivos/meu%20arquivo.pdf?x=1").unwrap();
        assert_eq!(name_from_url(&url), "meu arquivo.pdf");
        let root = url::Url::parse("https://exemplo.com/").unwrap();
        assert_eq!(sanitize_file_name(&name_from_url(&root)), "download");
    }
}
