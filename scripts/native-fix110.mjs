import { chromium, expect } from "@playwright/test";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
const exec = promisify(execFile),
  root = process.cwd(),
  dir = path.join(root, "test-results", `native-fix110-${Date.now()}`),
  data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
let child,
  browser,
  page,
  isolated = false;
const report = { dir, checks: [], passed: false };
const invoke = (cmd, args = {}) =>
  page.evaluate(
    ({ cmd, args }) => window.__TAURI_INTERNALS__.invoke(cmd, args),
    { cmd, args },
  );
const key = async (value = 0x44, shift = false) =>
  exec(
    "powershell.exe",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      path.join(root, "scripts/send-test-hotkey.ps1"),
      "-Key",
      String(value),
      ...(shift ? ["-Shift"] : []),
    ],
    { windowsHide: true },
  );
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9491",
    },
  });
  for (let i = 0; i < 100; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9491", {
        timeout: 500,
      });
      page = browser
        .contexts()[0]
        .pages()
        .find(
          (p) =>
            p.url().includes("localhost") && !p.url().includes("return-tab"),
        );
      if (page) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!page) throw Error("Missing isolated window");
  await expect(page.locator(".deck-canvas")).toBeVisible({ timeout: 20000 });
  const loaded = await invoke("load_config");
  expect(path.resolve(loaded.dataDir)).toBe(data);
  isolated = true;
  expect(await invoke("shortcut_status")).toBeNull();
  const before = await invoke("display_state");
  await key();
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(false);
  await key();
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(true);
  expect(await invoke("display_state")).toEqual(before);
  report.checks.push(
    "Ctrl+Alt+D hides/restores native window from Windows input, retaining geometry.",
  );
  let config = (await invoke("load_config")).config;
  const original = structuredClone(config);
  await invoke("save_config", {
    config: { ...config, dockShortcut: "Ctrl+Alt+Shift+G" },
  });
  await key(0x44);
  expect((await invoke("display_state")).visible).toBe(true);
  await key(0x47, true);
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(false);
  await key(0x47, true);
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(true);
  const rejected = await invoke("save_config", {
    config: { ...config, dockShortcut: "Win+Alt+D" },
  }).then(
    () => false,
    () => true,
  );
  expect(rejected).toBe(true);
  expect((await invoke("load_config")).config.dockShortcut).toBe(
    "Ctrl+Alt+Shift+G",
  );
  await key(0x47, true);
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(false);
  await key(0x47, true);
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(true);
  await invoke("save_config", { config: original });
  report.checks.push(
    "Custom shortcut replaces prior registration; occupied Win+Alt+D fails without losing saved shortcut.",
  );
  const folder = path.join(dir, "Folder with spaces");
  await fs.mkdir(folder);
  const url = path.join(dir, "Site.url");
  await fs.writeFile(url, "[InternetShortcut]\r\nURL=https://example.com\r\n");
  const imported = await invoke("import_targets", { paths: [folder, url] });
  expect(imported.map((r) => r.button.kind)).toEqual(["folder", "url"]);
  report.checks.push(
    "Native import identifies folder and Internet shortcut without launching.",
  );
  const target = await page.locator(".add-tile").first().boundingBox();
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  const windowState = await invoke("display_state");
  const count = original.profiles[0].pages[0].buttons.length;
  await exec(
    path.join(root, "test-results/DeckDropFixture.exe"),
    [
      folder,
      String(
        Math.round(
          windowState.position.x + (target.x + target.width / 2) * dpr,
        ),
      ),
      String(
        Math.round(
          windowState.position.y + (target.y + target.height / 2) * dpr,
        ),
      ),
    ],
    { windowsHide: false },
  );
  await expect
    .poll(
      async () =>
        (await invoke("load_config")).config.profiles[0].pages[0].buttons
          .length,
      { timeout: 10000 },
    )
    .toBe(count + 1);
  const dropped = (
    await invoke("load_config")
  ).config.profiles[0].pages[0].buttons.find((b) => b.target === folder);
  expect(dropped.kind).toBe("folder");
  await fs.stat(folder);
  report.checks.push(
    "Real Windows OLE file drop creates a folder button in the free slot; source stays intact.",
  );

  await page
    .getByRole("button", { name: "Recolher painel lateral", exact: true })
    .click();
  await expect(page.locator(".sidebar-rail")).toBeVisible();
  await page
    .locator(".sidebar-rail")
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Configurações" }),
  ).toBeVisible();
  await expect.poll(() => invoke("browser_native_visibility")).toBe(false);
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.screenshot({ path: path.join(dir, "rail.png") });
  report.checks.push("Icon rail opens settings above native mini browser.");
  expect((await invoke("games_snapshot")).phase).toBe("stopped");
  await invoke("games_stop");
  expect((await invoke("games_snapshot")).phase).toBe("stopped");
  report.passed = true;
} catch (e) {
  report.error = String(e.stack || e);
  report.notice = await page
    ?.locator(".toast")
    .allTextContents()
    .catch(() => []);
  if (page)
    await page
      .screenshot({ path: path.join(dir, "failure.png") })
      .catch(() => {});
  process.exitCode = 1;
} finally {
  if (isolated)
    await invoke("close_panel", { behavior: "exit" }).catch(() => {});
  await browser?.close().catch(() => {});
  if (isolated && child?.exitCode === null) child.kill();
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
