// Remote content can only request that the native exit icon be shown.
// No Tauri commands, host objects, DOM replacement or Fullscreen API overrides.
(() => {
  const signal = "deck-studio:reveal-video-exit";
  function reveal() {
    if (!document.fullscreenElement) return;
    if (window !== window.top) window.parent.postMessage(signal, "*");
    else window.chrome?.webview?.postMessage(JSON.stringify({ kind: signal }));
  }
  document.addEventListener("fullscreenchange", reveal);
  document.addEventListener("click", reveal, true);
  window.addEventListener("message", (event) => {
    const frame = document.fullscreenElement;
    if (
      event.data === signal &&
      frame instanceof HTMLIFrameElement &&
      event.source === frame.contentWindow
    )
      reveal();
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (!document.fullscreenElement) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        document.exitFullscreen().catch(() => {});
      } else if (event.key === "Tab") reveal();
    },
    true,
  );
})();
