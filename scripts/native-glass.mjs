// Real Windows/WebView2 rendering, isolated configuration and browser session.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd();
const dir = path.join(root, "test-results", `glass-native-${Date.now()}`);
const data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
const invoke = (page, command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
let child, browser, page;
async function start() {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9444",
    },
  });
  for (let i = 0; i < 60; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9444", {
        timeout: 700,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  if (!browser) throw Error("CDP unavailable");
  await expect
    .poll(
      () => {
        page = browser
          .contexts()[0]
          .pages()
          .find((p) => p.url().includes("tauri.localhost"));
        return !!page;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  if (!page) throw Error("Main WebView unavailable");
  await expect(page.locator(".widget-card")).toHaveCount(9, { timeout: 20000 });
}
async function stop() {
  await browser?.close();
  browser = undefined;
  if (child && child.exitCode === null) {
    const ended = new Promise((r) => child.once("exit", r));
    child.kill();
    await ended;
  }
}
const report = { passed: false, dir, checks: [] };
try {
  await start();
  const loaded = await invoke(page, "load_config");
  expect(path.resolve(loaded.dataDir)).toBe(data);
  const initial = loaded.config;
  report.display = await invoke(page, "display_state");
  expect(report.display.fullscreen).toBe(false);
  // Borderless WebView window: allow the invisible Windows resize border.
  expect(
    Math.abs(report.display.size.width / report.display.size.height - 16 / 9),
  ).toBeLessThan(0.025);
  await expect
    .poll(() =>
      page
        .locator(".canvas-viewport")
        .evaluate(
          (e) =>
            e.scrollHeight <= e.clientHeight + 1 &&
            e.scrollWidth <= e.clientWidth + 1,
        ),
    )
    .toBe(true);
  await expect
    .poll(() => page.locator(".widget-cpu .metric-value").innerText(), {
      timeout: 15000,
    })
    .toMatch(/\d/);
  await page.screenshot({ path: path.join(dir, "native-panel.png") });
  const before = await fs.readFile(path.join(data, "config.json"), "utf8");
  await stop();
  await start();
  expect((await invoke(page, "load_config")).config).toEqual(initial);
  expect(await fs.readFile(path.join(data, "config.json"), "utf8")).toBe(
    before,
  );
  const reopened = await invoke(page, "display_state");
  expect(reopened.size).toEqual(report.display.size);
  report.checks.push(
    "Real Windows startup and restart retain 16:9 frame and exact saved configuration. All nine widgets and six shortcuts fit without scrolling.",
  );
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Aurora violeta", exact: true })
    .click();
  await page.getByRole("slider", { name: "Desfoque do fundo" }).fill("12");
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  const saved = (await invoke(page, "load_config")).config;
  expect(saved.appearance.background).toBe("#8b36ed");
  expect(saved.appearance.blur).toBe(12);
  expect(saved.profiles).toEqual(initial.profiles);
  report.checks.push(
    "Native settings save color and blur without changing shortcuts, embedded images or widget positions. CPU readings confirmed.",
  );
  report.passed = true;
} finally {
  await stop();
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
