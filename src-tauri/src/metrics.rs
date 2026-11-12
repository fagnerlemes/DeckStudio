use serde::Serialize;
use std::{collections::HashMap, sync::Mutex, time::Duration};
use tauri::Manager;
use windows::{
    core::w,
    Win32::{
        Foundation::FILETIME,
        System::{
            Performance::*,
            SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX},
            Threading::GetSystemTimes,
        },
    },
};

#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub connection: Option<crate::network::Connection>,
    pub download_bps: Option<f64>,
    pub upload_bps: Option<f64>,
    pub latency_ms: Option<u32>,
    pub cpu: Option<f64>,
    pub gpu: Option<f64>,
    pub ram: Option<f64>,
    pub used_gb: Option<f64>,
    pub total_gb: Option<f64>,
    pub sampled_at: u64,
}
#[derive(Default)]
pub struct Metrics(pub Mutex<Snapshot>);
fn ticks(f: FILETIME) -> u64 {
    ((f.dwHighDateTime as u64) << 32) | f.dwLowDateTime as u64
}
fn times() -> Option<(u64, u64)> {
    let (mut idle, mut kernel, mut user) = (
        FILETIME::default(),
        FILETIME::default(),
        FILETIME::default(),
    );
    unsafe {
        GetSystemTimes(Some(&mut idle), Some(&mut kernel), Some(&mut user)).ok()?;
    }
    Some((ticks(idle), ticks(kernel) + ticks(user)))
}
fn cpu_delta(before: (u64, u64), after: (u64, u64)) -> Option<f64> {
    let total = after.1.checked_sub(before.1)?;
    let idle = after.0.checked_sub(before.0)?;
    (total > 0).then(|| (100.0 * (1.0 - idle as f64 / total as f64)).clamp(0.0, 100.0))
}
struct Gpu {
    query: PDH_HQUERY,
    counter: PDH_HCOUNTER,
}
impl Gpu {
    fn new() -> Option<Self> {
        let (mut query, mut counter) = (PDH_HQUERY::default(), PDH_HCOUNTER::default());
        unsafe {
            if PdhOpenQueryW(None, 0, &mut query) != 0 {
                return None;
            }
            if PdhAddEnglishCounterW(
                query,
                w!("\\GPU Engine(*)\\Utilization Percentage"),
                0,
                &mut counter,
            ) != 0
            {
                PdhCloseQuery(query);
                return None;
            }
            PdhCollectQueryData(query);
        }
        Some(Self { query, counter })
    }
    fn sample(&self) -> Option<f64> {
        unsafe {
            if PdhCollectQueryData(self.query) != 0 {
                return None;
            }
            let (mut bytes, mut count) = (0, 0);
            // PDH_FMT_NOCAP100 (pdh.h): retain process contributions before aggregation.
            let format = PDH_FMT(PDH_FMT_DOUBLE.0 | 0x8000);
            let status =
                PdhGetFormattedCounterArrayW(self.counter, format, &mut bytes, &mut count, None);
            if status != PDH_MORE_DATA || bytes == 0 || bytes > 16 * 1024 * 1024 {
                return None;
            }
            // u64 storage gives the alignment required by the PDH structs and trailing UTF-16 names.
            let mut buffer = vec![0u64; (bytes as usize).div_ceil(8)];
            let ptr = buffer.as_mut_ptr().cast::<PDH_FMT_COUNTERVALUE_ITEM_W>();
            if PdhGetFormattedCounterArrayW(self.counter, format, &mut bytes, &mut count, Some(ptr))
                != 0
            {
                return None;
            }
            if count as usize * std::mem::size_of::<PDH_FMT_COUNTERVALUE_ITEM_W>()
                > buffer.len() * 8
            {
                return None;
            }
            let mut engines: HashMap<String, f64> = HashMap::new();
            for item in std::slice::from_raw_parts(ptr, count as usize) {
                if ![PDH_CSTATUS_VALID_DATA, PDH_CSTATUS_NEW_DATA].contains(&item.FmtValue.CStatus)
                {
                    continue;
                }
                let name = item.szName.to_string().ok()?;
                let value = item.FmtValue.Anonymous.doubleValue;
                if !value.is_finite() {
                    continue;
                }
                // Aggregate processes on the SAME adapter/engine, then take the busiest engine.
                if let Some((_, engine)) = name.split_once("_luid_") {
                    *engines.entry(engine.into()).or_default() += value.max(0.0);
                }
            }
            engines
                .values()
                .copied()
                .reduce(f64::max)
                .map(|v| v.clamp(0.0, 100.0))
        }
    }
}
impl Drop for Gpu {
    fn drop(&mut self) {
        unsafe {
            PdhCloseQuery(self.query);
        }
    }
}

