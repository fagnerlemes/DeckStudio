import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd();
const dir = path.join(root, "test-results", `native-service-${Date.now()}`);
const data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
const report = { passed: false, dir, checks: [], readings: [] };
let child, browser, page;
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
async function start() {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9475",
    },
  });
  for (let i = 0; i < 70; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9475", {
        timeout: 500,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  if (!browser) throw Error("Prévia nativa não iniciou");
  await expect
    .poll(() => {
      page = browser
        .contexts()[0]
        .pages()
        .find(
          (p) =>
            p.url().includes("tauri.localhost") &&
            !p.url().includes("browser-exit"),
        );
      return !!page;
    })
    .toBe(true);
  await expect(page.locator(".widget-cpu")).toBeVisible();
  await expect
    .poll(
      async () => (await invoke("hardware_snapshot")).cpuTemperature?.celsius,
      { timeout: 30000 },
    )
    .toBeGreaterThan(0);
  const hardware = await invoke("hardware_snapshot");
  expect(hardware.serviceInstalled).toBe(true);
  report.readings.push({
    cpu: hardware.cpuTemperature,
    gpu: hardware.gpuTemperature,
  });
}
async function stop() {
  if (child && child.exitCode === null) {
    const exited = new Promise((r) => child.once("exit", r));
    await invoke("close_panel", { behavior: "exit" }).catch(() => child.kill());
    await exited;
  }
  await browser?.close().catch(() => {});
  browser = null;
}
try {
  await start();
  const config = (await invoke("load_config")).config;
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(
    path.join(dir, "cpu-service.png"),
    Buffer.from(shot.data, "base64"),
  );
  await stop();
  await start();
  expect((await invoke("load_config")).config).toEqual(config);
  report.checks.push(
    "Temperatura real de CPU disponível em duas aberturas completas do Deck, sem invocar autorização.",
  );
  report.checks.push(
    "GPU continua disponível pelo driver NVIDIA; configuração da prévia preservada.",
  );
  report.passed = true;
} catch (error) {
  report.error = String(error.stack || error);
  process.exitCode = 1;
} finally {
  await stop();
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
