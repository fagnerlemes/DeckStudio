//! Paired Bluetooth devices: read-only listing with connection state, and
//! connect/disconnect for AUDIO devices only.
//!
//! Windows has no public API to connect or disconnect an arbitrary paired device.
//! For audio (headsets, earbuds, speakers) the Bluetooth audio driver exposes the
//! one-shot reconnect/disconnect property (KSPROPSETID_BtAudio) on its kernel
//! streaming filter; this is the same request the Windows Settings "Connect"
//! button makes. Mice, keyboards, phones and others connect on their own and are
//! sent to Settings > Bluetooth. No pairing, unpairing, registry or driver changes.
use serde::Serialize;
use windows::{
    core::{Interface, GUID, HSTRING, PWSTR},
    Devices::Enumeration::{DeviceInformation, DeviceInformationKind},
    Foundation::{IPropertyValue, PropertyType},
    Win32::{
        Foundation::PROPERTYKEY,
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
        System::Com::{
            CoCreateInstance, CoTaskMemFree,
            StructuredStorage::{PropVariantClear, PropVariantToGUID},
            CLSCTX_ALL, STGM_READ,
        },
    },
};

const CLASSIC: &str = "{e0cbf06c-cd8b-4647-bb8a-263b43f0f974}";
const LOW_ENERGY: &str = "{bb7bb05e-5972-42b5-94fc-76eaa7084d49}";
const IS_CONNECTED: &str = "System.Devices.Aep.IsConnected";
const CONTAINER: &str = "System.Devices.Aep.ContainerId";
const MAJOR_CLASS: &str = "System.Devices.Aep.Bluetooth.Cod.Major";
const DEVICE_CONTAINER: PROPERTYKEY = PROPERTYKEY {
    fmtid: GUID::from_u128(0x8c7ed206_3f8a_4827_b3ab_ae9e1faefc6c),
    pid: 2,
};

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BluetoothDevice {
    /// Device container id (a GUID): stable across the Classic and LE entries.
    id: String,
    name: String,
    /// "audio", "input", "phone", "computer" or "other".
    kind: String,
    connected: bool,
    /// Connect/disconnect is offered only when a Bluetooth audio endpoint was found.
    can_connect: bool,
}

