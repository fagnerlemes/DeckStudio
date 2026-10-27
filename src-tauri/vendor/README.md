# Tauri runtime Windows fullscreen patch

`tauri-runtime-wry` is the unmodified published crate 2.12.3, except for the Windows `ContainsFullScreenElementChanged` handler in `src/lib.rs`. It is registered only for `WebviewKind::WindowContent`. HTML fullscreen in a child webview continues to fill that webview's viewport and must not resize or change the containing OS window.

This fixes the embedded video fullscreen button changing the Deck Studio window, including when the window is already fullscreen. No JavaScript APIs, site layout, login, security boundaries or keyboard handlers are overridden. Source and original licenses are included. Keep this patch pinned and revalidate on Tauri upgrades.

Upstream: https://github.com/tauri-apps/tauri/tree/tauri-runtime-wry-v2.12.3/crates/tauri-runtime-wry

Verification: scripts/native-browser.mjs enters HTML fullscreen by a real CDP click and exits through the Fullscreen API. With DECK_STUDIO_MANUAL_FULLSCREEN=1 it waits for an OS keyboard Escape check in the focused child (esc-false.done and esc-true.done markers in its isolated test directory). Both modes assert unchanged parent geometry/state and a video filling the child viewport, with the parent windowed and fullscreen. The physical Escape path was verified with computer-use. CDP key dispatch does not trigger the WebView2 native Escape accelerator, and CDP fullscreen screenshots can stall; native Windows capture confirmed rendering. UI fullscreen/F11 remains owned by the panel.
