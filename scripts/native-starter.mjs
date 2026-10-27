// Actual Tauri/WebView2 startup, persistence and IPC with an isolated user directory.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  dir = path.join(root, "test-results", `starter-native-${Date.now()}`);
const data = path.join(dir, "data"),
  backupFile = path.join(dir, "backup.json");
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
      DECK_STUDIO_TEST_BACKUP_PATH: backupFile,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9437",
    },
  });
  for (let i = 0; i < 60; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9437", {
        timeout: 700,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  if (!browser) throw Error("CDP unavailable");
  page =
    browser
      .contexts()[0]
      .pages()
      .find((p) => p.url().includes("tauri.localhost")) ||
    browser.contexts()[0].pages()[0];
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible({ timeout: 20000 });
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
  const initial = loaded.config,
    panel = initial.profiles[0].pages[0];
  expect(panel.buttons.map((b) => b.name)).toEqual([
    "Instagram",
    "WhatsApp Web",
    "YouTube",
    "Facebook",
    "GitHub",
    "Gmail",
  ]);
  expect(panel.widgets).toHaveLength(9);
  expect(
    panel.layout[panel.widgets.find((w) => w.kind === "browser").id],
  ).toMatchObject({ w: 9, h: 6 });
  await expect(page.locator(".deck-tile img")).toHaveCount(6);
  expect(
    await page
      .locator(".deck-tile img")
      .evaluateAll((imgs) =>
        imgs.every((i) => i.complete && i.naturalWidth === 128),
      ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await expect(page.locator(".widget-option:disabled")).toHaveCount(9);
  await page.keyboard.press("Escape");
  report.checks.push(
    "Fresh native start: six self-contained PNG site shortcuts, nine unique widgets, 9x6 browser and disabled catalog entries.",
  );
  const before = await fs.readFile(path.join(data, "config.json"), "utf8");
  for (const widget of panel.widgets) {
    const next = structuredClone(initial);
    next.profiles[0].pages[0].widgets.push({
      ...widget,
      id: crypto.randomUUID(),
    });
    await expect(invoke(page, "save_config", { config: next })).rejects.toThrow(
      /(já foi adicionado|navegador por página)/,
    );
  }
  expect(await fs.readFile(path.join(data, "config.json"), "utf8")).toBe(
    before,
  );
  report.checks.push(
    "Direct native IPC rejects duplicate additions of every widget kind without changing the stored bytes.",
  );
  await invoke(page, "export_backup");
  const backup = JSON.parse(await fs.readFile(backupFile, "utf8"));
  expect(backup.config.profiles[0].pages[0].buttons).toEqual(panel.buttons);
  await invoke(page, "restore_backup", { backup });
  report.checks.push(
    "Backup and restore round-trip the starter layout and all six embedded icons.",
  );
  const customized = structuredClone(initial),
    p = customized.profiles[0].pages[0];
  const web = p.widgets.find((w) => w.kind === "browser");
  p.buttons = [];
  p.widgets = [web];
  p.layout = { [web.id]: { x: 2, y: 3, w: 12, h: 7 } };
  customized.appearance.background = "#235a45";
  await invoke(page, "save_config", { config: customized });
  const saved = await fs.readFile(path.join(data, "config.json"), "utf8");
  await stop();
  await start();
  expect((await invoke(page, "load_config")).config).toEqual(customized);
  expect(await fs.readFile(path.join(data, "config.json"), "utf8")).toBe(saved);
  await expect(page.locator(".deck-tile")).toHaveCount(0);
  report.checks.push(
    "Restart of a customized saved panel preserves exact JSON bytes, empty shortcut area, color and custom 12x7 browser.",
  );
  // Restoring legacy duplicates is allowed, but no further duplicate can be added.
  const legacy = structuredClone(initial),
    lp = legacy.profiles[0].pages[0];
  lp.widgets.push({
    ...lp.widgets.find((w) => w.kind === "cpu"),
    id: "legacy-cpu",
  });
  const restored = await invoke(page, "restore_backup", {
    backup: { ...backup, config: legacy },
  });
  await invoke(page, "save_config", { config: restored });
  const extra = structuredClone(restored);
  extra.profiles[0].pages[0].widgets.push({
    ...lp.widgets[0],
    id: "third-cpu",
  });
  await expect(invoke(page, "save_config", { config: extra })).rejects.toThrow(
    /já foi adicionado/,
  );
  const other = structuredClone(initial);
  other.profiles[1].pages[0].widgets.push({
    ...lp.widgets[0],
    id: "other-cpu",
  });
  await invoke(page, "save_config", { config: other });
  report.checks.push(
    "Existing duplicates remain editable/restorable; further copies blocked. Same kind is allowed in another profile/page.",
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