fn property(info: &DeviceInformation, key: &str) -> Option<IPropertyValue> {
    info.Properties()
        .ok()?
        .Lookup(&HSTRING::from(key))
        .ok()?
        .cast::<IPropertyValue>()
        .ok()
}
fn number(value: &IPropertyValue) -> Option<u32> {
    match value.Type().ok()? {
        PropertyType::UInt8 => value.GetUInt8().ok().map(u32::from),
        PropertyType::UInt16 => value.GetUInt16().ok().map(u32::from),
        PropertyType::UInt32 => value.GetUInt32().ok(),
        PropertyType::Int32 => value.GetInt32().ok().map(|v| v as u32),
        _ => None,
    }
}
/// "{xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx}", lowercase, whatever GUID's Debug prints.
fn guid_key(guid: GUID) -> String {
    format!("{{{}}}", format!("{guid:?}").trim_matches(['{', '}']).to_lowercase())
}
/// Bluetooth Class of Device major class → a coarse kind for the icon.
fn kind_from_major(major: Option<u32>) -> &'static str {
    match major {
        Some(1) => "computer",
        Some(2) => "phone",
        Some(4) => "audio",
        Some(5) => "input",
        _ => "other",
    }
}
/// Merges the Classic and LE entries of the same device (same container).
fn merge(entries: Vec<BluetoothDevice>) -> Vec<BluetoothDevice> {
    let mut result: Vec<BluetoothDevice> = Vec::new();
    for entry in entries {
        match result.iter_mut().find(|d| d.id == entry.id) {
            Some(existing) => {
                existing.connected |= entry.connected;
                existing.can_connect |= entry.can_connect;
                if existing.kind == "other" {
                    existing.kind = entry.kind;
                }
                if existing.name.trim().is_empty() {
                    existing.name = entry.name;
                }
            }
            None => result.push(entry),
        }
    }
    result.sort_by(|a, b| {
        b.connected
            .cmp(&a.connected)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    result
}

unsafe fn take(value: PWSTR) -> Option<String> {
    let text = value.to_string().ok();
    CoTaskMemFree(Some(value.0.cast()));
    text
}
unsafe fn container_of(device: &IMMDevice) -> Option<String> {
    let store = device.OpenPropertyStore(STGM_READ).ok()?;
    let mut value = store.GetValue(&DEVICE_CONTAINER).ok()?;
    let guid = PropVariantToGUID(&value).ok();
    let _ = PropVariantClear(&mut value);
    guid.map(guid_key)
}
/// The kernel streaming filter of an endpoint, when that filter is a Bluetooth audio one.
unsafe fn bluetooth_filter(devices: &IMMDeviceEnumerator, endpoint: &IMMDevice) -> Option<(String, IKsControl)> {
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
/// Bluetooth audio filters grouped by device container.
fn audio_filters() -> Vec<(String, String, IKsControl)> {
    unsafe {
        let Ok(devices) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) else {
            return vec![];
        };
        let Ok(collection) = devices.EnumAudioEndpoints(eAll, DEVICE_STATE(DEVICE_STATEMASK_ALL)) else {
            return vec![];
        };
        let mut result: Vec<(String, String, IKsControl)> = Vec::new();
        for i in 0..collection.GetCount().unwrap_or(0).min(256) {
            let Ok(endpoint) = collection.Item(i) else { continue };
            let Some(container) = container_of(&endpoint) else { continue };
            let Some((filter, control)) = bluetooth_filter(&devices, &endpoint) else { continue };
            if !result.iter().any(|(_, f, _)| *f == filter) {
                result.push((container, filter, control));
            }
        }
        result
    }
}

fn enumerate() -> windows::core::Result<Vec<BluetoothDevice>> {
    let aqs = format!(
        "(System.Devices.Aep.ProtocolId:=\"{CLASSIC}\" OR System.Devices.Aep.ProtocolId:=\"{LOW_ENERGY}\") AND System.Devices.Aep.IsPaired:=System.StructuredQueryType.Boolean#True"
    );
    let properties: Vec<HSTRING> = [IS_CONNECTED, CONTAINER, MAJOR_CLASS]
        .into_iter()
        .map(HSTRING::from)
        .collect();
    let found = DeviceInformation::FindAllAsyncWithKindAqsFilterAndAdditionalProperties(
        &HSTRING::from(aqs),
        &windows_collections::IIterable::<HSTRING>::from(properties),
        DeviceInformationKind::AssociationEndpoint,
    )?
    .join()?;
    let audio: Vec<String> = audio_filters().into_iter().map(|(c, _, _)| c).collect();
    let mut entries = Vec::new();
    for info in found {
        let Some(container) = property(&info, CONTAINER)
            .and_then(|v| v.GetGuid().ok())
            .map(guid_key)
        else {
            continue;
        };
        let can_connect = audio.contains(&container);
        let major = property(&info, MAJOR_CLASS).and_then(|v| number(&v));
        entries.push(BluetoothDevice {
            name: info.Name().map(|n| n.to_string()).unwrap_or_default(),
            kind: if can_connect { "audio" } else { kind_from_major(major) }.into(),
            connected: property(&info, IS_CONNECTED)
                .and_then(|v| v.GetBoolean().ok())
                .unwrap_or(false),
            can_connect,
            id: container,
        });
    }
    Ok(merge(entries))
}

#[tauri::command]
pub async fn bluetooth_devices() -> Result<Vec<BluetoothDevice>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let _apartment = crate::media::Apartment::new()?;
        enumerate()
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| format!("Não foi possível listar os dispositivos Bluetooth: {e}"))
}

fn valid_container(id: &str) -> bool {
    id.len() == 38
        && id.starts_with('{')
        && id.ends_with('}')
        && id[1..37]
            .chars()
            .enumerate()
            .all(|(i, c)| if [8, 13, 18, 23].contains(&i) { c == '-' } else { c.is_ascii_hexdigit() })
}

