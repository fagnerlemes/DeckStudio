use crate::model::MediaMode;
use serde::Serialize;
use std::sync::mpsc::{self, Sender, SyncSender};
use tauri::Manager;
use windows::{
    Media::Control::*,
    Win32::System::WinRT::{RoInitialize, RoUninitialize, RO_INIT_MULTITHREADED},
};

// Every blocking WinRT operation runs in an initialized MTA, never on the UI thread.
pub struct Apartment;
impl Apartment {
    pub fn new() -> windows::core::Result<Self> {
        unsafe {
            RoInitialize(RO_INIT_MULTITHREADED)?;
        }
        Ok(Self)
    }
}
impl Drop for Apartment {
    fn drop(&mut self) {
        unsafe {
            RoUninitialize();
        }
    }
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub artwork: Option<String>,
    pub id: String,
    pub title: String,
    pub artist: String,
    pub playing: bool,
    pub can_toggle: bool,
    pub can_next: bool,
    pub can_previous: bool,
    pub position: f64,
    pub duration: f64,
}
#[derive(Serialize)]
pub struct MediaSnapshot {
    pub current: Option<String>,
    pub sessions: Vec<Session>,
}
enum Request {
    Read(Sender<Result<MediaSnapshot, String>>),
    Control {
        source: String,
        action: String,
        mode: MediaMode,
        reply: Sender<Result<(), String>>,
    },
}
pub struct MediaWorker(SyncSender<Request>);
pub fn start(app: &tauri::AppHandle) {
    let (tx, rx) = mpsc::sync_channel(16);
    app.manage(MediaWorker(tx));
    std::thread::spawn(move || {
        let apartment = Apartment::new();
        let mut manager = None;
        let mut covers = crate::media_cover::Covers::default();
        while let Ok(request) = rx.recv() {
            // Reacquire the broker to avoid retaining a provider's retired session
            // after Chromium replaces it during a track/transport transition.
            manager.take();
            let initialized = apartment.as_ref().map_err(|e| e.to_string()).and_then(|_| {
                if manager.is_none() {
                    manager = Some(
                        GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
                            .and_then(|v| v.join())
                            .map_err(|e| e.to_string())?,
                    );
                }
                Ok(())
            });
            match request {
                Request::Read(reply) => {
                    let result = initialized.and_then(|_| {
                        snapshot(manager.as_ref().unwrap(), &mut covers).map_err(|e| e.to_string())
                    });
                    if result.is_err() {
                        manager = None;
                    }
                    let _ = reply.send(result);
                }
                Request::Control {
                    source,
                    action,
                    mode,
                    reply,
                } => {
                    let _ = reply
                        .send(initialized.and_then(|_| {
                            control(manager.as_ref().unwrap(), source, action, mode)
                        }));
                }
            }
        }
    });
}
fn snapshot(
    manager: &GlobalSystemMediaTransportControlsSessionManager,
    covers: &mut crate::media_cover::Covers,
) -> windows::core::Result<MediaSnapshot> {
    let current = manager
        .GetCurrentSession()
        .ok()
        .and_then(|s| s.SourceAppUserModelId().ok())
        .map(|s| s.to_string());
    let mut sessions = Vec::new();
    for s in manager.GetSessions()? {
        let Ok(id) = s.SourceAppUserModelId() else {
            continue;
        };
        if is_deck_session(&id.to_string()) {
            continue;
        }
        let Ok(playback) = s.GetPlaybackInfo() else {
            continue;
        };
        let Ok(controls) = playback.Controls() else {
            continue;
        };
        let properties = s.TryGetMediaPropertiesAsync().and_then(|v| v.join()).ok();
        let timeline = s.GetTimelineProperties().ok();
        let start = timeline
            .as_ref()
            .and_then(|t| t.StartTime().ok())
            .map(|v| v.Duration as f64 / 10_000_000.0)
            .unwrap_or(0.0);
        let playing = playback.PlaybackStatus()?
            == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
        let duration = (timeline
            .as_ref()
            .and_then(|t| t.EndTime().ok())
            .map(|v| v.Duration as f64 / 10_000_000.0)
            .unwrap_or(0.0)
            - start)
            .max(0.0);
        let mut position = (timeline
            .as_ref()
            .and_then(|t| t.Position().ok())
            .map(|v| v.Duration as f64 / 10_000_000.0)
            .unwrap_or(0.0)
            - start)
            .max(0.0);
        if playing && duration > 0.0 {
            if let Some(updated) = timeline.as_ref().and_then(|t| t.LastUpdatedTime().ok()) {
                let now = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_secs_f64()
                    + 11_644_473_600.0;
                let elapsed = (now - updated.UniversalTime as f64 / 10_000_000.0).max(0.0);
                let rate = playback
                    .PlaybackRate()
                    .and_then(|v| v.Value())
                    .unwrap_or(1.0);
                if elapsed.is_finite() && rate.is_finite() {
                    position = (position + elapsed * rate).clamp(0.0, duration);
                }
            }
        }
        let title = properties
            .as_ref()
            .and_then(|p| p.Title().ok())
            .map(|v| v.to_string())
            .unwrap_or_default();
        let artist = properties
            .as_ref()
            .and_then(|p| p.Artist().ok())
            .map(|v| v.to_string())
            .unwrap_or_default();
        let album = properties
            .as_ref()
            .and_then(|p| p.AlbumTitle().ok())
            .map(|v| v.to_string())
            .unwrap_or_default();
        let artwork = covers.get(
            &id.to_string(),
            format!("{title}\0{artist}\0{album}"),
            properties.as_ref(),
        );
        sessions.push(Session {
            artwork,
            id: id.to_string(),
            title,
            artist,
            playing,
            can_toggle: controls.IsPlayPauseToggleEnabled().unwrap_or(false)
                || if playing {
                    controls.IsPauseEnabled().unwrap_or(false)
                } else {
                    controls.IsPlayEnabled().unwrap_or(false)
                },
            can_next: controls.IsNextEnabled().unwrap_or(false),
            can_previous: controls.IsPreviousEnabled().unwrap_or(false),
            position,
            duration,
        });
    }
    covers.retain(&sessions.iter().map(|s| s.id.clone()).collect::<Vec<_>>());
    let current = current.filter(|id| !is_deck_session(id));
    Ok(MediaSnapshot { current, sessions })
}
#[tauri::command]
pub async fn media_snapshot(
    worker: tauri::State<'_, MediaWorker>,
) -> Result<MediaSnapshot, String> {
    let (reply, rx) = mpsc::channel();
    worker
        .0
        .try_send(Request::Read(reply))
        .map_err(|_| "A leitura de mídia está ocupada. Tente novamente.")?;
    tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(std::time::Duration::from_secs(15))
            .map_err(|_| "O Windows não respondeu à leitura de mídia.".to_string())?
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn media_control(
    worker: tauri::State<'_, MediaWorker>,
    source: String,
    action: String,
    mode: Option<MediaMode>,
) -> Result<(), String> {
    if !["toggle", "next", "previous"].contains(&action.as_str()) {
        return Err("Comando de mídia inválido.".into());
    }
    let (reply, rx) = mpsc::channel();
    worker
        .0
        .try_send(Request::Control {
            source,
            action,
            mode: mode.unwrap_or_default(),
            reply,
        })
        .map_err(|_| "O controle de mídia está ocupado. Tente novamente.")?;
    tauri::async_runtime::spawn_blocking(move || {
        rx.recv_timeout(std::time::Duration::from_secs(15))
            .map_err(|_| "O Windows não respondeu ao controle de mídia.".to_string())?
    })
    .await
    .map_err(|e| e.to_string())?
}
fn control(
    manager: &GlobalSystemMediaTransportControlsSessionManager,
    source: String,
    action: String,
    mode: MediaMode,
) -> Result<(), String> {
    if is_deck_session(&source) {
        return Err(
            "O vídeo do mini navegador tem controles independentes do widget Música.".into(),
        );
    }
    let session = manager
        .GetSessions()
        .map_err(|e| e.to_string())?
        .into_iter()
        .find(|s| s.SourceAppUserModelId().is_ok_and(|v| v == source))
        .ok_or("Esta sessão foi encerrada. Abra o YouTube Music e inicie uma música.")?;
    let before_playing = session
        .GetPlaybackInfo()
        .and_then(|p| p.PlaybackStatus())
        .map_err(|e| e.to_string())?;
    let before_title = session
        .TryGetMediaPropertiesAsync()
        .and_then(|v| v.join())
        .and_then(|p| p.Title())
        .map_err(|e| e.to_string())?;
    let before_position = session
        .GetTimelineProperties()
        .and_then(|t| t.Position())
        .map(|p| p.Duration)
        .unwrap_or(0);
    let current = manager
        .GetCurrentSession()
        .ok()
        .and_then(|s| s.SourceAppUserModelId().ok())
        .map(|id| id.to_string());
    // Global keys may target an embedded video. Fall back to this exact session
    // rather than asking the user to stop the other player. Never dispatch both.
    let use_keys = use_global_keys(mode, current.as_deref(), &source);
    if use_keys {
        send_media_key(&action)?;
    } else if mode == MediaMode::Keys
        && crate::media_target::control(&source, &action).unwrap_or(false)
    {
        // A single targeted UI Automation command was dispatched. Verify below.
    } else {
        let result = match action.as_str() {
            "next" => session.TrySkipNextAsync(),
            "previous" => session.TrySkipPreviousAsync(),
            _ => {
                let info = session.GetPlaybackInfo().map_err(|e| e.to_string())?;
                if info
                    .Controls()
                    .and_then(|c| c.IsPlayPauseToggleEnabled())
                    .unwrap_or(false)
                {
                    session.TryTogglePlayPauseAsync()
                } else {
                    let playing = session
                        .GetPlaybackInfo()
                        .and_then(|p| p.PlaybackStatus())
                        .map_err(|e| e.to_string())?
                        == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
                    if playing {
                        session.TryPauseAsync()
                    } else {
                        session.TryPlayAsync()
                    }
                }
            }
        }
        .and_then(|v| v.join())
        .map_err(|e| e.to_string())?;
        if !result {
            return Err("O aplicativo de música não aceitou este controle.".into());
        }
    }
    // Success means the provider actually changed, not merely accepted a queued request.
    for _ in 0..12 {
        std::thread::sleep(std::time::Duration::from_millis(250));
        let fresh_manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .and_then(|op| op.join());
        let Ok(manager) = fresh_manager else {
            continue;
        };
        let session = manager.GetSessions().ok().and_then(|sessions| {
            sessions
                .into_iter()
                .find(|s| s.SourceAppUserModelId().is_ok_and(|id| id == source))
        });
        let Some(session) = session else {
            continue;
        };
        if action == "toggle" {
            if session
                .GetPlaybackInfo()
                .and_then(|p| p.PlaybackStatus())
                .is_ok_and(|p| p != before_playing)
            {
                return Ok(());
            }
        } else {
            let title = session
                .TryGetMediaPropertiesAsync()
                .and_then(|v| v.join())
                .and_then(|p| p.Title())
                .ok();
            let position = session
                .GetTimelineProperties()
                .and_then(|t| t.Position())
                .map(|p| p.Duration)
                .unwrap_or(before_position);
            if title.is_some_and(|t| t != before_title) || position + 10_000_000 < before_position {
                return Ok(());
            }
        }
    }
    Err(if !use_keys { "O player não confirmou o controle direto. Outro vídeo pode estar ativo; não enviamos teclas globais para ele. Tente novamente ou selecione o aplicativo nas opções de música." } else { "O player não confirmou a mudança. Verifique a reprodução no aplicativo de música." }.into())
}
fn send_media_key(action: &str) -> Result<(), String> {
    use windows::Win32::UI::Input::KeyboardAndMouse::*;
    let vk = match action {
        "next" => VK_MEDIA_NEXT_TRACK,
        "previous" => VK_MEDIA_PREV_TRACK,
        "toggle" => VK_MEDIA_PLAY_PAUSE,
        _ => return Err("Tecla de mídia inválida.".into()),
    };
    let down = INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                dwFlags: KEYEVENTF_EXTENDEDKEY,
                ..Default::default()
            },
        },
    };
    let up = INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                dwFlags: KEYEVENTF_KEYUP | KEYEVENTF_EXTENDEDKEY,
                ..Default::default()
            },
        },
    };
    if unsafe { SendInput(&[down, up], std::mem::size_of::<INPUT>() as i32) } == 2 {
        Ok(())
    } else {
        Err("O Windows bloqueou a tecla multimídia.".into())
    }
}

