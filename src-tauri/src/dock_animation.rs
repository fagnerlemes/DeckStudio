//! A short-lived layered snapshot scales toward the tab; the real HWND never changes size.
use windows::{
    core::w,
    Win32::{
        Foundation::{COLORREF, HWND, POINT, SIZE},
        Graphics::Gdi::*,
        Storage::Xps::{PrintWindow, PRINT_WINDOW_FLAGS},
        UI::WindowsAndMessaging::*,
    },
};
#[derive(Clone, Copy)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}
pub struct Frame {
    pixels: Vec<u8>,
    w: i32,
    h: i32,
}
struct Bitmap {
    dc: HDC,
    bitmap: HBITMAP,
    previous: HGDIOBJ,
    bits: *mut u8,
    w: i32,
    h: i32,
}
impl Bitmap {
    unsafe fn new(w: i32, h: i32) -> Result<Self, String> {
        if w <= 0 || h <= 0 || w as u64 * h as u64 > 33_554_432 {
            return Err("Dimensão inválida".into());
        }
        let dc = CreateCompatibleDC(None);
        if dc.is_invalid() {
            return Err("DC indisponível".into());
        }
        let mut info = BITMAPINFO::default();
        info.bmiHeader = BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w,
            biHeight: -h,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        };
        let mut bits = std::ptr::null_mut();
        let bitmap = match CreateDIBSection(Some(dc), &info, DIB_RGB_COLORS, &mut bits, None, 0) {
            Ok(b) => b,
            Err(e) => {
                let _ = DeleteDC(dc);
                return Err(e.to_string());
            }
        };
        let previous = SelectObject(dc, bitmap.into());
        Ok(Self {
            dc,
            bitmap,
            previous,
            bits: bits.cast(),
            w,
            h,
        })
    }
}
impl Drop for Bitmap {
    fn drop(&mut self) {
        unsafe {
            SelectObject(self.dc, self.previous);
            let _ = DeleteObject(self.bitmap.into());
            let _ = DeleteDC(self.dc);
        }
    }
}
pub fn motion_enabled() -> bool {
    unsafe {
        let mut enabled = windows::core::BOOL(1);
        let _ = SystemParametersInfoW(
            SPI_GETCLIENTAREAANIMATION,
            0,
            Some((&mut enabled as *mut windows::core::BOOL).cast()),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        );
        enabled.as_bool()
    }
}
pub fn capture(window: &tauri::Window, r: Rect) -> Result<Frame, String> {
    unsafe {
        let hwnd = HWND(window.hwnd().map_err(|e| e.to_string())?.0);
        let image = Bitmap::new(r.w, r.h)?;
        if !PrintWindow(hwnd, image.dc, PRINT_WINDOW_FLAGS(2)).as_bool() {
            return Err("Captura indisponível".into());
        }
        let pixels = std::slice::from_raw_parts(image.bits, (r.w * r.h * 4) as usize).to_vec();
        // Some GPU drivers return black for protected/unavailable surfaces. Skip the optional effect.
        if !pixels
            .chunks_exact(4)
            .any(|p| p[0] > 20 || p[1] > 20 || p[2] > 20)
        {
            return Err("Captura vazia".into());
        }
        #[cfg(debug_assertions)]
        if let Some(dir) = std::env::var_os("DECK_STUDIO_TEST_DATA_DIR") {
            if let Ok(file) =
                std::fs::File::create(std::path::PathBuf::from(dir).join("docking-capture.png"))
            {
                let mut encoder = png::Encoder::new(file, r.w as u32, r.h as u32);
                encoder.set_color(png::ColorType::Rgba);
                encoder.set_depth(png::BitDepth::Eight);
                if let Ok(mut writer) = encoder.write_header() {
                    let mut rgba = pixels.clone();
                    for p in rgba.chunks_exact_mut(4) {
                        p.swap(0, 2);
                        p[3] = 255;
                    }
                    let _ = writer.write_image_data(&rgba);
                }
            }
        }
        Ok(Frame {
            pixels,
            w: r.w,
            h: r.h,
        })
    }
}
pub fn play(frame: &Frame, from: Rect, to: Rect) -> Result<(), String> {
    unsafe {
        let source = Bitmap::new(frame.w, frame.h)?;
        std::ptr::copy_nonoverlapping(frame.pixels.as_ptr(), source.bits, frame.pixels.len());
        let window = CreateWindowExW(
            WS_EX_LAYERED | WS_EX_TOOLWINDOW | WS_EX_TOPMOST | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT,
            w!("STATIC"),
            w!("Deck Studio transition"),
            WS_POPUP,
            from.x,
            from.y,
            from.w,
            from.h,
            None,
            None,
            None,
            None,
        )
        .map_err(|e| e.to_string())?;
        let result = (|| {
            let started = std::time::Instant::now();
            loop {
                let t = (started.elapsed().as_secs_f64() / 0.22).min(1.0);
                let ease = 1.0 - (1.0 - t).powi(3);
                let lerp = |a: i32, b: i32| (a as f64 + (b - a) as f64 * ease).round() as i32;
                let r = Rect {
                    x: lerp(from.x, to.x),
                    y: lerp(from.y, to.y),
                    w: lerp(from.w, to.w).max(1),
                    h: lerp(from.h, to.h).max(1),
                };
                let dest = Bitmap::new(r.w, r.h)?;
                SetStretchBltMode(dest.dc, HALFTONE);
                StretchBlt(
                    dest.dc,
                    0,
                    0,
                    r.w,
                    r.h,
                    Some(source.dc),
                    0,
                    0,
                    source.w,
                    source.h,
                    SRCCOPY,
                )
                .ok()
                .map_err(|e| e.to_string())?;
                let blend = BLENDFUNCTION {
                    BlendOp: AC_SRC_OVER as u8,
                    BlendFlags: 0,
                    SourceConstantAlpha: 245,
                    AlphaFormat: 0,
                };
                UpdateLayeredWindow(
                    window,
                    None,
                    Some(&POINT { x: r.x, y: r.y }),
                    Some(&SIZE { cx: r.w, cy: r.h }),
                    Some(dest.dc),
                    Some(&POINT { x: 0, y: 0 }),
                    COLORREF(0),
                    Some(&blend),
                    ULW_ALPHA,
                )
                .map_err(|e| e.to_string())?;
                let _ = ShowWindow(window, SW_SHOWNOACTIVATE);
                if t >= 1.0 {
                    break;
                }
                std::thread::sleep(std::time::Duration::from_millis(10));
            }
            Ok(())
        })();
        let _ = DestroyWindow(window);
        result
    }
}
