// This local child has no Tauri permissions. The native handler accepts only these UI actions.
const send = (kind) =>
  window.chrome?.webview?.postMessage(JSON.stringify({ kind }));
const button = document.querySelector("button");
button.addEventListener("click", () => send("exit"));
button.addEventListener("pointerenter", () => send("hold"));
button.addEventListener("pointerleave", () => send("release"));
button.addEventListener("focus", () => send("hold"));
button.addEventListener("blur", () => send("release"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    send("exit");
  }
});
