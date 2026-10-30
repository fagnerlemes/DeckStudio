use base64::Engine;
use std::{
    collections::HashMap,
    time::{Duration, Instant},
};
use windows::{
    Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
    Storage::Streams::DataReader,
};

const MAX_BYTES: u64 = 512 * 1024;
struct Entry {
    track: String,
    at: Instant,
    image: Option<String>,
}
#[derive(Default)]
pub struct Covers(HashMap<String, Entry>);
impl Covers {
    pub fn get(
        &mut self,
        id: &str,
        track: String,
        properties: Option<&GlobalSystemMediaTransportControlsSessionMediaProperties>,
    ) -> Option<String> {
        if let Some(entry) = self.0.get(id) {
            let retry = if entry.image.is_some() { 60 } else { 15 };
            if entry.track == track && entry.at.elapsed() < Duration::from_secs(retry) {
                return entry.image.clone();
            }
        }
        if self.0.len() >= 8 && !self.0.contains_key(id) {
            return None;
        }
        let image = properties.and_then(read);
        self.0.insert(
            id.to_string(),
            Entry {
                track,
                at: Instant::now(),
                image: image.clone(),
            },
        );
        image
    }
    pub fn retain(&mut self, ids: &[String]) {
        self.0.retain(|id, _| ids.contains(id));
    }
}
fn image_data(bytes: &[u8]) -> Option<String> {
    if bytes.is_empty() || bytes.len() as u64 > MAX_BYTES {
        return None;
    }
    let mime = if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        "image/png"
    } else if bytes.starts_with(&[0xff, 0xd8, 0xff]) {
        "image/jpeg"
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        "image/webp"
    } else {
        return None;
    };
    Some(format!(
        "data:{mime};base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}
fn read(properties: &GlobalSystemMediaTransportControlsSessionMediaProperties) -> Option<String> {
    let thumbnail = properties.Thumbnail().ok()?;
    let stream = thumbnail.OpenReadAsync().and_then(|op| op.join()).ok()?;
    let result = (|| {
        let size = stream.Size().ok()?;
        if size == 0 || size > MAX_BYTES {
            return None;
        }
        let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0).ok()?).ok()?;
        let result = (|| {
            let loaded = reader
                .LoadAsync(size as u32)
                .and_then(|op| op.join())
                .ok()?;
            if loaded != size as u32 {
                return None;
            }
            let mut bytes = vec![0; size as usize];
            reader.ReadBytes(&mut bytes).ok()?;
            image_data(&bytes)
        })();
        let _ = reader.Close();
        result
    })();
    let _ = stream.Close();
    result
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_non_images_and_excessive_covers() {
        assert!(image_data(b"<svg onload='bad'>").is_none());
        assert!(image_data(&vec![0; MAX_BYTES as usize + 1]).is_none());
        assert!(image_data(&[0xff, 0xd8, 0xff, 0])
            .unwrap()
            .starts_with("data:image/jpeg;base64,"));
    }
}
