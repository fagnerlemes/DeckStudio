// Validate the preview-to-installed browser directory change using owned local state.
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd();
const directory = path.join(root, "test-results", `panel-transfer-native-${Date.now()}`);
const data = path.join(directory, "data");
const webview = path.join(directory, "preview-webview");
const source = path.join(root, "maintenance/private/backups/before-release-1.0.0-20261030-125227");
await fs.cp(path.join(source, "data"), data, { recursive: true });
await fs.cp(path.join(source, "webview"), webview, { recursive: true });
let visits = [];
const server = createServer((req, res) => {
  if (req.url.startsWith("/probe?")) {
    visits.push({ storage: new URL(req.url, "http://local").searchParams.get("stored"), cookie: (req.headers.cookie || "").includes("deckReleaseProbe=preserved") });
    res.end("ok"); return;
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(`<body style="background:#132b45;color:white;font:24px Segoe UI"><h1>Teste local de preservação</h1><button id="full" onclick="document.documentElement.requestFullscreen()">Tela cheia</button><script>
    const stored=localStorage.getItem('deckReleaseProbe');
    fetch('/probe?stored='+encodeURIComponent(stored));
    localStorage.setItem('deckReleaseProbe','preserved');
    document.cookie='deckReleaseProbe=preserved; max-age=3600; path=/';
  </script></body>`);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;
const config = JSON.parse(await fs.readFile(path.join(data, "config.json"), "utf8"));
for (const profile of config.profiles) for (const panel of profile.pages) for (const widget of panel.widgets) {
  if (widget.kind === "browser") widget.browser = { homeUrl: url, restoreLast: false, zoom: 1, fill: false };
}
config.fullscreen = false;
const profile = config.profiles.find((p) => p.id === config.activeProfileId);
const widgetId = profile.pages.find((p) => p.id === profile.activePageId).widgets.find((w) => w.kind === "browser").id;
await fs.writeFile(path.join(data, "config.json"), JSON.stringify(config));
let child, browser, page;
const report = { passed: false, version: "1.0.0", checks: [] };
const invoke = (command, args = {}) => page.evaluate(({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args), { command, args });
async function start(previewDirectory) {
  const env = { ...process.env, DECK_STUDIO_TEST_DATA_DIR: data, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9462" };
  delete env.WEBVIEW2_USER_DATA_FOLDER;
  if (previewDirectory) env.WEBVIEW2_USER_DATA_FOLDER = webview;
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], { windowsHide: true, stdio: "ignore", env });
  for (let i = 0; i < 80; i++) {
    try { browser = await chromium.connectOverCDP("http://127.0.0.1:9462", { timeout: 500 }); break; }
    catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  if (!browser) throw Error("Native window unavailable");
  await expect.poll(() => { page = browser.contexts()[0].pages().find((p) => p.url().includes("tauri.localhost")); return !!page; }).toBe(true);
  expect(path.resolve((await invoke("load_config")).dataDir)).toBe(data);
}
async function stop() {
  await browser?.close().catch(() => {}); browser = null;
  if (child && child.exitCode === null) {
    const exited = new Promise((r) => child.once("exit", r)); child.kill(); await exited;
  }
  await new Promise((r) => setTimeout(r, 1600));
}
try {
  await start(true);
  await expect.poll(() => visits.length, { timeout: 30000 }).toBeGreaterThan(0);
  const childPage = browser.contexts()[0].pages().find((p) => p.url() === url);
  expect(childPage).toBeTruthy();
  await expect(childPage.evaluate(() => window.__TAURI_INTERNALS__.invoke("check_update"))).rejects.toThrow(/Páginas web|check_update not allowed/);
  await page.locator(".browser-surface").scrollIntoViewIfNeeded();
  await expect.poll(() => invoke("browser_native_visibility")).toBe(true);
  await childPage.evaluate(() => document.documentElement.requestFullscreen());
  await expect.poll(async () => (await invoke("browser_snapshot", { widgetId })).fullscreen).toBe(true);
  await childPage.evaluate(() => document.exitFullscreen());
  await expect.poll(async () => (await invoke("browser_snapshot", { widgetId })).fullscreen).toBe(false);
  report.checks.push("Mini browser enters/exits fullscreen; website cannot invoke update commands.");
  await expect.poll(async () => (await invoke("hardware_snapshot")).sampledAt, { timeout: 30000 }).toBeGreaterThan(0);
  const hardware = await invoke("hardware_snapshot");
  report.hardware = { cpuTemperature: hardware.cpuTemperature, gpuTemperature: hardware.gpuTemperature, drives: hardware.drives.length };
  const media = await invoke("media_snapshot");
  report.media = { sessions: media.sessions.length, artworkAvailable: media.sessions.some((s) => !!s.artwork), commandsSent: 0 };
  await page.getByRole("button", { name: "Minimizar janela", exact: true }).click();
  await expect.poll(async () => (await invoke("metrics_snapshot")).downloadBps, { timeout: 12000 }).toBeNull();
  await invoke("set_display", { monitor: null, fullscreen: false });
  await expect.poll(async () => (await invoke("metrics_snapshot")).downloadBps, { timeout: 15000 }).not.toBeNull();
  report.checks.push("Live hardware/media snapshots read without playback commands; metrics pause hidden and resume visible.");
  await stop();
  const target = path.join(data, "browser-data/EBWebView");
  if (await fs.stat(target).catch(() => null)) throw Error("Unexpected browser profile in test destination");
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.cp(path.join(webview, "EBWebView"), target, { recursive: true });
  visits = [];
  await start(false);
  await expect.poll(() => visits.some((v) => v.storage === "preserved" && v.cookie), { timeout: 30000 }).toBe(true);
  expect((await invoke("load_config")).config.profiles).toEqual(config.profiles);
  report.checks.push("Transferred WebView2 profile retains owned localStorage and cookie after launch without preview override; personal panel copy still matches.");
  report.passed = true;
} finally {
  await stop(); await new Promise((r) => server.close(r));
  await fs.writeFile(path.join(directory, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ directory, ...report }, null, 2));
}
