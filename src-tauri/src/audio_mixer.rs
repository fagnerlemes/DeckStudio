//! Short-lived COM queries, scoped to the selected render endpoint and exact session instances.
use serde::Serialize;
use std::{
    collections::HashMap,
    sync::{Mutex, OnceLock},
    time::{Duration, Instant},
};
use windows::{
    core::{Interface, PCWSTR, PWSTR},
    Win32::{
        Foundation::CloseHandle,
        Media::Audio::*,
        System::{
            Com::{CoCreateInstance, CoTaskMemFree, CLSCTX_ALL},
            Threading::{
                OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
                PROCESS_QUERY_LIMITED_INFORMATION,
            },
        },
    },
};
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MixerApp {
    name: String,
    key: String,
    sessions: Vec<String>,
    volume: f32,
    muted: bool,
    icon: Option<String>,
}
// Extract once per executable, not on every mixer refresh. Failed lookups are
// cached too; unavailable/system sessions keep the accessible UI fallback.
fn process_icon(path: &str) -> Option<String> {
    if path.is_empty() || path.starts_with("\\\\") {
        return None;
    }
    type Cache = HashMap<String, (Instant, Option<String>)>;
    static ICONS: OnceLock<Mutex<Cache>> = OnceLock::new();
    let cache = ICONS.get_or_init(|| Mutex::new(HashMap::new()));
    let key = path.to_lowercase();
    if let Some((_, icon)) = cache
        .lock()
        .ok()?
        .get(&key)
        .filter(|(time, _)| time.elapsed() < Duration::from_secs(300))
    {
        return icon.clone();
    }
    let icon = crate::assets::extract(path).ok();
    if let Ok(mut entries) = cache.lock() {
        if entries.len() >= 128 {
            entries.clear();
        }
        entries.insert(key, (Instant::now(), icon.clone()));
    }
    icon
}
unsafe fn string(p: PWSTR) -> String {
    let s = p.to_string().unwrap_or_default();
    CoTaskMemFree(Some(p.0.cast()));
    s
}
fn process_path(pid: u32) -> String {
    unsafe {
        let Ok(h) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
            return String::new();
        };
        let mut buf = vec![0u16; 32768];
        let mut size = buf.len() as u32;
        let r =
            QueryFullProcessImageNameW(h, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut size);
        let _ = CloseHandle(h);
        if r.is_ok() {
            String::from_utf16_lossy(&buf[..size as usize])
        } else {
            String::new()
        }
    }
}
unsafe fn sessions(
    device_id: &str,
) -> Result<Vec<(IAudioSessionControl2, ISimpleAudioVolume, String)>, String> {
    if device_id.is_empty() || device_id.len() > 4096 || device_id.chars().any(char::is_control) {
        return Err("Saída de áudio inválida.".into());
    }
    let devices: IMMDeviceEnumerator =
        CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
    let wide: Vec<u16> = device_id.encode_utf16().chain(Some(0)).collect();
    let device = devices
        .GetDevice(PCWSTR(wide.as_ptr()))
        .map_err(|_| "Saída desconectada. Atualize a lista.")?;
    let endpoint: IMMEndpoint = device.cast().map_err(|e| e.to_string())?;
    if endpoint.GetDataFlow().ok() != Some(eRender) {
        return Err("Escolha uma saída de reprodução.".into());
    }
    let manager: IAudioSessionManager2 = device
        .Activate(CLSCTX_ALL, None)
        .map_err(|e| e.to_string())?;
    let list = manager.GetSessionEnumerator().map_err(|e| e.to_string())?;
    let mut rows = Vec::new();
    for i in 0..list.GetCount().unwrap_or(0).min(512) {
        let Ok(c) = list.GetSession(i) else { continue };
        if c.GetState().ok() == Some(AudioSessionStateExpired) {
            continue;
        }
        let Ok(control) = c.cast::<IAudioSessionControl2>() else {
            continue;
        };
        let Ok(volume) = c.cast::<ISimpleAudioVolume>() else {
            continue;
        };
        let Ok(id) = control.GetSessionInstanceIdentifier() else {
            continue;
        };
        rows.push((control, volume, string(id)));
    }
    Ok(rows)
}
fn read(id: &str) -> Result<Vec<MixerApp>, String> {
    let _apartment = crate::media::Apartment::new().map_err(|e| e.to_string())?;
    unsafe {
        let mut apps: Vec<MixerApp> = Vec::new();
        for (c, v, session) in sessions(id)? {
            let pid = c.GetProcessId().unwrap_or(0);
            let system = c.IsSystemSoundsSession() == windows::core::HRESULT(0);
            let path = process_path(pid);
            let key = if system {
                "system".into()
            } else if path.is_empty() {
                format!("pid:{pid}")
            } else {
                path.to_lowercase()
            };
            let name = if system {
                "Sons do Windows".into()
            } else if !path.is_empty() {
                std::path::Path::new(&path)
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .into_owned()
            } else {
                c.GetDisplayName()
                    .map(|p| string(p))
                    .ok()
                    .filter(|s| !s.is_empty())
                    .unwrap_or(format!("Aplicativo {pid}"))
            };
            let volume = v.GetMasterVolume().unwrap_or(0.0);
            let muted = v.GetMute().map(|b| b.as_bool()).unwrap_or(false);
            if let Some(app) = apps.iter_mut().find(|a| a.key == key) {
                app.sessions.push(session);
                app.volume = app.volume.max(volume);
                app.muted &= muted;
            } else {
                apps.push(MixerApp {
                    icon: if system { None } else { process_icon(&path) },
                    name,
                    key,
                    sessions: vec![session],
                    volume,
                    muted,
                });
            }
        }
        apps.sort_by_key(|a| a.name.to_lowercase());
        Ok(apps)
    }
}
fn validate_write(ids: &[String], volume: Option<f32>, muted: Option<bool>) -> Result<(), String> {
    if ids.is_empty()
        || ids.len() > 512
        || ids.iter().any(|s| s.len() > 8192 || s.is_empty())
        || volume.is_some_and(|v| !v.is_finite() || !(0.0..=1.0).contains(&v))
        || (volume.is_none() && muted.is_none())
    {
        return Err("Ajuste de áudio inválido.".into());
    }
    Ok(())
}
fn write(
    device: &str,
    ids: &[String],
    volume: Option<f32>,
    muted: Option<bool>,
) -> Result<(), String> {
    validate_write(ids, volume, muted)?;
    let _apartment = crate::media::Apartment::new().map_err(|e| e.to_string())?;
    unsafe {
        let mut count = 0;
        for (_, v, id) in sessions(device)? {
            if !ids.contains(&id) {
                continue;
            }
            if let Some(value) = volume {
                v.SetMasterVolume(value, std::ptr::null())
                    .map_err(|e| e.to_string())?;
            }
            if let Some(value) = muted {
                v.SetMute(value, std::ptr::null())
                    .map_err(|e| e.to_string())?;
            }
            count += 1;
        }
        if count == 0 {
            return Err("O aplicativo encerrou esta sessão. Atualize o mixer.".into());
        }
        Ok(())
    }
}
#[tauri::command]
pub async fn audio_mixer(device_id: String) -> Result<Vec<MixerApp>, String> {
    tauri::async_runtime::spawn_blocking(move || read(&device_id))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn audio_mixer_set(
    device_id: String,
    session_ids: Vec<String>,
    volume: Option<f32>,
    muted: Option<bool>,
) -> Result<(), String> {
    validate_write(&session_ids, volume, muted)?;
    tauri::async_runtime::spawn_blocking(move || write(&device_id, &session_ids, volume, muted))
        .await
        .map_err(|e| e.to_string())?
}
#[cfg(test)]
mod tests {
    #[test]
    fn rejects_invalid_changes_before_com() {
        use super::validate_write as v;
        assert!(v(&[], Some(0.5), None).is_err());
        assert!(v(&["x".into()], Some(f32::NAN), None).is_err());
        assert!(v(&["x".into()], Some(1.1), None).is_err());
        assert!(v(&["x".into()], None, None).is_err());
        assert!(v(&["x".into()], Some(0.5), Some(false)).is_ok());
    }
}

#[cfg(test)]
mod native_tests {
    // Creates an unstarted, silent session belonging only to this test process.
    // No endpoint volume/default or existing application's session is changed.
    #[test]
    #[ignore = "requires a Windows playback endpoint; mutates only its own silent test session"]
    fn own_audio_session_roundtrip() {
        use super::*;
        let _apartment = crate::media::Apartment::new().unwrap();
        unsafe {
            let devices: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).unwrap();
            let device = devices.GetDefaultAudioEndpoint(eRender, eConsole).unwrap();
            let id = string(device.GetId().unwrap());
            let client: IAudioClient = device.Activate(CLSCTX_ALL, None).unwrap();
            let format = client.GetMixFormat().unwrap();
            let guid = windows::core::GUID::from_u128(0x2e2de170_9a23_4b6d_9c0e_5e693d029120);
            let initialized = client.Initialize(
                AUDCLNT_SHAREMODE_SHARED,
                0,
                1_000_000,
                0,
                format,
                Some(&guid),
            );
            CoTaskMemFree(Some(format.cast()));
            initialized.unwrap();
            let base: IAudioSessionControl = client.GetService().unwrap();
            let control: IAudioSessionControl2 = base.cast().unwrap();
            let volume: ISimpleAudioVolume = client.GetService().unwrap();
            let session = string(control.GetSessionInstanceIdentifier().unwrap());
            assert!(read(&id)
                .unwrap()
                .iter()
                .any(|a| a.sessions.contains(&session)));
            write(&id, &[session.clone()], Some(0.27), Some(true)).unwrap();
            assert!((volume.GetMasterVolume().unwrap() - 0.27).abs() < 0.001);
            assert!(volume.GetMute().unwrap().as_bool());
            write(&id, &[session], Some(0.61), Some(false)).unwrap();
            assert!((volume.GetMasterVolume().unwrap() - 0.61).abs() < 0.001);
            assert!(!volume.GetMute().unwrap().as_bool());
            assert!(write(&id, &["nonexistent-session".into()], Some(0.2), None).is_err());
            assert_eq!(
                id,
                string(
                    devices
                        .GetDefaultAudioEndpoint(eRender, eConsole)
                        .unwrap()
                        .GetId()
                        .unwrap()
                )
            );
        }
    }
}
