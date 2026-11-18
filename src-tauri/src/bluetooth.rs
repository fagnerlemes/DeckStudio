//! Paired Bluetooth devices: read-only listing with connection state, and
//! connect/disconnect for AUDIO devices only.
//!
//! Listing uses the Win32 Bluetooth API without an inquiry (`fIssueInquiry = false`): it
//! reads the paired (remembered) Classic devices from the Bluetooth stack in
//! milliseconds. The WinRT association-endpoint query was dropped because it took
//! ~30 s on this machine (an enumeration timeout), far too slow for a dialog.
//! Limitation: Bluetooth LE-only devices are not listed.
//!
//! Windows has no public API to connect or disconnect an arbitrary paired device.
//! For audio (headsets, earbuds, speakers) the Bluetooth audio driver exposes the
//! one-shot reconnect/disconnect property (KSPROPSETID_BtAudio) on its kernel
//! streaming filter; this is the same request the Windows Settings "Connect"
//! button makes. Other devices are sent to Settings > Bluetooth. No pairing,
//! unpairing, registry or driver changes.
use serde::Serialize;
use windows::{
    core::{Interface, HSTRING, PWSTR},
    Win32::{
        Devices::Bluetooth::{
            BluetoothFindDeviceClose, BluetoothFindFirstDevice, BluetoothFindNextDevice,
            BLUETOOTH_DEVICE_INFO, BLUETOOTH_DEVICE_SEARCH_PARAMS,
        },
        Media::{
            Audio::{
                eAll, IConnector, IDeviceTopology, IMMDevice, IMMDeviceEnumerator, IPart,
                MMDeviceEnumerator, DEVICE_STATE, DEVICE_STATEMASK_ALL,
            },
            KernelStreaming::{
                IKsControl, KSIDENTIFIER, KSIDENTIFIER_0, KSIDENTIFIER_0_0,
                KSPROPERTY_ONESHOT_DISCONNECT, KSPROPERTY_ONESHOT_RECONNECT,
                KSPROPERTY_TYPE_GET, KSPROPSETID_BtAudio,
            },
        },
        System::Com::{CoCreateInstance, CoTaskMemFree, CLSCTX_ALL},
    },
};

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothDevice {
    /// Bluetooth address, 12 lowercase hex digits.
    id: String,
    name: String,
    /// "audio", "input", "phone", "computer" or "other".
    kind: String,
    connected: bool,
    /// Connect/disconnect is offered only when a Bluetooth audio filter was found.
    can_connect: bool,
}

