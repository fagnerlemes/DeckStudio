//! Dwell is measured against the current monitor's physical coordinates, not focus.
use std::time::{Duration, Instant};

#[derive(Default)]
pub struct Dwell {
    pub expanded: bool,
    since: Option<Instant>,
    previous: bool,
}
impl Dwell {
    pub fn update(&mut self, near: bool, now: Instant) -> bool {
        if near == self.expanded {
            self.since = None;
        } else {
            if near != self.previous || self.since.is_none() {
                self.since = Some(now);
            }
            let delay = Duration::from_millis(if near { 800 } else { 2000 });
            if now.duration_since(self.since.unwrap()) >= delay {
                self.expanded = near;
                self.since = None;
            }
        }
        self.previous = near;
        self.expanded
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn continuous_dwell_and_delayed_retreat() {
        let t = Instant::now();
        let mut d = Dwell::default();
        assert!(!d.update(true, t));
        assert!(!d.update(true, t + Duration::from_millis(799)));
        assert!(d.update(true, t + Duration::from_millis(800)));
        assert!(d.update(false, t + Duration::from_millis(900)));
        assert!(d.update(false, t + Duration::from_millis(2899)));
        assert!(!d.update(false, t + Duration::from_millis(2900)));
    }
    #[test]
    fn leaving_and_reentering_cancel_pending_transitions() {
        let t = Instant::now();
        let mut d = Dwell::default();
        d.update(true, t);
        d.update(false, t + Duration::from_millis(700));
        assert!(!d.update(true, t + Duration::from_millis(900)));
        assert!(!d.update(true, t + Duration::from_millis(1699)));
        assert!(d.update(true, t + Duration::from_millis(1700)));
        d.update(false, t + Duration::from_millis(1800));
        assert!(d.update(true, t + Duration::from_millis(3700)));
        assert!(d.update(false, t + Duration::from_millis(3900)));
    }
}
