//! PresentMon captures presentation events without injecting into games.
use std::{
    collections::{HashMap, VecDeque},
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::Manager;
use tokio::io::AsyncBufReadExt;
use windows::{
    core::PCWSTR,
    Win32::{
        Foundation::CloseHandle,
        UI::{Shell::*, WindowsAndMessaging::*},
    },
};

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Reading {
    pub pid: u32,
    pub name: String,
    pub fps: f64,
    pub render_latency_ms: Option<f64>,
}
#[derive(serde::Serialize)]
pub struct Snapshot {
    phase: String,
    error: String,
    readings: Vec<Reading>,
    foreground: Option<u32>,
    automatic: bool,
}
struct Sample {
    at: Instant,
    interval: f64,
    latency: Option<f64>,
}
struct Stream {
    name: String,
    samples: VecDeque<Sample>,
}
#[derive(Default)]
struct State {
    phase: String,
    error: String,
    columns: Vec<String>,
    streams: HashMap<(u32, String), Stream>,
    stop: Option<tokio::sync::oneshot::Sender<()>>,
    preferences: Option<std::path::PathBuf>,
    automatic: bool,
    auto_attempted: bool,
}
#[derive(Default)]
pub struct Games(Mutex<State>);
impl Games {
    pub fn new(dir: Option<&std::path::Path>) -> Self {
        let preferences = dir.map(|p| p.join("games-automatic.json"));
        let automatic = preferences
            .as_ref()
            .and_then(|p| std::fs::read(p).ok())
            .and_then(|b| serde_json::from_slice::<bool>(&b).ok())
            .unwrap_or(true);
        Self(Mutex::new(State {
            preferences,
            automatic,
            ..State::default()
        }))
    }
}
pub fn sync(app: &tauri::AppHandle, has_widgets: bool) {
    if !has_widgets {
        stop_session(app);
        if let Ok(mut s) = app.state::<Games>().0.lock() {
            s.auto_attempted = false;
        }
        return;
    }
    #[cfg(debug_assertions)]
    if std::env::var_os("DECK_STUDIO_TEST_DATA_DIR").is_some()
        && std::env::var_os("DECK_STUDIO_TEST_AUTO_GAMES").is_none()
    {
        return;
    }
    let should_start = app.state::<Games>().0.lock().is_ok_and(|mut s| {
        if s.automatic && !s.auto_attempted && s.stop.is_none() && s.phase != "stopping" {
            s.auto_attempted = true;
            true
        } else {
            false
        }
    });
    if should_start {
        let _ = games_start(app.clone());
    }
}
#[tauri::command]
pub fn games_set_automatic(app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
    {
        let state = app.state::<Games>();
        let mut s = state.0.lock().map_err(|e| e.to_string())?;
        let path = s
            .preferences
            .as_ref()
            .ok_or("Preferência de jogos indisponível.")?;
        crate::storage::atomic_write(path, if enabled { b"true" } else { b"false" })?;
        s.automatic = enabled;
        if enabled {
            s.auto_attempted = false;
        }
    }
    // This command is exposed by an existing Games widget; it does not select
    // a process or alter the per-widget explicit game choice.
    if enabled {
        sync(&app, true);
    }
    Ok(())
}
#[cfg(debug_assertions)]
#[tauri::command]
pub fn games_diagnostics(app: tauri::AppHandle) -> serde_json::Value {
    let state = app.state::<Games>();
    let s = state.0.lock().unwrap();
    serde_json::json!({"columns":s.columns,"streams":s.streams.len()})
}

fn csv(line: &str) -> Vec<String> {
    let mut result = Vec::new();
    let mut field = String::new();
    let mut quoted = false;
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '"' => {
                if quoted && chars.peek() == Some(&'"') {
                    field.push('"');
                    chars.next();
                } else {
                    quoted = !quoted;
                }
            }
            ',' if !quoted => {
                result.push(std::mem::take(&mut field));
            }
            _ => field.push(c),
        }
    }
    result.push(field);
    result
        .into_iter()
        .map(|s| s.trim().trim_start_matches('\u{feff}').to_string())
        .collect()
}
fn accept(state: &mut State, line: &str) {
    if line == "READY" {
        state.phase = "running".into();
        return;
    }
    if let Some(e) = line.strip_prefix("ERROR\t") {
        state.phase = "error".into();
        state.error = e.chars().take(1200).collect();
        return;
    }
    if line.is_empty() || line.len() > 65536 {
        return;
    }
    let row = csv(line);
    if row.first().is_some_and(|s| s == "Application") {
        state.columns = row;
        return;
    }
    let get = |name: &str| {
        state
            .columns
            .iter()
            .position(|s| s.eq_ignore_ascii_case(name))
            .and_then(|i| row.get(i))
    };
    let Some(pid) = get("ProcessID").and_then(|s| s.parse::<u32>().ok()) else {
        return;
    };
    if pid == std::process::id() {
        return;
    }
    let Some(name) = get("Application").filter(|s| !s.is_empty() && s.len() < 512) else {
        return;
    };
    let lower = name.to_ascii_lowercase();
    if [
        "deck-studio.exe",
        "msedgewebview2.exe",
        "dwm.exe",
        "explorer.exe",
        "msedge.exe",
        "chrome.exe",
        "firefox.exe",
        "steamwebhelper.exe",
        "discord.exe",
        "chatgpt.exe",
        "codex.exe",
        "wallpaper32.exe",
        "wallpaper64.exe",
        "signalrgb.exe",
        "steam.exe",
        "epicgameslauncher.exe",
    ]
    .contains(&lower.as_str())
    {
        return;
    }
    let Some(interval) = get("MsBetweenPresents")
        .and_then(|s| s.parse::<f64>().ok())
        .filter(|n| n.is_finite() && *n > 0.0 && *n < 5000.0)
    else {
        return;
    };
    // V1 MsUntilRenderComplete is Present() -> GPU completion, not PC/input latency.
    let latency = get("MsUntilRenderComplete")
        .and_then(|s| s.parse::<f64>().ok())
        .filter(|n| n.is_finite() && *n > 0.0 && *n < 5000.0);
    let chain = get("SwapChainAddress").cloned().unwrap_or_default();
    let name = name.clone();
    let key = (pid, chain);
    if state.streams.len() >= 128 && !state.streams.contains_key(&key) {
        state.streams.retain(|_, s| {
            s.samples
                .back()
                .is_some_and(|v| v.at.elapsed() < Duration::from_secs(3))
        });
        if state.streams.len() >= 128 {
            return;
        }
    }
    let stream = state.streams.entry(key).or_insert_with(|| Stream {
        name,
        samples: VecDeque::new(),
    });
    stream.samples.push_back(Sample {
        at: Instant::now(),
        interval,
        latency,
    });
    while stream.samples.len() > 1024
        || stream
            .samples
            .front()
            .is_some_and(|s| s.at.elapsed() > Duration::from_secs(2))
    {
        stream.samples.pop_front();
    }
}
fn readings(state: &mut State) -> Vec<Reading> {
    state.streams.retain(|_, s| {
        s.samples
            .back()
            .is_some_and(|v| v.at.elapsed() < Duration::from_secs(3))
    });
    let mut best: HashMap<u32, (usize, Reading)> = HashMap::new();
    for ((pid, _), stream) in &state.streams {
        let recent: Vec<_> = stream
            .samples
            .iter()
            .filter(|s| s.at.elapsed() < Duration::from_secs(2))
            .collect();
        if recent.len() < 2 {
            continue;
        }
        let fps = 1000.0 * recent.len() as f64 / recent.iter().map(|s| s.interval).sum::<f64>();
        let lat: Vec<_> = recent.iter().filter_map(|s| s.latency).collect();
        let reading = Reading {
            pid: *pid,
            name: stream.name.clone(),
            fps,
            render_latency_ms: (!lat.is_empty())
                .then(|| lat.iter().sum::<f64>() / lat.len() as f64),
        };
        if best.get(pid).is_none_or(|(count, _)| recent.len() > *count) {
            best.insert(*pid, (recent.len(), reading));
        }
    }
    let mut result: Vec<_> = best.into_values().map(|(_, r)| r).collect();
    result.sort_by(|a, b| a.name.cmp(&b.name));
    result
}
#[tauri::command]
pub fn games_snapshot(app: tauri::AppHandle) -> Result<Snapshot, String> {
    let state = app.state::<Games>();
    let mut s = state.0.lock().map_err(|e| e.to_string())?;
    let mut pid = 0;
    unsafe {
        GetWindowThreadProcessId(GetForegroundWindow(), Some(&mut pid));
    }
    Ok(Snapshot {
        phase: if s.phase.is_empty() {
            "stopped".into()
        } else {
            s.phase.clone()
        },
        error: s.error.clone(),
        readings: readings(&mut s),
        foreground: (pid > 0 && pid != std::process::id()).then_some(pid),
        automatic: s.automatic,
    })
}
#[tauri::command]
pub fn games_stop(app: tauri::AppHandle) {
    if let Ok(mut s) = app.state::<Games>().0.lock() {
        s.auto_attempted = true;
    }
    stop_session(&app);
}
fn stop_session(app: &tauri::AppHandle) {
    if let Ok(mut s) = app.state::<Games>().0.lock() {
        if let Some(stop) = s.stop.take() {
            let _ = stop.send(());
            s.phase = "stopping".into();
        } else if s.phase != "stopping" {
            s.phase = "stopped".into();
        }
    }
}
fn launch(exe: &std::path::Path, token: &str) -> Result<(), String> {
    #[cfg(debug_assertions)]
    if let (Some(data), Some(fixture)) = (
        std::env::var_os("DECK_STUDIO_TEST_DATA_DIR"),
        std::env::var_os("DECK_STUDIO_TEST_GAME_HELPER"),
    ) {
        use std::os::windows::process::CommandExt;
        let data = std::path::PathBuf::from(data);
        let fixture = std::fs::canonicalize(fixture).map_err(|e| e.to_string())?;
        let root = std::fs::canonicalize(data.parent().ok_or("Fixture directory missing")?)
            .map_err(|e| e.to_string())?;
        if !fixture.starts_with(root) {
            return Err("Refusing nonisolated game fixture".into());
        }
        std::process::Command::new(fixture)
            .args([token, &std::process::id().to_string()])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }
    let path: Vec<_> = exe
        .to_string_lossy()
        .encode_utf16()
        .chain(Some(0))
        .collect();
    let params: Vec<_> = format!("{token} {}", std::process::id())
        .encode_utf16()
        .chain(Some(0))
        .collect();
    unsafe {
        let mut info = SHELLEXECUTEINFOW {
            cbSize: std::mem::size_of::<SHELLEXECUTEINFOW>() as u32,
            fMask: SEE_MASK_NOCLOSEPROCESS,
            lpVerb: windows::core::w!("runas"),
            lpFile: PCWSTR(path.as_ptr()),
            lpParameters: PCWSTR(params.as_ptr()),
            nShow: SW_HIDE.0,
            ..Default::default()
        };
        ShellExecuteExW(&mut info)
            .map_err(|e| format!("Monitoramento não autorizado ou indisponível: {e}"))?;
        if !info.hProcess.is_invalid() {
            let _ = CloseHandle(info.hProcess);
        }
    }
    Ok(())
}
#[tauri::command]
pub fn games_start(app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<Games>();
    let mut s = state.0.lock().map_err(|e| e.to_string())?;
    s.auto_attempted = true;
    if s.stop.is_some() || s.phase == "stopping" {
        return Err("Aguarde a sessão de monitoramento atual terminar.".into());
    }
    let (tx, mut stop) = tokio::sync::oneshot::channel();
    s.stop = Some(tx);
    s.phase = "starting".into();
    s.error.clear();
    s.streams.clear();
    s.columns.clear();
    drop(s);
    tauri::async_runtime::spawn(async move {
        let result:Result<(),String>=async {
            let guid=unsafe{windows::Win32::System::Com::CoCreateGuid()}.map_err(|e|e.to_string())?;
            let token=format!("{guid:?}").replace(['{','}','-'],"").to_lowercase();
            let name=format!("\\\\.\\pipe\\DeckStudioGame-{token}");
            let pipe=tokio::net::windows::named_pipe::ServerOptions::new().first_pipe_instance(true).reject_remote_clients(true).create(&name).map_err(|e|e.to_string())?;
            let exe=app.path().resource_dir().map_err(|e|e.to_string())?.join("game-monitor-2.6.0/DeckGameMonitor.exe");
            #[cfg(debug_assertions)]
            let exe=if exe.exists(){exe}else{std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("game-monitor/DeckGameMonitor.exe")};
            if !exe.is_file(){return Err("O monitor de jogos não está instalado. Reaplique o patch.".into());}
            let request=tauri::async_runtime::spawn_blocking(move||launch(&exe,&token));
            request.await.map_err(|e|e.to_string())??;
            tokio::select!{_=&mut stop=>return Ok(()),r=tokio::time::timeout(Duration::from_secs(20),pipe.connect())=>{r.map_err(|_|"O monitor de jogos não respondeu.")?.map_err(|e|e.to_string())?;}}
            let mut lines=tokio::io::BufReader::new(pipe).lines();
            loop {tokio::select!{_=&mut stop=>break,line=tokio::time::timeout(Duration::from_secs(8),lines.next_line())=>{
                match line.map_err(|_|"O coletor deixou de responder.")?.map_err(|e|e.to_string())? {
                    Some(line)=>{if let Ok(mut s)=app.state::<Games>().0.lock(){accept(&mut s,&line);}},
                    None=>return Err("O monitor de jogos foi encerrado. Ative novamente para continuar.".into())
                }
            }}}
            Ok(())
        }.await;
        if let Ok(mut s) = app.state::<Games>().0.lock() {
            s.stop = None;
            s.streams.clear();
            if let Err(e) = result {
                s.phase = "error".into();
                s.error = e;
            } else if s.phase != "error" {
                s.phase = "stopped".into();
            }
        }
    });
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn automatic_capture_is_default_and_explicit_opt_out_survives_restart() {
        let dir = tempfile::tempdir().unwrap();
        assert!(Games::new(Some(dir.path())).0.lock().unwrap().automatic);
        crate::storage::atomic_write(&dir.path().join("games-automatic.json"), b"false").unwrap();
        assert!(!Games::new(Some(dir.path())).0.lock().unwrap().automatic);
        crate::storage::atomic_write(&dir.path().join("games-automatic.json"), b"true").unwrap();
        let restored = Games::new(Some(dir.path()));
        assert!(restored.0.lock().unwrap().automatic);
        assert!(!restored.0.lock().unwrap().auto_attempted);
    }
    #[test]
    fn capture_uses_primary_chain_and_never_derives_latency_from_fps() {
        let mut s = State::default();
        accept(
            &mut s,
            "Application,ProcessID,SwapChainAddress,msBetweenPresents,msUntilRenderComplete",
        );
        for _ in 0..5 {
            accept(&mut s, "game.exe,100,0x1,10,4");
        }
        for _ in 0..2 {
            accept(&mut s, "game.exe,100,0x2,20,9");
        }
        let r = readings(&mut s);
        assert_eq!(r.len(), 1);
        assert_eq!(r[0].fps, 100.0);
        assert_eq!(r[0].render_latency_ms, Some(4.0));
        s.streams.clear();
        for _ in 0..2 {
            accept(&mut s, "game.exe,100,0x1,20,NA");
            accept(&mut s, "msedgewebview2.exe,200,0x1,1,1");
        }
        let r = readings(&mut s);
        assert_eq!(r.len(), 1);
        assert_eq!(r[0].fps, 50.0);
        assert!(r[0].render_latency_ms.is_none());
        for stream in s.streams.values_mut() {
            for sample in &mut stream.samples {
                sample.at = Instant::now() - Duration::from_secs(5);
            }
        }
        assert!(readings(&mut s).is_empty());
    }
    #[test]
    fn csv_handles_quoted_process_names() {
        assert_eq!(
            csv("\"game, name.exe\",100,10"),
            ["game, name.exe", "100", "10"]
        );
    }
}