/// Bluetooth Class of Device major class → a coarse kind for the icon.
fn kind_from_major(major: u32) -> &'static str {
    match major {
        1 => "computer",
        2 => "phone",
        4 => "audio",
        5 => "input",
        _ => "other",
    }
}
fn address_key(address: u64) -> String {
    format!("{:012x}", address & 0xFFFF_FFFF_FFFF)
}
fn valid_address(id: &str) -> bool {
    id.len() == 12 && id.bytes().all(|b| b.is_ascii_hexdigit())
}
/// Bluetooth address inside a kernel streaming filter path such as
/// `...bthhfenum#{...}_vid&...#8&2c5ad6c7&0&e0aa9605b3f8_c00000000#{...}\...`.
fn address_in_filter(filter_id: &str) -> Option<String> {
    let lower = filter_id.to_lowercase();
    lower.match_indices("_c0").find_map(|(i, _)| {
        let start = i.checked_sub(12)?;
        let candidate = &lower[start..i];
        valid_address(candidate).then(|| candidate.to_owned())
    })
}
fn sort(mut list: Vec<BluetoothDevice>) -> Vec<BluetoothDevice> {
    list.sort_by(|a, b| {
        b.connected
            .cmp(&a.connected)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    list
}

unsafe fn take(value: PWSTR) -> Option<String> {
    let text = value.to_string().ok();
    CoTaskMemFree(Some(value.0.cast()));
    text
}
/// The kernel streaming filter of an endpoint, when that filter is a Bluetooth audio one.
unsafe fn bluetooth_filter(
    devices: &IMMDeviceEnumerator,
    endpoint: &IMMDevice,
) -> Option<(String, IKsControl)> {
    let topology: IDeviceTopology = endpoint.Activate(CLSCTX_ALL, None).ok()?;
    let connector: IConnector = topology.GetConnector(0).ok()?;
    let part: IPart = connector.GetConnectedTo().ok()?.cast().ok()?;
    let filter_id = take(part.GetTopologyObject().ok()?.GetDeviceId().ok()?)?;
    let lower = filter_id.to_lowercase();
    if !(lower.contains("bthenum") || lower.contains("bthhfenum") || lower.contains("bthleenum")) {
        return None;
    }
    let filter = devices.GetDevice(&HSTRING::from(filter_id.as_str())).ok()?;
    let control: IKsControl = filter.Activate(CLSCTX_ALL, None).ok()?;
    Some((filter_id, control))
}
/// Bluetooth audio filters with the device address each belongs to.
fn audio_filters() -> Vec<(String, String, IKsControl)> {
    unsafe {
        let Ok(devices) =
            CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL)
        else {
            return vec![];
        };
        let Ok(collection) = devices.EnumAudioEndpoints(eAll, DEVICE_STATE(DEVICE_STATEMASK_ALL))
        else {
            return vec![];
        };
        let mut result: Vec<(String, String, IKsControl)> = Vec::new();
        for i in 0..collection.GetCount().unwrap_or(0).min(256) {
            let Ok(endpoint) = collection.Item(i) else { continue };
            let Some((filter, control)) = bluetooth_filter(&devices, &endpoint) else { continue };
            let Some(address) = address_in_filter(&filter) else { continue };
            if !result.iter().any(|(_, f, _)| *f == filter) {
                result.push((address, filter, control));
            }
        }
        result
    }
}
/// Paired Classic devices from the Bluetooth stack, without any radio inquiry.
fn paired() -> Vec<(String, String, u32, bool)> {
    let params = BLUETOOTH_DEVICE_SEARCH_PARAMS {
        dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_SEARCH_PARAMS>() as u32,
        fReturnAuthenticated: true.into(),
        fReturnRemembered: true.into(),
        fReturnUnknown: false.into(),
        fReturnConnected: true.into(),
        fIssueInquiry: false.into(),
        cTimeoutMultiplier: 0,
        hRadio: Default::default(),
    };
    let mut info = BLUETOOTH_DEVICE_INFO {
        dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32,
        ..Default::default()
    };
    let mut result = Vec::new();
    unsafe {
        // No radio or no paired device: an error here simply means an empty list.
        let Ok(find) = BluetoothFindFirstDevice(&params, &mut info) else {
            return result;
        };
        loop {
            if info.fRemembered.as_bool() || info.fAuthenticated.as_bool() {
                let len = info.szName.iter().position(|c| *c == 0).unwrap_or(info.szName.len());
                result.push((
                    address_key(info.Address.Anonymous.ullLong),
                    String::from_utf16_lossy(&info.szName[..len]),
                    (info.ulClassofDevice >> 8) & 0x1F,
                    info.fConnected.as_bool(),
                ));
            }
            info = BLUETOOTH_DEVICE_INFO {
                dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32,
                ..Default::default()
            };
            if BluetoothFindNextDevice(find, &mut info).is_err() || result.len() >= 64 {
                break;
            }
        }
        let _ = BluetoothFindDeviceClose(find);
    }
    result
}
fn enumerate() -> Vec<BluetoothDevice> {
    let audio: Vec<String> = audio_filters().into_iter().map(|(a, _, _)| a).collect();
    let mut list: Vec<BluetoothDevice> = Vec::new();
    for (id, name, major, connected) in paired() {
        if list.iter().any(|d| d.id == id) {
            continue;
        }
        let can_connect = audio.contains(&id);
        list.push(BluetoothDevice {
            kind: if can_connect { "audio" } else { kind_from_major(major) }.into(),
            name,
            connected,
            can_connect,
            id,
        });
    }
    sort(list)
}

#[tauri::command]
pub async fn bluetooth_devices() -> Result<Vec<BluetoothDevice>, String> {
    tauri::async_runtime::spawn_blocking(|| -> windows::core::Result<Vec<BluetoothDevice>> {
        let _apartment = crate::media::Apartment::new()?;
        Ok(enumerate())
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| format!("Não foi possível listar os dispositivos Bluetooth: {e}"))
}

/// Connects (or disconnects) a paired Bluetooth AUDIO device; others are refused.
#[tauri::command]
pub async fn bluetooth_connect(id: String, connect: bool) -> Result<(), String> {
    let id = id.to_lowercase();
    if !valid_address(&id) {
        return Err("Dispositivo Bluetooth inválido.".into());
    }
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let _apartment = crate::media::Apartment::new().map_err(|e| e.to_string())?;
        let filters: Vec<_> = audio_filters()
            .into_iter()
            .filter(|(address, _, _)| *address == id)
            .collect();
        if filters.is_empty() {
            return Err("Este dispositivo não é de áudio ou não está disponível. Conecte-o pelas configurações do Windows.".into());
        }
        let property = KSIDENTIFIER {
            Anonymous: KSIDENTIFIER_0 {
                Anonymous: KSIDENTIFIER_0_0 {
                    Set: KSPROPSETID_BtAudio,
                    Id: if connect { KSPROPERTY_ONESHOT_RECONNECT.0 } else { KSPROPERTY_ONESHOT_DISCONNECT.0 } as u32,
                    Flags: KSPROPERTY_TYPE_GET,
                },
            },
        };
        let mut accepted = false;
        let mut last_error = String::new();
        for (_, _, control) in &filters {
            let mut returned = 0u32;
            match unsafe {
                control.KsProperty(
                    &property,
                    std::mem::size_of::<KSIDENTIFIER>() as u32,
                    std::ptr::null_mut(),
                    0,
                    &mut returned,
                )
            } {
                Ok(()) => accepted = true,
                Err(e) => last_error = e.to_string(),
            }
        }
        if accepted {
            Ok(())
        } else {
            Err(format!(
                "O Windows não aceitou {} o dispositivo: {last_error}",
                if connect { "conectar" } else { "desconectar" }
            ))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    fn device(id: &str, name: &str, connected: bool) -> BluetoothDevice {
        BluetoothDevice {
            id: id.into(),
            name: name.into(),
            kind: "other".into(),
            connected,
            can_connect: false,
        }
    }
    #[test]
    fn connected_devices_come_first_then_by_name() {
        let list = sort(vec![
            device("000000000003", "Teclado", false),
            device("000000000002", "fone", false),
            device("000000000001", "Controle", true),
        ]);
        let names: Vec<_> = list.iter().map(|d| d.name.as_str()).collect();
        assert_eq!(names, ["Controle", "fone", "Teclado"]);
    }
    #[test]
    fn class_of_device_maps_to_coarse_kinds() {
        assert_eq!(kind_from_major(4), "audio");
        assert_eq!(kind_from_major(5), "input");
        assert_eq!(kind_from_major(31), "other");
    }
    #[test]
    fn addresses_are_the_only_accepted_targets_and_match_audio_filters() {
        assert_eq!(address_key(0xE0AA_9605_B3F8), "e0aa9605b3f8");
        assert!(valid_address(&address_key(0x0000_0000_0001)));
        for bad in ["", "e0aa9605b3f", "e0aa9605b3f8a", "e0aa9605b3fg", "{e0aa9605b3f8}"] {
            assert!(!valid_address(bad), "{bad}");
        }
        let filter = r"{2}.\\?\bthhfenum#{0000111e-0000-1000-8000-00805f9b34fb}_vid&0002000a_pid&0001#8&2c5ad6c7&0&E0AA9605B3F8_C00000000#{6994ad04-93ef-11d0-a3cc-00a0c9223196}\waveout";
        assert_eq!(address_in_filter(filter).as_deref(), Some("e0aa9605b3f8"));
        assert_eq!(address_in_filter(r"{2}.\\?\hdaudio#func_01&ven_10de#5&1&0&0001#{x}\topo00"), None);
    }
    #[test]
    #[ignore = "Diagnostic, read-only: prints audio endpoints and their topology"]
    fn native_audio_filters_diagnostic() {
        let _apartment = crate::media::Apartment::new().unwrap();
        for (address, filter, _) in audio_filters() {
            println!("{address} | {filter}");
        }
    }
    #[test]
    #[ignore = "Reads this computer's paired Bluetooth devices (read-only); run manually"]
    fn native_lists_paired_devices_read_only() {
        let _apartment = crate::media::Apartment::new().unwrap();
        let start = std::time::Instant::now();
        let list = enumerate();
        let elapsed = start.elapsed();
        for d in &list {
            assert!(valid_address(&d.id), "{}", d.id);
            println!("{} | {} | conectado={} | áudio={}", d.name, d.kind, d.connected, d.can_connect);
        }
        println!("listagem em {elapsed:?}");
        assert!(elapsed < std::time::Duration::from_secs(3), "listing must be fast");
    }
}
