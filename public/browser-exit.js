// This local child has no Tauri permissions. The native handler accepts only these UI actions.
const send = (kind) =>
  window.chrome?.webview?.postMessage(JSON.stringify({ kind }));
const button = document.querySelector("button");
let restoreControls = false;
window.deckSetControlMode = (restore) => {
  if (restoreControls === restore) return;
  restoreControls = restore;
  document.body.classList.toggle("restore-controls", restore);
  button.setAttribute(
    "aria-label",
    restore ? "Mostrar controles do navegador" : "Sair do vídeo ampliado",
  );
  button.title = restore
    ? "Mostrar controles do navegador"
    : "Sair do vídeo ampliado (Esc)";
  button
    .querySelector("path")
    .setAttribute(
      "d",
      restore ? "m6 9 6 6 6-6" : "M8 3v5H3m18 0h-5V3M3 16h5v5m8 0v-5h5",
    );
};
button.addEventListener("click", () =>
  send(restoreControls ? "restore-controls" : "exit"),
);
button.addEventListener("pointerenter", () => send("hold"));
button.addEventListener("pointerleave", () => send("release"));
button.addEventListener("focus", () => send("hold"));
button.addEventListener("blur", () => send("release"));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    send(restoreControls ? "restore-controls" : "exit");
  }
});
