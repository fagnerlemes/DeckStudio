use std::{collections::HashMap, time::Instant};
use windows::Win32::NetworkManagement::{
    IpHelper::{
        FreeMibTable, GetIfTable2, IF_TYPE_ETHERNET_CSMACD, IF_TYPE_IEEE80211, MIB_IF_TABLE2,
    },
    Ndis::IfOperStatusUp,
};

type Counters = HashMap<u64, (u64, u64)>;

#[derive(Clone, Copy, Debug, PartialEq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Connection {
    Wifi,
    Ethernet,
    Mixed,
    Other,
    Disconnected,
}

fn connection(types: impl Iterator<Item = u32>) -> Connection {
    let (mut wifi, mut ethernet, mut other) = (false, false, false);
    for kind in types {
        match kind {
            IF_TYPE_IEEE80211 => wifi = true,
            IF_TYPE_ETHERNET_CSMACD => ethernet = true,
            _ => other = true,
        }
    }
    match (wifi, ethernet, other) {
        (true, true, _) => Connection::Mixed,
        (true, false, _) => Connection::Wifi,
        (false, true, _) => Connection::Ethernet,
        (false, false, true) => Connection::Other,
        _ => Connection::Disconnected,
    }
}

// Count hardware adapters once; VPNs, filters and loopback would duplicate traffic.
fn counters() -> Option<(Counters, Connection)> {
    unsafe {
        let mut table = std::ptr::null_mut();
        GetIfTable2(&mut table).ok().ok()?;
        if table.is_null() {
            return None;
        }
        struct Table(*mut MIB_IF_TABLE2);
        impl Drop for Table {
            fn drop(&mut self) {
                unsafe {
                    FreeMibTable(self.0.cast());
                }
            }
        }
        let table = Table(table);
        let count = (*table.0).NumEntries as usize;
        if count > 65536 {
            return None;
        }
        // Table's actual aligned field offset, not sizeof(NumEntries).
        let rows = std::slice::from_raw_parts(
            std::ptr::addr_of!((*table.0).Table)
                .cast::<windows::Win32::NetworkManagement::IpHelper::MIB_IF_ROW2>(),
            count,
        );
        let active: Vec<_> = rows
            .iter()
            .filter(|r| {
                r.OperStatus == IfOperStatusUp
                    && r.InterfaceAndOperStatusFlags._bitfield & 3 == 1
                    && ![24, 131].contains(&r.Type)
            })
            .collect();
        Some((
            active
                .iter()
                .map(|r| (r.InterfaceLuid.Value, (r.InOctets, r.OutOctets)))
                .collect(),
            connection(active.iter().map(|r| r.Type)),
        ))
    }
}

fn delta(before: &Counters, after: &Counters, elapsed: f64) -> Option<(f64, f64)> {
    if !elapsed.is_finite() || elapsed <= 0.0 {
        return None;
    }
    let mut bytes = (0.0, 0.0);
    for (id, (received, sent)) in after {
        if let Some((old_in, old_out)) = before.get(id) {
            // A reset/reconnection must not produce a spike or an underflow.
            if let (Some(down), Some(up)) =
                (received.checked_sub(*old_in), sent.checked_sub(*old_out))
            {
                bytes.0 += down as f64;
                bytes.1 += up as f64;
            }
        }
    }
    Some((bytes.0 / elapsed, bytes.1 / elapsed))
}

#[derive(Default)]
pub struct Network {
    previous: Option<(Instant, Counters)>,
    pub connection: Option<Connection>,
    pub latency_ms: Option<u32>,
    last_ping: Option<Instant>,
}
impl Network {
    pub fn sample(&mut self) -> Option<(f64, f64)> {
        let Some((current, connection)) = counters() else {
            self.previous = None;
            self.connection = None;
            self.latency_ms = None;
            self.last_ping = None;
            return None;
        };
        self.connection = Some(connection);
        let now = Instant::now();
        if connection == Connection::Disconnected {
            self.latency_ms = None;
            self.last_ping = None;
        } else if self.last_ping.is_none_or(|at| at.elapsed().as_secs() >= 5) {
            // This runs only on the metrics worker, never the UI/IPC thread.
            self.latency_ms = ping();
            self.last_ping = Some(Instant::now());
        }
        let result = self
            .previous
            .as_ref()
            .and_then(|(at, old)| delta(old, &current, now.duration_since(*at).as_secs_f64()));
        self.previous = Some((now, current));
        result
    }
}

fn ping() -> Option<u32> {
    use windows::Win32::NetworkManagement::IpHelper::{
        IcmpCloseHandle, IcmpCreateFile, IcmpSendEcho, ICMP_ECHO_REPLY,
    };
    unsafe {
        let handle = IcmpCreateFile().ok()?;
        let payload = *b"DeckStudio";
        // Aligned, oversized storage includes the reply structure, payload and ICMP error data.
        let mut reply = [0u64; 64];
        let count = IcmpSendEcho(
            handle,
            u32::from_ne_bytes([1, 1, 1, 1]),
            payload.as_ptr().cast(),
            payload.len() as u16,
            None,
            reply.as_mut_ptr().cast(),
            std::mem::size_of_val(&reply) as u32,
            800,
        );
        let _ = IcmpCloseHandle(handle);
        let echo = &*reply.as_ptr().cast::<ICMP_ECHO_REPLY>();
        (count > 0 && echo.Status == 0).then_some(echo.RoundTripTime)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn connection_reports_all_active_link_types_without_guessing_internet_access() {
        assert_eq!(connection([71].into_iter()), Connection::Wifi);
        assert_eq!(connection([6].into_iter()), Connection::Ethernet);
        assert_eq!(connection([71, 6].into_iter()), Connection::Mixed);
        assert_eq!(connection([243].into_iter()), Connection::Other);
        assert_eq!(connection([].into_iter()), Connection::Disconnected);
    }
    #[test]
    fn rates_use_elapsed_time_and_matching_adapters() {
        let old = HashMap::from([(1, (100, 50)), (2, (300, 600)), (4, (9, 9))]);
        let new = HashMap::from([(1, (2100, 1050)), (2, (1300, 800)), (3, (9000000, 800000))]);
        assert_eq!(delta(&old, &new, 2.0), Some((1500.0, 600.0)));
        assert_eq!(delta(&old, &new, 0.0), None);
        assert_eq!(delta(&old, &new, f64::NAN), None);
    }
    #[test]
    fn counter_reset_and_disconnect_do_not_spike() {
        let old = HashMap::from([(1, (u64::MAX, u64::MAX))]);
        assert_eq!(
            delta(&old, &HashMap::from([(1, (2, 3))]), 2.0),
            Some((0.0, 0.0))
        );
        assert_eq!(delta(&old, &HashMap::new(), 2.0), Some((0.0, 0.0)));
    }
    #[test]
    fn windows_table_can_be_read_without_network_requests() {
        assert!(counters().is_some());
    }
}