fn use_global_keys(mode: MediaMode, current: Option<&str>, selected: &str) -> bool {
    !is_deck_session(selected) && mode == MediaMode::Keys && current == Some(selected)
}
fn is_deck_session(source: &str) -> bool {
    let source = source.to_ascii_lowercase();
    source.contains("com.fagnerlemes.deckstudio")
        || source.contains("deck-studio")
        || source.contains("deckstudio")
        || source.contains("deck studio")
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn own_sessions_are_excluded_even_when_selected_or_reported_active() {
        for source in [
            "DeckStudio.Video",
            "com.fagnerlemes.deckstudio",
            "C:\\Apps\\Deck Studio\\deck-studio.exe",
        ] {
            assert!(is_deck_session(source));
            assert!(!use_global_keys(MediaMode::Keys, Some(source), source));
        }
        for source in [
            "Spotify.exe",
            "Microsoft.ZuneMusic_8wekyb3d8bbwe!Microsoft.ZuneMusic",
            "msedge.exe",
            "YouTubeMusic",
        ] {
            assert!(!is_deck_session(source));
        }
    }
    #[test]
    fn embedded_video_never_receives_selected_music_keys() {
        assert!(!use_global_keys(
            MediaMode::Keys,
            Some("DeckStudio.Video"),
            "YouTubeMusic"
        ));
        assert!(!use_global_keys(MediaMode::Keys, None, "YouTubeMusic"));
        assert!(!use_global_keys(
            MediaMode::Native,
            Some("YouTubeMusic"),
            "YouTubeMusic"
        ));
        assert!(use_global_keys(
            MediaMode::Keys,
            Some("YouTubeMusic"),
            "YouTubeMusic"
        ));
    }
}
