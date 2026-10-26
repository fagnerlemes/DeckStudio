use std::{collections::HashMap, time::Instant};
use windows::Win32::NetworkManagement::{
    IpHelper::{FreeMibTable, GetIfTable2, MIB_IF_TABLE2},
    Ndis::IfOperStatusUp,
};

type Counters = HashMap<u64, (u64, u64)>;

// Count hardware adapters once; VPNs, filters and loopback would duplicate traffic.
fn counters() -> Option<Counters> {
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
        Some(
            rows.iter()
                .filter(|r| {
                    r.OperStatus == IfOperStatusUp
                        && r.InterfaceAndOperStatusFlags._bitfield & 3 == 1
                        && ![24, 131].contains(&r.Type)
                })
                .map(|r| (r.InterfaceLuid.Value, (r.InOctets, r.OutOctets)))
                .collect(),
        )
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
}
impl Network {
    pub fn sample(&mut self) -> Option<(f64, f64)> {
        let Some(current) = counters() else {
            self.previous = None;
            return None;
        };
        let now = Instant::now();
        let result = self
            .previous
            .as_ref()
            .and_then(|(at, old)| delta(old, &current, now.duration_since(*at).as_secs_f64()));
        self.previous = Some((now, current));
        result
    }
}

#[cfg(test)]
mod tests {
    use super::*;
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
