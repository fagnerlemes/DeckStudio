//! Read-only sensor collection. The optional signed driver installer opens only
//! after an explicit UI request and a native confirmation.
use serde::{Deserialize, Serialize};
use std::{
    ffi::{c_void, CStr},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::Duration,
};
use std::{
    io::{BufRead, BufReader, Read, Write},
    os::windows::process::CommandExt,
    process::{Child, ChildStdin, Command, Stdio},
    sync::mpsc::{self, Receiver},
};
use tauri::Manager;
use windows::core::w;
use windows_sys::Win32::{
    Foundation::{FreeLibrary, HMODULE},
    Storage::FileSystem::*,
    System::LibraryLoader::*,
};

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Temperature {
    pub celsius: f64,
    pub source: String,
    pub sensor: String,
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Drive {
    pub id: String,
    pub name: String,
    pub total_bytes: u64,
    pub free_bytes: u64,
}
#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub cpu_temperature: Option<Temperature>,
    pub gpu_temperature: Option<Temperature>,
    pub drives: Vec<Drive>,
    pub sampled_at: u64,
    pub driver_installed: bool,
    pub service_installed: bool,
    pub sensor_status: String,
}
#[derive(Default)]
pub struct Hardware(Mutex<Snapshot>, AtomicBool);
fn valid_temperature(value: f64) -> bool {
    value.is_finite() && (-20.0..=150.0).contains(&value)
}

// Resolve only the NVIDIA driver shipped in the Windows system directory.
// A missing/unsupported driver simply leaves the reading unavailable.
struct Nvml {
    library: HMODULE,
    shutdown: unsafe extern "C" fn() -> u32,
}
impl Drop for Nvml {
    fn drop(&mut self) {
        unsafe {
            (self.shutdown)();
            FreeLibrary(self.library);
        }
    }
}
fn nvidia() -> Option<Temperature> {
    unsafe {
        let library = LoadLibraryExW(
            w!("nvml.dll").as_ptr(),
            std::ptr::null_mut(),
            LOAD_LIBRARY_SEARCH_SYSTEM32,
        );
        if library.is_null() {
            return None;
        }
        let symbols = [
            b"nvmlInit_v2\0".as_slice(),
            b"nvmlShutdown\0",
            b"nvmlDeviceGetCount_v2\0",
            b"nvmlDeviceGetHandleByIndex_v2\0",
            b"nvmlDeviceGetTemperature\0",
            b"nvmlDeviceGetName\0",
        ]
        .map(|name| GetProcAddress(library, name.as_ptr()));
        if symbols.iter().any(Option::is_none) {
            FreeLibrary(library);
            return None;
        }
        let init: unsafe extern "C" fn() -> u32 = std::mem::transmute(symbols[0].unwrap());
        let shutdown: unsafe extern "C" fn() -> u32 = std::mem::transmute(symbols[1].unwrap());
        if init() != 0 {
            FreeLibrary(library);
            return None;
        }
        let _guard = Nvml { library, shutdown };
        let count: unsafe extern "C" fn(*mut u32) -> u32 = std::mem::transmute(symbols[2].unwrap());
        let handle: unsafe extern "C" fn(u32, *mut *mut c_void) -> u32 =
            std::mem::transmute(symbols[3].unwrap());
        let temperature: unsafe extern "C" fn(*mut c_void, u32, *mut u32) -> u32 =
            std::mem::transmute(symbols[4].unwrap());
        let name: unsafe extern "C" fn(*mut c_void, *mut i8, u32) -> u32 =
            std::mem::transmute(symbols[5].unwrap());
        let mut devices = 0;
        if count(&mut devices) != 0 {
            return None;
        }
        let mut readings = Vec::new();
        for index in 0..devices.min(32) {
            let mut device = std::ptr::null_mut();
            let mut degrees = 0;
            if handle(index, &mut device) != 0
                || temperature(device, 0, &mut degrees) != 0
                || !valid_temperature(degrees as f64)
            {
                continue;
            }
            let mut text = [0i8; 128];
            let sensor = if name(device, text.as_mut_ptr(), text.len() as u32) == 0 {
                text[127] = 0;
                CStr::from_ptr(text.as_ptr()).to_string_lossy().into_owned()
            } else {
                format!("GPU NVIDIA {}", index + 1)
            };
            readings.push(Temperature {
                celsius: degrees as f64,
                source: "Driver NVIDIA · NVML".into(),
                sensor,
            });
        }
        readings
            .into_iter()
            .max_by(|a, b| a.celsius.total_cmp(&b.celsius))
    }
}