/// Connects (or disconnects) a paired Bluetooth AUDIO device; others are refused.
#[tauri::command]
pub async fn bluetooth_connect(id: String, connect: bool) -> Result<(), String> {
    let id = id.to_lowercase();
    if !valid_container(&id) {
        return Err("Dispositivo Bluetooth inválido.".into());
    }
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let _apartment = crate::media::Apartment::new().map_err(|e| e.to_string())?;
        let filters: Vec<_> = audio_filters()
            .into_iter()
            .filter(|(container, _, _)| *container == id)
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
    fn device(id: &str, name: &str, kind: &str, connected: bool) -> BluetoothDevice {
        BluetoothDevice {
            id: id.into(),
            name: name.into(),
            kind: kind.into(),
            connected,
            can_connect: false,
        }
    }
    #[test]
    fn classic_and_le_entries_of_one_device_merge_and_connected_come_first() {
        let list = merge(vec![
            device("{a}", "Teclado", "other", false),
            device("{b}", "Fone", "audio", false),
            device("{a}", "", "input", true),
        ]);
        assert_eq!(list.len(), 2);
        assert_eq!(list[0], device("{a}", "Teclado", "input", true));
        assert_eq!(list[1].name, "Fone");
    }
    #[test]
    fn class_of_device_maps_to_coarse_kinds() {
        assert_eq!(kind_from_major(Some(4)), "audio");
        assert_eq!(kind_from_major(Some(5)), "input");
        assert_eq!(kind_from_major(None), "other");
    }
    #[test]
    fn only_container_guids_are_accepted_as_targets() {
        assert!(valid_container("{8c7ed206-3f8a-4827-b3ab-ae9e1faefc6c}"));
        // Ids produced by the listing must pass the command's own validation.
        assert!(valid_container(&guid_key(DEVICE_CONTAINER.fmtid)));
        for bad in ["", "{}", "8c7ed206-3f8a-4827-b3ab-ae9e1faefc6c", "{8c7ed206-3f8a-4827-b3ab-ae9e1faefc6g}", "{8c7ed206x3f8a-4827-b3ab-ae9e1faefc6c}"] {
            assert!(!valid_container(bad), "{bad}");
        }
    }
    #[test]
    #[ignore = "Diagnostic, read-only: prints audio endpoints and their topology"]
    fn native_audio_endpoint_diagnostic() {
        let _apartment = crate::media::Apartment::new().unwrap();
        unsafe {
            let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).unwrap();
            let collection = devices.EnumAudioEndpoints(eAll, DEVICE_STATE(DEVICE_STATEMASK_ALL)).unwrap();
            for i in 0..collection.GetCount().unwrap() {
                let endpoint = collection.Item(i).unwrap();
                let state = endpoint.GetState().map(|s| s.0).unwrap_or(0);
                let container = container_of(&endpoint);
                let id = take(endpoint.GetId().unwrap()).unwrap_or_default();
                let topology: windows::core::Result<IDeviceTopology> = endpoint.Activate(CLSCTX_ALL, None);
                let filter = topology.as_ref().ok().and_then(|t| {
                    let c = t.GetConnector(0).map_err(|e| format!("conn {e}")).ok()?;
                    let to = c.GetConnectedTo().map_err(|e| println!("   connectedTo: {e}")).ok()?;
                    let part: IPart = to.cast().ok()?;
                    take(part.GetTopologyObject().ok()?.GetDeviceId().ok()?)
                });
                if id.to_lowercase().contains("bth") || filter.as_deref().unwrap_or("").to_lowercase().contains("bth") || state != 1 {
                    println!("estado={state} container={container:?} topologia={} filtro={filter:?}", topology.is_ok());
                }
            }
        }
    }
    #[test]
    #[ignore = "Reads this computer's paired Bluetooth devices (read-only); run manually"]
    fn native_lists_paired_devices_read_only() {
        let _apartment = crate::media::Apartment::new().unwrap();
        let list = enumerate().unwrap();
        for d in &list {
            assert!(valid_container(&d.id), "{}", d.id);
            println!("{} | {} | conectado={} | áudio={}", d.name, d.kind, d.connected, d.can_connect);
        }
    }
}
