//! Enumerate Core Audio render endpoints; switch only playback roles, never microphones.
use serde::Serialize;
use std::{ffi::c_void, sync::Mutex, time::Duration};
use windows::{
    core::{IUnknown, IUnknown_Vtbl, Interface, GUID, HRESULT, PCWSTR, PWSTR},
    Win32::{
        Foundation::PROPERTYKEY,
        Media::Audio::{
            eConsole, eMultimedia, eRender, ERole, IMMDevice, IMMDeviceEnumerator, IMMEndpoint,
            MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
        },
        System::Com::{
            CoCreateInstance, CoTaskMemFree,
            StructuredStorage::{PropVariantClear, PropVariantToStringAlloc},
            CLSCTX_ALL, STGM_READ,
        },
    },
};

// Windows' internal PolicyConfig COM contract, also used by EarTrumpet/AudioDeviceCmdlets.
// No registry writes, downloaded utility, elevation or per-app routing overrides.
windows::core::define_interface!(
    PolicyConfig,
    PolicyConfigVtbl,
    0xf8679f50_850a_41cf_9c72_430f290290c8
);
windows::core::interface_hierarchy!(PolicyConfig, IUnknown);
#[repr(C)]
pub struct PolicyConfigVtbl {
    base: IUnknown_Vtbl,
    unused_before_set_default: [usize; 10],
    set_default: unsafe extern "system" fn(*mut c_void, PCWSTR, ERole) -> HRESULT,
}
const CLIENT: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);
const FRIENDLY_NAME: PROPERTYKEY = PROPERTYKEY {
    fmtid: GUID::from_u128(0xa45c254e_df1c_4efd_8020_67d146a850e0),
    pid: 14,
};
const ROLES: [ERole; 2] = [eConsole, eMultimedia];
static SWITCH: Mutex<()> = Mutex::new(());

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Output {
    id: String,
    name: String,
    is_default: bool,
}
unsafe fn take_string(value: PWSTR) -> windows::core::Result<String> {
    let result = value.to_string();
    CoTaskMemFree(Some(value.0.cast()));
    Ok(result?)
}
unsafe fn device_id(device: &IMMDevice) -> windows::core::Result<String> {
    take_string(device.GetId()?)
}
unsafe fn default_id(devices: &IMMDeviceEnumerator, role: ERole) -> Option<String> {
    devices
        .GetDefaultAudioEndpoint(eRender, role)
        .and_then(|d| device_id(&d))
        .ok()
}
unsafe fn name(device: &IMMDevice) -> windows::core::Result<String> {
    let props = device.OpenPropertyStore(STGM_READ)?;
    let mut value = props.GetValue(&FRIENDLY_NAME)?;
    let result = PropVariantToStringAlloc(&value).and_then(|s| take_string(s));
    let _ = PropVariantClear(&mut value);
    result
}
unsafe fn list(devices: &IMMDeviceEnumerator) -> windows::core::Result<Vec<Output>> {
    let defaults = ROLES.map(|role| default_id(devices, role));
    let collection = devices.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
    let mut result = Vec::new();
    for i in 0..collection.GetCount()?.min(256) {
        let Ok(device) = collection.Item(i) else {
            continue;
        };
        let Ok(id) = device_id(&device) else {
            continue;
        };
        let name = name(&device)
            .ok()
            .filter(|n| !n.trim().is_empty())
            .unwrap_or_else(|| "Dispositivo de áudio".into());
        result.push(Output {
            is_default: defaults.iter().all(|v| v.as_ref() == Some(&id)),
            id,
            name,
        });
    }
    // Alphabetical only: choosing an output must not move it to the top of the list.
    result.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then_with(|| a.id.cmp(&b.id))
    });
    Ok(result)
}
fn validate_id(id: &str) -> Result<(), String> {
    if id.is_empty() || id.len() > 4096 || id.chars().any(char::is_control) {
        return Err("Dispositivo de áudio inválido.".into());
    }
    Ok(())
}
unsafe fn set_role(policy: &PolicyConfig, id: &str, role: ERole) -> windows::core::Result<()> {
    let wide: Vec<u16> = id.encode_utf16().chain(Some(0)).collect();
    (policy.vtable().set_default)(policy.as_raw(), PCWSTR(wide.as_ptr()), role).ok()
}
fn switch(id: &str) -> Result<Vec<Output>, String> {
    validate_id(id)?;
    let _gate = SWITCH
        .try_lock()
        .map_err(|_| "Aguarde a troca de saída terminar.")?;
    let _apartment = crate::media::Apartment::new().map_err(|e| e.to_string())?;
    unsafe {
        let devices: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
        let wide: Vec<u16> = id.encode_utf16().chain(Some(0)).collect();
        let device = devices
            .GetDevice(PCWSTR(wide.as_ptr()))
            .map_err(|_| "Esta saída não está mais disponível. Atualize a lista.")?;
        let endpoint: IMMEndpoint = device.cast().map_err(|e| e.to_string())?;
        if endpoint.GetDataFlow().ok() != Some(eRender)
            || device.GetState().ok() != Some(DEVICE_STATE_ACTIVE)
        {
            return Err("Escolha uma saída de áudio conectada e habilitada.".into());
        }
        let previous = ROLES.map(|role| default_id(&devices, role));
        if previous.iter().all(|v| v.as_deref() == Some(id)) {
            return list(&devices).map_err(|e| e.to_string());
        }
        let policy: PolicyConfig = CoCreateInstance(&CLIENT, None, CLSCTX_ALL).map_err(|_| {
            "Esta versão do Windows não disponibilizou a troca direta. Use Abrir no Windows."
        })?;
        let operation = (|| -> Result<Vec<Output>, String> {
            for role in ROLES {
                set_role(&policy, id, role)
                    .map_err(|e| format!("O Windows recusou a troca de saída: {e}"))?;
            }
            for _ in 0..12 {
                if ROLES
                    .iter()
                    .all(|r| default_id(&devices, *r).as_deref() == Some(id))
                {
                    return list(&devices).map_err(|e| e.to_string());
                }
                std::thread::sleep(Duration::from_millis(75));
            }
            Err(
                "O Windows não confirmou a troca de saída. Atualize a lista e tente novamente."
                    .into(),
            )
        })();
        if operation.is_err() {
            // Roll back only roles we changed and that still point at this request.
            for (index, role) in ROLES.into_iter().enumerate() {
                if let Some(before) = &previous[index] {
                    if before != id && default_id(&devices, role).as_deref() == Some(id) {
                        let _ = set_role(&policy, before, role);
                    }
                }
            }
        }
        operation
    }
}
#[tauri::command]
pub async fn audio_outputs() -> Result<Vec<Output>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let _apartment = crate::media::Apartment::new().map_err(|e| e.to_string())?;
        unsafe {
            let devices: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|e| e.to_string())?;
            list(&devices).map_err(|e| format!("Não foi possível listar as saídas de áudio: {e}"))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn audio_output_set(id: String) -> Result<Vec<Output>, String> {
    validate_id(&id)?;
    tauri::async_runtime::spawn_blocking(move || switch(&id))
        .await
        .map_err(|e| e.to_string())?
}
#[cfg(test)]
mod tests {
    #[test]
    fn invalid_output_ids_are_rejected_before_accessing_windows() {
        for id in ["", "a\0b", "a\nb"] {
            assert!(super::validate_id(id).is_err());
        }
        assert!(super::validate_id(&"x".repeat(4097)).is_err());
        assert!(super::validate_id("{0.0.0.00000000}.{test}").is_ok());
    }
    #[test]
    #[ignore = "Native Windows smoke: enumerates hardware and reapplies each unchanged playback default"]
    fn native_policy_contract_keeps_current_routes() {
        let _apartment = crate::media::Apartment::new().unwrap();
        unsafe {
            let devices =
                super::CoCreateInstance(&super::MMDeviceEnumerator, None, super::CLSCTX_ALL)
                    .unwrap();
            let policy = super::CoCreateInstance(&super::CLIENT, None, super::CLSCTX_ALL).unwrap();
            let before = super::ROLES.map(|r| super::default_id(&devices, r));
            assert!(!super::list(&devices).unwrap().is_empty());
            for (role, current) in super::ROLES.into_iter().zip(&before) {
                if let Some(id) = current {
                    super::set_role(&policy, id, role).unwrap();
                }
            }
            assert_eq!(before, super::ROLES.map(|r| super::default_id(&devices, r)));
        }
    }
}