#[derive(Debug, Deserialize)]
struct Sensor {
    id: String,
    name: String,
    value: f64,
}
fn select_sensor(sensors: &[Sensor], cpu: bool) -> Option<Temperature> {
    let matching = sensors
        .iter()
        .filter(|s| {
            let id = s.id.to_ascii_lowercase();
            !s.name.to_ascii_lowercase().contains("distance")
                && valid_temperature(s.value)
                && if cpu {
                    id.starts_with("/intelcpu/")
                        || id.starts_with("/amdcpu/")
                        || id.starts_with("/cpu-intel/")
                        || id.starts_with("/cpu-amd/")
                } else {
                    id.starts_with("/nvidiagpu/")
                        || id.starts_with("/atigpu/")
                        || id.starts_with("/amdgpu/")
                        || id.starts_with("/intelgpu/")
                        || id.starts_with("/gpu-nvidia/")
                        || id.starts_with("/gpu-amd/")
                        || id.starts_with("/gpu-intel/")
                }
        })
        .collect::<Vec<_>>();
    // Prefer package/Tctl over individual cores, and GPU core over memory/hotspot.
    let preferred = matching
        .iter()
        .copied()
        .filter(|s| {
            let name = s.name.to_ascii_lowercase();
            if cpu {
                name.contains("package") || name.contains("tctl") || name.contains("tdie")
            } else {
                name == "gpu core"
            }
        })
        .collect::<Vec<_>>();
    let pool = if preferred.is_empty() {
        &matching
    } else {
        &preferred
    };
    pool.iter()
        .max_by(|a, b| a.value.total_cmp(&b.value))
        .map(|s| Temperature {
            celsius: s.value,
            source: "Leitor integrado · Libre Hardware Monitor".into(),
            sensor: s.name.clone(),
        })
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SensorSample {
    sensors: Vec<Sensor>,
    driver_installed: bool,
    #[serde(default)]
    service_installed: bool,
    error: Option<String>,
}
struct Reader {
    child: Child,
    input: ChildStdin,
    output: Receiver<String>,
}
impl Reader {
    fn new(app: &tauri::AppHandle, elevated: bool) -> Option<Self> {
        let exe = app
            .path()
            .resource_dir()
            .ok()?
            .join("sensors-1.0.1/DeckSensors.exe");
        let mut child = Command::new(exe)
            .args(if elevated {
                vec!["--request-admin"]
            } else {
                vec![]
            })
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .creation_flags(0x08000000)
            .spawn()
            .ok()?;
        let input = child.stdin.take()?;
        let output = child.stdout.take()?;
        let (tx, rx) = mpsc::sync_channel(2);
        std::thread::spawn(move || {
            let mut output = BufReader::new(output);
            loop {
                let mut line = String::new();
                // A corrupt helper must not grow memory without bound.
                match output.by_ref().take(65537).read_line(&mut line) {
                    Ok(0) | Err(_) => break,
                    _ if line.len() > 65536 => break,
                    _ => {
                        if tx.send(line).is_err() {
                            break;
                        }
                    }
                }
            }
        });
        Some(Self {
            child,
            input,
            output: rx,
        })
    }
    fn sample(&mut self) -> Option<SensorSample> {
        self.input.write_all(b"sample\n").ok()?;
        self.input.flush().ok()?;
        serde_json::from_str(&self.output.recv_timeout(Duration::from_secs(90)).ok()?).ok()
    }
}
impl Drop for Reader {
    fn drop(&mut self) {
        // Ask the child to close its hardware handles before using forced termination.
        let _ = self.input.write_all(b"close\n");
        let _ = self.input.flush();
        for _ in 0..20 {
            if self.child.try_wait().ok().flatten().is_some() {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
fn drives() -> Vec<Drive> {
    let mut result = Vec::new();
    unsafe {
        let mask = GetLogicalDrives();
        for index in 0..26 {
            if mask & (1 << index) == 0 {
                continue;
            }
            let id = format!("{}:\\", (b'A' + index) as char);
            let path = id.encode_utf16().chain(Some(0)).collect::<Vec<_>>();
            // Never probe mapped network drives, optical drives or unknown media.
            if ![3, 2].contains(&GetDriveTypeW(path.as_ptr())) {
                continue;
            }
            let (mut available, mut total, mut free) = (0, 0, 0);
            if GetDiskFreeSpaceExW(path.as_ptr(), &mut available, &mut total, &mut free) == 0
                || total == 0
            {
                continue;
            }
            let mut label = [0u16; 261];
            GetVolumeInformationW(
                path.as_ptr(),
                label.as_mut_ptr(),
                label.len() as u32,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                0,
            );
            let name = String::from_utf16_lossy(
                &label[..label.iter().position(|x| *x == 0).unwrap_or(label.len())],
            );
            result.push(Drive {
                id,
                name,
                total_bytes: total,
                free_bytes: free.min(total),
            });
        }
    }
    result
}
pub fn start(app: tauri::AppHandle) {
    app.manage(Hardware::default());
    std::thread::spawn(move || {
        let mut reader: Option<Reader> = None;
        loop {
            std::thread::sleep(Duration::from_secs(5));
            let Some(window) = app.get_window("main") else {
                break;
            };
            let visible =
                window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false);
            let kinds = app
                .state::<crate::AppState>()
                .0
                .lock()
                .ok()
                .and_then(|s| s.as_ref().ok().and_then(|s| s.config.clone()))
                .map(|c| {
                    c.profiles
                        .iter()
                        .find(|p| p.id == c.active_profile_id)
                        .and_then(|p| p.pages.iter().find(|pg| pg.id == p.active_page_id))
                        .map(|pg| pg.widgets.iter().map(|w| w.kind).collect::<Vec<_>>())
                        .unwrap_or_default()
                })
                .unwrap_or_default();
            use crate::model::WidgetKind;
            if !visible {
                continue;
            } // Keep the last reading while collection is paused.
            let mut snapshot = Snapshot::default();
            if visible {
                let cpu = kinds.contains(&WidgetKind::Cpu);
                let gpu = kinds.contains(&WidgetKind::Gpu);
                if gpu {
                    snapshot.gpu_temperature = nvidia();
                }
                if cpu || (gpu && snapshot.gpu_temperature.is_none()) {
                    let elevated = app.state::<Hardware>().1.swap(false, Ordering::SeqCst);
                    if elevated {
                        reader = None;
                    }
                    if reader.is_none() {
                        reader = Reader::new(&app, elevated);
                    }
                    if let Some(sample) = reader.as_mut().and_then(Reader::sample) {
                        snapshot.driver_installed = sample.driver_installed;
                        snapshot.service_installed = sample.service_installed;
                        if !sample.driver_installed {
                            reader = None;
                        }
                        snapshot.sensor_status = sample.error.unwrap_or_default();
                        if cpu {
                            snapshot.cpu_temperature = select_sensor(&sample.sensors, true);
                        }
                        if gpu && snapshot.gpu_temperature.is_none() {
                            snapshot.gpu_temperature = select_sensor(&sample.sensors, false);
                        }
                    } else {
                        snapshot.sensor_status = "Leitor integrado indisponível".into();
                        reader = None;
                    }
                } else {
                    reader = None;
                }
                if kinds.contains(&WidgetKind::Storage) {
                    snapshot.drives = drives();
                }
                snapshot.sampled_at = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_millis() as u64;
            }
            // Retain an authorized idle reader while in the tray; no samples
            // are requested until the panel is visible again.
            if let Ok(mut state) = app.state::<Hardware>().0.lock() {
                *state = snapshot;
            }
        }
    });
}
#[tauri::command]
pub fn hardware_snapshot(state: tauri::State<Hardware>) -> Result<Snapshot, String> {
    state.0.lock().map(|s| s.clone()).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn install_sensor_driver(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<bool, String> {
    // The synchronous native dialog dispatches back to the Windows event loop.
    // Waiting for it on that same thread deadlocks before the installer opens.
    tauri::async_runtime::spawn_blocking(move || open_sensor_installer(app, window))
        .await
        .map_err(|e| e.to_string())?
}

fn open_sensor_installer(app: tauri::AppHandle, window: tauri::Window) -> Result<bool, String> {
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
    let confirmed = app.dialog().message("Para ler a temperatura da CPU, o leitor integrado usa o driver PawnIO. O instalador oficial incluído será aberto e poderá pedir autorização de administrador. Não é necessário instalar ou manter aberto o Libre Hardware Monitor. Depois da instalação, use Autorizar leitura no widget, caso a CPU ainda não apareça.").title("Ativar sensores de temperatura").kind(MessageDialogKind::Info).parent(&window).buttons(MessageDialogButtons::OkCancelCustom("Abrir instalador do driver".into(), "Cancelar".into())).blocking_show();
    if !confirmed {
        return Ok(false);
    }
    let path = app
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join("sensors-1.0.1/PawnIO_setup.exe");
    if !path.is_file() {
        return Err(
            "O driver não está neste pacote. Reinstale a versão completa do Deck Studio.".into(),
        );
    }
    #[cfg(debug_assertions)]
    if std::env::var_os("DECK_STUDIO_TEST_SENSOR_INSTALLER").is_some() {
        if let Some(dir) = std::env::var_os("DECK_STUDIO_TEST_DATA_DIR") {
            // Native tests exercise the real dialog without installing a driver.
            std::fs::write(
                std::path::PathBuf::from(dir).join("sensor-installer-requested.txt"),
                b"confirmed",
            )
            .map_err(|e| e.to_string())?;
            return Ok(true);
        }
    }
    crate::actions::shell_open(&path.to_string_lossy())?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn temperatures_require_valid_cpu_sensor_and_prefer_package() {
        let sensors = vec![
            Sensor {
                id: "/mainboard/temperature/0".into(),
                name: "CPU".into(),
                value: 88.,
            },
            Sensor {
                id: "/intelcpu/0/temperature/0".into(),
                name: "Core 1".into(),
                value: 80.,
            },
            Sensor {
                id: "/intelcpu/0/temperature/1".into(),
                name: "CPU Package".into(),
                value: 65.,
            },
        ];
        assert_eq!(select_sensor(&sensors, true).unwrap().celsius, 65.);
        assert!(select_sensor(&sensors[..1], true).is_none());
        assert!(select_sensor(&[], false).is_none());
        assert!(!valid_temperature(f64::NAN));
        assert!(!valid_temperature(999.));
    }
    #[test]
    fn amd_cpu_and_gpu_are_supported_without_nvml() {
        let sensors = vec![
            Sensor {
                id: "/amdcpu/0/temperature/0".into(),
                name: "Core (Tctl/Tdie)".into(),
                value: 57.0,
            },
            Sensor {
                id: "/atigpu/0/temperature/0".into(),
                name: "GPU Core".into(),
                value: 48.0,
            },
            Sensor {
                id: "/atigpu/0/temperature/1".into(),
                name: "GPU Hot Spot".into(),
                value: 72.0,
            },
        ];
        assert_eq!(select_sensor(&sensors, true).unwrap().celsius, 57.0);
        assert_eq!(select_sensor(&sensors, false).unwrap().celsius, 48.0);
        for id in [
            "/amdgpu/0/temperature/0",
            "/gpu-amd/0/temperature/0",
            "/nvidiagpu/0/temperature/0",
        ] {
            assert_eq!(
                select_sensor(
                    &[Sensor {
                        id: id.into(),
                        name: "GPU Core".into(),
                        value: 45.0
                    }],
                    false
                )
                .unwrap()
                .celsius,
                45.0
            );
        }
    }
}

#[tauri::command]
pub fn authorize_sensor_access(state: tauri::State<Hardware>) {
    state.1.store(true, Ordering::SeqCst);
}
