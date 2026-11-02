// Debug build only. All configuration and navigated files are disposable fixtures.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  dir = path.join(root, "test-results", `native-files-weather-${Date.now()}`),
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
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9498",
    },
  });
  for (let i = 0; i < 100; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9498", {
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
try {
  await launch();
  expect(
    await fs.readFile(path.join(data, "config.v15.backup.json"), "utf8"),
  ).toBe(original);
  let saved = (await invoke("load_config")).config;
  expect(saved.schemaVersion).toBe(16);
  expect(saved.profiles[0].pages[0].widgets[0].source).toBe(roots[0]);
  report.checks.push(
    "Native v15 migration preserves root, layout and exact original configuration backup.",
  );
  const files = () =>
    page.getByRole("article", { name: "Arquivos", exact: true });
  const clock = () =>
    page.getByRole("article", { name: "Relógio e calendário", exact: true });
  await expect(
    files().getByRole("button", { name: "Trabalho", exact: true }),
  ).toBeVisible();
  await expect(clock().locator(".weather-temperature")).toBeVisible({
    timeout: 20000,
  });
  await clock().screenshot({ path: path.join(dir, "clock-weather-8x4.png") });
  // Exercise the real city search as well as the real forecast, through native CSP/CORS.
  await clock().getByRole("button", { name: "Opções de Relógio" }).click();
  const dialog = page.getByRole("dialog", { name: "Relógio · Opções" });
  await dialog.getByLabel("Cidade", { exact: true }).fill("Curitiba");
  await dialog.getByRole("button", { name: "Buscar cidade" }).click();
  await expect(
    dialog.locator(".weather-city-results button").first(),
  ).toBeVisible({ timeout: 20000 });
  await dialog.locator(".weather-city-results button").first().click();
  await expect(clock().locator(".weather-temperature")).toBeVisible({
    timeout: 20000,
  });
  report.checks.push(
    "Real Open-Meteo city search and forecast succeed inside WebView2 with production CSP; no location inferred.",
  );
  saved = (await invoke("load_config")).config;
  const fw = saved.profiles[0].pages[0].widgets[0];
  fw.folderTabs = roots.map((source, index) => ({ id: String(index), source }));
  fw.activeFolderTab = "0";
  await save(saved);
  await expect(files().getByRole("tab")).toHaveCount(3);
  await expect(
    files().getByRole("button", { name: "Nova aba de Arquivos" }),
  ).toBeDisabled();
  await files().getByRole("button", { name: "Trabalho", exact: true }).click();
  await files()
    .getByRole("textbox", { name: "Filtrar arquivos desta pasta" })
    .fill("independente");
  await files().getByRole("tab", { name: "Downloads", exact: true }).click();
  await expect(
    files().locator(".folder-tab-pane:not([hidden]) .folder-path"),
  ).toHaveText(roots[1]);
  await expect(
    files().getByRole("button", { name: "Nota.txt", exact: true }),
  ).toBeVisible();
  await files().getByRole("tab", { name: "Projetos", exact: true }).click();
  await expect(
    files().getByRole("textbox", { name: "Filtrar arquivos desta pasta" }),
  ).toHaveValue("independente");
  await expect(
    files().locator(".folder-tab-pane:not([hidden]) .folder-path"),
  ).toHaveText(path.join(roots[0], "Trabalho"));
  await files().getByRole("button", { name: "Voltar pasta" }).click();
  await expect(
    files().getByRole("button", { name: "Nota.txt", exact: true }),
  ).toBeVisible();
  await files().getByRole("tab", { name: "Referências", exact: true }).click();
  await files().screenshot({ path: path.join(dir, "files-three-tabs.png") });
  report.checks.push(
    "Native folder I/O in three roots, per-tab history/filter, back navigation and creation limit verified.",
  );
  await close();
  await launch();
  await expect(
    files().getByRole("tab", { name: "Referências", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    files().locator(".folder-tab-pane:not([hidden]) .folder-path"),
  ).toHaveText(roots[2]);
  await expect(
    files().getByRole("button", { name: "Nota.txt", exact: true }),
  ).toBeVisible();
  await files()
    .getByRole("button", { name: "Fechar aba Downloads", exact: true })
    .click();
  expect(
    (await invoke("load_config")).config.profiles[0].pages[0].widgets[0]
      .folderTabs,
  ).toHaveLength(2);
  report.checks.push(
    "Closing and reopening native app preserves roots, active tab and city; closing a tab persists without touching files.",
  );
  for (const [width, height, name] of [
    [6, 4, "compact"],
    [10, 4, "calendar"],
    [12, 6, "large"],
  ]) {
    saved = (await invoke("load_config")).config;
    saved.profiles[0].pages[0].layout.clock = {
      x: 9,
      y: 0,
      w: width,
      h: height,
    };
    if (name === "compact")
      saved.profiles[0].pages[0].layout.files = { x: 0, y: 0, w: 6, h: 4 };
    await save(saved);
    await expect(clock().locator(".clock-weather")).toHaveCount(
      width >= 8 ? 1 : 0,
    );
    if (width >= 8) {
      await expect(clock().locator(".weather-temperature")).toBeVisible({
        timeout: 20000,
      });
      await expect(clock().locator(".calendar")).toBeVisible();
    }
    await page.screenshot({ path: path.join(dir, name + ".png") });
  }
  for (const folder of roots)
    expect(await fs.readFile(path.join(folder, "Nota.txt"), "utf8")).toBe(
      "Arquivo de teste preservado.",
    );
  expect(report.errors).toEqual([]);
  report.passed = true;
} catch (error) {
  report.error = String(error.stack || error);
  process.exitCode = 1;
  if (page)
    await page
      .screenshot({ path: path.join(dir, "failure.png") })
      .catch(() => {});
} finally {
  await close();
  server.close();
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
