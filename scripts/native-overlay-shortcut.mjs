// Native test of collapse/restore (the Ctrl+Alt+D action) under another app's overlay.
// Debug build only (`cargo build` in src-tauri + Vite on 127.0.0.1:1420). Data and WebView2
// profile are isolated under test-results. No keystrokes and no pointer movement: the same
// toggle the shortcut calls is invoked through docking_diagnostics.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  testRoot = path.join(root, "test-results", `overlay-native-${Date.now()}`),
  dataDir = path.join(testRoot, "data"),
  port = 9431,
  started = Date.now() - 1000;
await fs.mkdir(dataDir, { recursive: true });
await fs.writeFile(
  path.join(dataDir, "config.json"),
  JSON.stringify({
    schemaVersion: 21,
    activeProfileId: "p",
    profiles: [{ id: "p", name: "Teste", icon: "palette", activePageId: "pg", pages: [{ id: "pg", name: "Principal", buttons: [], widgets: [], layout: {} }] }],
    appearance: { tileSize: 172, gap: 16 },
    monitor: null,
    fullscreen: false,
    lifecycle: { closeBehavior: "ask", autostart: false, startMinimized: false },
  }),
);
await fs.writeFile(path.join(dataDir, "quick-guide.json"), JSON.stringify({ hideOnStartup: true }));
const report = { testRoot, checks: [] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let child, socket, id = 1;
const waiting = new Map(), fixtures = new Set();
async function connect() {
  for (let i = 0; i < 80; i++) {
    if (child.exitCode !== null) throw Error(`App exited ${child.exitCode}`);
    const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).catch(() => []);
    const target = list.find((t) => t.type === "page" && /tauri\.localhost|localhost:1420|127\.0\.0\.1:1420/.test(t.url) && !t.url.includes("#return-tab"));
    if (target) {
      socket = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((r, j) => ((socket.onopen = r), (socket.onerror = j)));
      socket.onmessage = (m) => {
        const msg = JSON.parse(m.data);
        waiting.get(msg.id)?.(msg);
        waiting.delete(msg.id);
      };
      return;
    }
    await wait(300);
  }
  throw Error("WebView2 do Deck não abriu");
}
async function invoke(command, args = {}) {
  const n = id++;
  const expression = `window.__TAURI_INTERNALS__.invoke(${JSON.stringify(command)}, ${JSON.stringify(args)}).then(v => ({ok: v ?? null}), e => ({err: String(e)}))`;
  const reply = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(`${command}: sem resposta`)), 20000);
    waiting.set(n, (m) => { clearTimeout(timer); resolve(m); });
    socket.send(JSON.stringify({ id: n, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
  });
  const value = reply.result?.result?.value;
  if (!value || value.err) throw Error(`${command}: ${value?.err ?? JSON.stringify(reply)}`);
  return value.ok;
}
const state = () => invoke("docking_diagnostics");
const toggle = () => invoke("docking_diagnostics", { toggleForTest: true });
async function overlay(args) {
  const p = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-STA", "-File", path.join(root, "scripts/native-overlay-shortcut.ps1"), ...args], { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] });
  fixtures.add(p);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Fixture não abriu")), 15000);
    p.stdout.on("data", (d) => { if (String(d).includes("ready")) { clearTimeout(timer); resolve(); } });
  });
  await wait(400);
  return async () => { p.kill(); fixtures.delete(p); await wait(500); };
}
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: dataDir,
      WEBVIEW2_USER_DATA_FOLDER: path.join(testRoot, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}`,
    },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr.on("data", (c) => process.stderr.write(c));
  await connect();
  for (let i = 0; i < 60; i++) {
    try { await state(); break; } catch { await wait(500); }
  }
  await invoke("restore_deck");
  await wait(800);
  const initial = await state();
  report.initial = initial;
  assert.equal(initial.covered, false, `Cobertura antes do teste: ${initial.coveringWindow}`);

  let close = await overlay(["-ClickThrough"]);
  const under = await state();
  assert.equal(under.covered, false, `Camada transparente contou como cobertura: ${under.coveringWindow}`);
  assert.equal((await toggle()).docked, true);
  assert.equal((await toggle()).docked, false);
  await wait(500);
  assert.equal((await toggle()).docked, true);
  assert.equal((await toggle()).docked, false);
  report.checks.push("Com camada transparente no topo, o atalho recolhe e restaura (duas vezes)");
  await close();

  await invoke("restore_deck");
  await wait(500);
  const win = await invoke("display_state");
  const x = (win?.position?.x ?? 200) + 200, y = (win?.position?.y ?? 200) + 200;
  close = await overlay(["-X", String(x), "-Y", String(y)]);
  const covered = await state();
  assert.equal(covered.covered, true, "Janela comum por cima deixou de contar como cobertura");
  assert.equal((await toggle()).docked, false);
  report.checks.push("Janela comum por cima continua contando: o atalho traz o Deck para a frente");
  await close();
  assert.equal((await toggle()).docked, true);
  assert.equal((await toggle()).docked, false);
  report.checks.push("Sem nada por cima, recolhe e restaura");
  report.passed = true;
} catch (error) {
  report.failure = String(error);
  process.exitCode = 1;
} finally {
  for (const p of fixtures) p.kill();
  socket?.close();
  child?.kill();
  await wait(700);
  for (const name of await fs.readdir(process.env.LOCALAPPDATA).catch(() => [])) {
    if (!/^com\.fagnerlemes\.deckstudio\.test[0-9a-f]+$/.test(name)) continue;
    const full = path.join(process.env.LOCALAPPDATA, name);
    const info = await fs.stat(full).catch(() => null);
    if (info && info.birthtimeMs >= started) await fs.rm(full, { recursive: true, force: true }).catch(() => {});
  }
  await fs.writeFile(path.join(testRoot, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
