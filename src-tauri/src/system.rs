use serde::Serialize;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use windows::{
    Devices::Radios::{Radio, RadioAccessStatus, RadioKind, RadioState},
    Win32::{
        Media::Audio::{
            eCapture, eCommunications, eConsole, eRender, Endpoints::IAudioEndpointVolume,
            IMMDeviceEnumerator, MMDeviceEnumerator,
        },
        System::{
            Com::{CoCreateInstance, CLSCTX_ALL},
            SystemInformation::GetSystemDirectoryW,
        },
    },
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Audio {
    volume: Option<f32>,
    muted: Option<bool>,
    mic_muted: Option<bool>,
}
fn endpoint(microphone: bool) -> windows::core::Result<IAudioEndpointVolume> {
    unsafe {
        let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        let device = devices.GetDefaultAudioEndpoint(
            if microphone { eCapture } else { eRender },
            if microphone {
                eCommunications
            } else {
                eConsole
            },
        )?;
        device.Activate(CLSCTX_ALL, None)
    }
}
#[tauri::command]
pub async fn audio_snapshot() -> Result<Audio, String> {
    tauri::async_runtime::spawn_blocking(|| -> windows::core::Result<Audio> {
        let _apartment = crate::media::Apartment::new()?;
        let output = endpoint(false).ok();
        let mic = endpoint(true).ok();
        unsafe {
            Ok(Audio {
                volume: output
                    .as_ref()
                    .and_then(|d| d.GetMasterVolumeLevelScalar().ok()),
                muted: output
                    .as_ref()
                    .and_then(|d| d.GetMute().ok())
                    .map(|b| b.as_bool()),
                mic_muted: mic
                    .as_ref()
                    .and_then(|d| d.GetMute().ok())
                    .map(|b| b.as_bool()),
            })
        }
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn audio_control(action: String, value: f32) -> Result<(), String> {
    if !["volume", "microphone"].contains(&action.as_str())
        || !value.is_finite()
        || !(0.0..=1.0).contains(&value)
    {
        return Err("Controle de áudio inválido.".into());
    }
    tauri::async_runtime::spawn_blocking(move || -> windows::core::Result<()> {
        let _apartment = crate::media::Apartment::new()?;
        let endpoint = endpoint(action == "microphone")?;
        unsafe {
            if action == "volume" {
                endpoint.SetMasterVolumeLevelScalar(value, std::ptr::null())?;
                if value > 0.0 {
                    endpoint.SetMute(false, std::ptr::null())?;
                }
                Ok(())
            } else {
                endpoint.SetMute(value != 0.0, std::ptr::null())
            }
        }
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| format!("Não foi possível alterar o dispositivo padrão de áudio: {e}"))
}
#[derive(Serialize)]
pub struct BluetoothRadio {
    name: String,
    state: String,
}
#[tauri::command]
pub async fn bluetooth_snapshot() -> Result<Vec<BluetoothRadio>, String> {
    tauri::async_runtime::spawn_blocking(|| -> windows::core::Result<Vec<BluetoothRadio>> {
        let _apartment = crate::media::Apartment::new()?;
        let mut result = Vec::new();
        for radio in Radio::GetRadiosAsync()?.join()? {
            if radio.Kind()? != RadioKind::Bluetooth {
                continue;
            }
            result.push(BluetoothRadio {
                name: radio.Name()?.to_string(),
                state: match radio.State()? {
                    RadioState::On => "on",
                    RadioState::Off => "off",
                    RadioState::Disabled => "disabled",
                    _ => "unknown",
                }
                .into(),
            });
        }
        Ok(result)
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| format!("Bluetooth indisponível: {e}"))
}
#[tauri::command]
pub async fn bluetooth_set(
    app: tauri::AppHandle,
    name: String,
    enabled: bool,
) -> Result<(), String> {
    // Request permission from the UI apartment; wait for the asynchronous operation off the UI thread.
    let (tx, rx) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        let _ = tx.send(Radio::RequestAccessAsync());
    })
    .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let _apartment = crate::media::Apartment::new().map_err(|e| e.to_string())?;
        let access = rx.recv_timeout(std::time::Duration::from_secs(10)).map_err(|e| e.to_string())?
            .and_then(|v| v.join()).map_err(|e| e.to_string())?;
        if access != RadioAccessStatus::Allowed { return Err("O Windows não permitiu alterar o Bluetooth. Use as configurações do Windows para verificar o acesso.".into()); }
        let radios = Radio::GetRadiosAsync().and_then(|v| v.join()).map_err(|e| e.to_string())?;
        let radio = radios.into_iter().find(|r| r.Kind().ok() == Some(RadioKind::Bluetooth) && r.Name().is_ok_and(|v| v == name))
            .ok_or("Adaptador Bluetooth não encontrado.")?;
        let target = if enabled { RadioState::On } else { RadioState::Off };
        if radio.SetStateAsync(target).and_then(|v| v.join()).map_err(|e| e.to_string())? != RadioAccessStatus::Allowed { return Err("O adaptador recusou a alteração de Bluetooth.".into()); }
        for _ in 0..15 {
            if radio.State().ok() == Some(target) { return Ok(()); }
            std::thread::sleep(std::time::Duration::from_millis(200));
        }
        Err("O Windows recebeu a solicitação, mas o adaptador ainda não confirmou a mudança.".into())
    }).await.map_err(|e| e.to_string())?
}
#[tauri::command]
pub fn open_computer() -> Result<(), String> {
    // Fixed Shell namespace only. No path or command arguments from web content.
    crate::actions::shell_open("shell:MyComputerFolder")
}
fn storage_drive_root(drive: &str) -> Result<&str, String> {
    let bytes = drive.as_bytes();
    if bytes.len() == 3 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' && bytes[2] == b'\\' {
        Ok(drive)
    } else {
        Err("Unidade de armazenamento inválida.".into())
    }
}
#[tauri::command]
pub async fn open_storage_drive(drive: String) -> Result<(), String> {
    storage_drive_root(&drive)?;
    tauri::async_runtime::spawn_blocking(move || {
        if !std::path::Path::new(&drive).is_dir() {
            return Err("Unidade desconectada ou indisponível.".into());
        }
        crate::actions::shell_open(&drive)
    }).await.map_err(|e| e.to_string())?
}
#[cfg(test)]
mod storage_drive_tests {
    #[test]
    fn accepts_only_drive_roots_without_shell_arguments() {
        for path in ["C:\\", "g:\\"] { assert!(super::storage_drive_root(path).is_ok()); }
        for path in ["", "C:", "C:\\Windows", "shell:MyComputerFolder", "https://example.org", "C:\\ /select", "\\\\server\\share", "1:\\"] {
            assert!(super::storage_drive_root(path).is_err());
        }
    }
}
#[tauri::command]
pub fn open_system_settings(section: String) -> Result<(), String> {
    let uri = match section.as_str() {
        "display" => "ms-settings:display",
        "bluetooth" => "ms-settings:bluetooth",
        "sound" => "ms-settings:sound",
        _ => return Err("Configuração não permitida.".into()),
    };
    crate::actions::shell_open(uri)
}
#[tauri::command]
pub async fn shutdown_computer(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<bool, String> {
    // A native confirmation is required for every request; no command accepts shell arguments.
    let confirmed = app
        .dialog()
        .message("Deseja desligar este computador agora? Salve seus documentos antes de continuar.")
        .title("Desligar o computador")
        .kind(MessageDialogKind::Warning)
        .parent(&window)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Desligar computador".into(),
            "Cancelar".into(),
        ))
        .blocking_show();
    if !confirmed {
        return Ok(false);
    }
    let mut path = [0u16; 32768];
    let len = unsafe { GetSystemDirectoryW(Some(&mut path)) } as usize;
    if len == 0 || len >= path.len() {
        return Err("Não foi possível localizar a pasta de sistema do Windows.".into());
    }
    let exe = std::path::PathBuf::from(String::from_utf16_lossy(&path[..len])).join("shutdown.exe");
    use std::os::windows::process::CommandExt;
    let output = std::process::Command::new(exe)
        .args(["/s", "/t", "0"])
        .creation_flags(0x08000000)
        .output()
        .map_err(|e| e.to_string())?;
    if output.status.success() {
        Ok(true)
    } else {
        Err(format!(
            "O Windows recusou o desligamento: {}",
            String::from_utf8_lossy(&output.stderr)
        ))
    }
}
