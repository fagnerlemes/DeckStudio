import { chromium, expect } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd();
const dir = path.join(root, "test-results", `startup-sensors-${Date.now()}`), data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
const helper = path.join(dir, "SensorDialogProbe.exe");
execFileSync(path.join(process.env.WINDIR, "Microsoft.NET/Framework64/v4.0.30319/csc.exe"), ["/nologo", "/target:exe", `/out:${helper}`, path.join(root, "tests/fixtures/SensorDialogProbe.cs")], { windowsHide: true, stdio: "pipe" });
let child, browser, page;
const report = { passed: false, checks: [] };
const invoke = (command, args = {}) => page.evaluate(({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args), { command, args });
async function start() {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], { windowsHide: true, stdio: "ignore", env: {
    ...process.env, DECK_STUDIO_TEST_DATA_DIR: data, DECK_STUDIO_TEST_SENSOR_INSTALLER: "1",
    WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9463",
  } });
  for (let i = 0; i < 100; i++) {
    try { browser = await chromium.connectOverCDP("http://127.0.0.1:9463", { timeout: 500 }); break; }
    catch { await new Promise(r => setTimeout(r, 200)); }
  }
  if (!browser) throw Error("Native test did not start");
  await expect.poll(() => { page = browser.contexts()[0].pages().find(p => p.url().includes("tauri.localhost")); return !!page; }).toBe(true);
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  expect(path.resolve((await invoke("load_config")).dataDir)).toBe(data);
}
async function stop(graceful = true) {
  if (child && child.exitCode === null) {
    const exited = new Promise(r => child.once("exit", r));
    if (graceful) await invoke("close_panel", { behavior: "exit" }).catch(() => {});
    else child.kill();
    await exited;
  }
  await browser?.close().catch(() => {}); browser = null;
}
const geometry = () => page.evaluate(() => ({ width: innerWidth, height: innerHeight, x: screenX, y: screenY }));
const state = () => fs.readFile(path.join(data, "window-state.json"), "utf8").then(JSON.parse).catch(() => null);
const control = (action) => execFileSync(helper, [String(child.pid), action], { windowsHide: true, encoding: "utf8", timeout: 25000 });
try {
  await start();
  await expect(page.locator(".add-tile")).toHaveCount(2);
  await new Promise(r => setTimeout(r, 2400));
  report.firstGeometry = await geometry();
  const firstCdp = await browser.contexts()[0].newCDPSession(page);
  const firstScreenshot = await firstCdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(path.join(dir, "first-launch.png"), Buffer.from(firstScreenshot.data, "base64"));
  expect(await state()).toBeNull();
  const panel = (await invoke("load_config")).config;
  await stop(); await start();
  expect(await geometry()).toEqual(report.firstGeometry);
  expect(await state()).toBeNull();
  report.checks.push("Fresh launch uses default geometry and exactly two add slots; untouched relaunch does not create a saved window override.");
  for (const action of ["cancel", "confirm"]) {
    await page.evaluate(() => { window.sensorResult = undefined; window.__TAURI_INTERNALS__.invoke("install_sensor_driver").then(value => { window.sensorResult = value; }, error => { window.sensorResult = String(error); }); });
    report[action] = control(action).trim();
    await expect.poll(() => page.evaluate(() => window.sensorResult), { timeout: 10000 }).toBe(action === "confirm");
    expect((await invoke("load_config")).config.profiles).toEqual(panel.profiles);
  }
  expect(await fs.readFile(path.join(data, "sensor-installer-requested.txt"), "utf8")).toBe("confirmed");
  report.checks.push("Real sensor activation confirmation opens with responsive main event loop; Cancel and Confirm return correctly. Driver launch replaced by a test-only marker.");
  control("move");
  await expect.poll(geometry).not.toEqual(report.firstGeometry);
  const moved = await geometry();
  // Win32 SetWindowPos sizes the outer frame; the stored size is the client area.
  await expect.poll(async () => (await state())?.width, { timeout: 6000 }).toBe(moved.width);
  await stop(); await start();
  expect(await geometry()).toEqual(moved);
  const bounds = await state();
  await invoke("set_display", { monitor: null, fullscreen: true });
  await new Promise(r => setTimeout(r, 2200));
  expect(await state()).toEqual(bounds);
  await invoke("set_display", { monitor: null, fullscreen: false });
  await expect.poll(geometry).toEqual(moved);
  await invoke("close_panel", { behavior: "tray" });
  // A second instance of this same isolated app restores the existing window through its tray path.
  const second = spawn(child.spawnfile, [], { windowsHide: true, stdio: "ignore", env: { ...process.env, DECK_STUDIO_TEST_DATA_DIR: data, WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview") } });
  await new Promise(r => second.once("exit", r));
  await expect.poll(async () => (await invoke("display_state")).visible).toBe(true);
  expect(await geometry()).toEqual(moved);
  control("maximize");
  await expect.poll(async () => (await state())?.maximized, { timeout: 6000 }).toBe(true);
  await stop(); await start();
  expect((await state()).maximized).toBe(true);
  control("restore");
  await expect.poll(geometry).toEqual(moved);
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const screenshot = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(path.join(dir, "panel.png"), Buffer.from(screenshot.data, "base64"));
  report.checks.push("Manual size and position survive restart; fullscreen and tray preserve normal bounds; maximized state restores without losing normal size.");
  report.passed = true;
} finally {
  await stop(false);
  await fs.writeFile(path.join(dir, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ dir, ...report }, null, 2));
}