pub fn start(app: tauri::AppHandle) {
    app.manage(Metrics::default());
    std::thread::spawn(move || {
        let mut previous = None;
        let mut gpu = None;
        let mut gpu_attempted = false;
        let mut network = crate::network::Network::default();
        let mut resuming = false;
        loop {
            std::thread::sleep(Duration::from_secs(2));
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
            let active = visible
                && kinds.iter().any(|k| {
                    matches!(
                        k,
                        WidgetKind::Cpu | WidgetKind::Gpu | WidgetKind::Ram | WidgetKind::Network
                    )
                });
            if !active {
                previous = None;
                gpu = None;
                gpu_attempted = false;
                network = crate::network::Network::default();
                resuming = true; // Pause counters, but preserve the last published reading.
                continue;
            }
            let current = times();
            let cpu = previous.zip(current).and_then(|(a, b)| cpu_delta(a, b));
            previous = current;
            let mut memory = MEMORYSTATUSEX {
                dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
                ..Default::default()
            };
            let memory_ok =
                unsafe { GlobalMemoryStatusEx(&mut memory).is_ok() } && memory.ullTotalPhys > 0;
            let gpu_value = if !kinds.contains(&WidgetKind::Gpu) {
                gpu = None;
                gpu_attempted = false;
                None
            } else if !gpu_attempted {
                gpu = Gpu::new();
                gpu_attempted = true;
                None
            } else {
                gpu.as_ref().and_then(Gpu::sample)
            };
            let rates = if kinds.contains(&WidgetKind::Network) {
                network.sample()
            } else {
                network = crate::network::Network::default();
                None
            };
            let mut snapshot = Snapshot {
                connection: network.connection,
                download_bps: rates.map(|r| r.0),
                upload_bps: rates.map(|r| r.1),
                latency_ms: network.latency_ms,
                cpu,
                gpu: gpu_value,
                ram: memory_ok.then(|| {
                    100.0 * (1.0 - memory.ullAvailPhys as f64 / memory.ullTotalPhys as f64)
                }),
                used_gb: memory_ok
                    .then(|| (memory.ullTotalPhys - memory.ullAvailPhys) as f64 / 1_073_741_824.0),
                total_gb: memory_ok.then(|| memory.ullTotalPhys as f64 / 1_073_741_824.0),
                sampled_at: std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_millis() as u64,
            };
            if resuming {
                let previous = app.state::<Metrics>().0.lock().unwrap().clone();
                snapshot.cpu = snapshot.cpu.or(previous.cpu);
                snapshot.gpu = snapshot.gpu.or(previous.gpu);
                snapshot.download_bps = snapshot.download_bps.or(previous.download_bps);
                snapshot.upload_bps = snapshot.upload_bps.or(previous.upload_bps);
                snapshot.latency_ms = snapshot.latency_ms.or(previous.latency_ms);
                resuming = false;
            }
            *app.state::<Metrics>().0.lock().unwrap() = snapshot;
        }
    });
}
#[tauri::command]
pub fn metrics_snapshot(state: tauri::State<Metrics>) -> Result<Snapshot, String> {
    state.0.lock().map(|s| s.clone()).map_err(|e| e.to_string())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cpu_uses_kernel_including_idle() {
        assert_eq!(cpu_delta((30, 100), (40, 150)), Some(80.0));
        assert_eq!(cpu_delta((30, 100), (30, 100)), None);
    }
}
