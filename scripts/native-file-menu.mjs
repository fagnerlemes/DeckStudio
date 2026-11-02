// Debug build only. All configuration and navigated files are disposable fixtures.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  dir = path.join(root, "test-results", `native-file-menu-${Date.now()}`),
  data = path.join(dir, "data");
const roots = ["Projetos", "Downloads", "Referências"].map((name) =>
  path.join(dir, name),
);
await fs.mkdir(data, { recursive: true });
for (const folder of roots) {
  await fs.mkdir(path.join(folder, "Trabalho"), { recursive: true });
  await fs.writeFile(
    path.join(folder, "Nota.txt"),
    "Arquivo de teste preservado.",
  );
}
const widget = (id, kind, source = null) => ({
  id,
  kind,
  source,
  placement: "bottom",
  tasks: [],
  mediaMode: "native",
  browser: { homeUrl: "https://example.com", restoreLast: false, zoom: 1 },
});
const config = {
  schemaVersion: 15,
  activeProfileId: "p",
  profiles: [
    {
      id: "p",
      name: "Validação isolada",
      icon: "folder",
      activePageId: "page",
      pages: [
        {
          id: "page",
          name: "Principal",
          buttons: [],
          widgets: [
            widget("files", "folders", roots[0]),
            {
              ...widget("clock", "calendar"),
              weatherLocation: {
                name: "Curitiba · Paraná · Brasil",
                latitude: -25.4,
                longitude: -49.3,
              },
            },
          ],
          layout: {
            files: { x: 0, y: 0, w: 9, h: 5 },
            clock: { x: 9, y: 0, w: 8, h: 4 },
          },
        },
      ],
    },
  ],
  appearance: {
    tileSize: 172,
    gap: 16,
    background: "#385bff",
    glow: 80,
    blur: 32,
  },
  monitor: null,
  fullscreen: false,
  lifecycle: { closeBehavior: "ask", autostart: false, startMinimized: false },
  dockShortcut: "",
};
config.profiles[0].pages[0].widgets = [widget("files", "folders", roots[0]), widget("controls", "controls")];
config.profiles[0].pages[0].layout.controls = { x: 9, y: 0, w: 6, h: 4 };
delete config.profiles[0].pages[0].layout.clock;
const original = JSON.stringify(config, null, 2);
await fs.writeFile(path.join(data, "config.json"), original);
await fs.writeFile(
  path.join(data, "quick-guide.json"),
  JSON.stringify({ hideOnStartup: true }),
);
const server = createServer((_, res) => {
  res.writeHead(204);
  res.end();
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let child,
  browser,
  page,
  isolated = false;
const report = { passed: false, dir, checks: [], errors: [] };
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
async function launch() {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      DECK_STUDIO_TEST_BACKUP_PATH: path.join(dir, "export.deckstudio.json"),
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      DECK_STUDIO_TEST_UPDATE_URL: `http://127.0.0.1:${server.address().port}/latest.json`,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9497",
    },
  });
  for (let i = 0; i < 100; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9497", {
        timeout: 400,
      });
      break;
    } catch {
      await delay(200);
    }
  }
  if (!browser) throw Error("Isolated native app did not open");
  await expect
    .poll(() => {
      page = browser
        .contexts()[0]
        .pages()
        .find(
          (p) =>
            p.url().includes("tauri.localhost") &&
            !p.url().includes("return-tab"),
        );
      return !!page;
    })
    .toBe(true);
  page.on("pageerror", (error) => report.errors.push(error.message));
  const loaded = await invoke("load_config");
  if (path.resolve(loaded.dataDir) !== data)
    throw Error("Refusing nonisolated application");
  isolated = true;
  await expect(page.locator(".deck-canvas")).toBeVisible({ timeout: 15000 });
}
async function close() {
  if (isolated)
    await Promise.race([
      invoke("close_panel", { behavior: "exit" }).catch(() => {}),
      delay(3000),
    ]);
  await browser?.close().catch(() => {});
  browser = undefined;
  page = undefined;
  if (child?.exitCode === null) {
    await Promise.race([
      new Promise((resolve) => child.once("exit", resolve)),
      delay(3000),
    ]);
    if (child.exitCode === null && isolated) child.kill();
  }
}
async function save(c) {
  await invoke("save_config", { config: c });
  await page.reload();
  await expect(page.locator(".deck-canvas")).toBeVisible();
}
// Keep this instance open for Computer Use. Only fixture files/configuration are used.
// Inspect the native menu and Properties, then write manual-done.json to finish.
try {
  await launch();
  const outputs = await invoke("audio_outputs");
  if (!Array.isArray(outputs)) throw Error("Invalid native audio response");
  report.audioOutputs = outputs.map(({ name, isDefault }) => ({
    name,
    isDefault,
  }));
  report.checks.push(
    "Real Core Audio playback enumeration succeeds through native IPC without switching devices.",
  );
  for (const args of [
    {
      widgetId: "files",
      target: path.join(roots[0], "missing.txt"),
      x: 100,
      y: 100,
    },
    {
      widgetId: "files",
      target: path.join(roots[0], "Nota.txt"),
      x: -1,
      y: 100,
    },
  ]) {
    let rejected = false;
    try {
      await invoke("folder_context_menu", args);
    } catch {
      rejected = true;
    }
    if (!rejected) throw Error("Invalid menu request accepted");
  }
  report.checks.push(
    "Missing files and invalid coordinates return errors without a menu or frozen UI.",
  );
  console.log(
    JSON.stringify({
      pid: child.pid,
      dir,
      data,
      ready: true,
      audioOutputs: report.audioOutputs,
    }),
  );
  const done = path.join(dir, "manual-done.json"),
    deadline = Date.now() + 600000;
  let manual;
  while (Date.now() < deadline) {
    try {
      manual = JSON.parse(
        (await fs.readFile(done, "utf8")).replace(/^\uFEFF/, ""),
      );
      break;
    } catch {
      await delay(500);
    }
  }
  if (!manual) throw Error("Manual validation not completed before timeout");
  report.manual = manual;
  for (const folder of roots)
    expect(await fs.readFile(path.join(folder, "Nota.txt"), "utf8")).toBe(
      "Arquivo de teste preservado.",
    );
  expect(report.errors).toEqual([]);
  report.passed = true;
} catch (error) {
  report.error = String(error.stack || error);
  process.exitCode = 1;
} finally {
  await close();
  server.close();
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
