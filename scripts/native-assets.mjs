// Isolated native integration checks: migration, icon extraction, backup, missing-target repair and icon catalog.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  dir = path.join(root, "test-results", `assets-native-${Date.now()}`),
  data = path.join(dir, "data"),
  backupPath = path.join(dir, "backup.json");
await fs.mkdir(data, { recursive: true });
const config = {
  schemaVersion: 3,
  activeProfileId: "p",
  profiles: [
    {
      id: "p",
      name: "Design",
      icon: "palette",
      activePageId: "pg",
      pages: [
        {
          id: "pg",
          name: "Principal",
          buttons: [
            {
              id: "missing",
              name: "Aplicativo movido",
              kind: "application",
              target: "C:\\DeckStudioMissingTest\\missing.exe",
              icon: "app",
              color: "#ffad35",
              image: null,
            },
          ],
          widgets: [
            {
              id: "tasks",
              kind: "tasks",
              placement: "bottom",
              tasks: [{ id: "t1", text: "Tarefa preservada", done: true }],
              source: null,
            },
          ],
        },
      ],
    },
  ],
  appearance: { tileSize: 172, gap: 16 },
  monitor: null,
  fullscreen: false,
  lifecycle: { closeBehavior: "ask", autostart: false, startMinimized: false },
};
const original = JSON.stringify(config);
await fs.writeFile(path.join(data, "config.json"), original);
const child = spawn(
  path.join(root, "src-tauri/target/debug/deck-studio.exe"),
  [],
  {
    windowsHide: true,
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      DECK_STUDIO_TEST_BACKUP_PATH: backupPath,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9435",
    },
  },
);
let browser, page;
const report = { checks: [], dir };
try {
  for (let i = 0; i < 60; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9435", {
        timeout: 700,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  if (!browser) throw Error("No WebView2");
  await expect
    .poll(() =>
      browser
        .contexts()
        .flatMap((c) => c.pages())
        .some((p) => p.url().includes("tauri.localhost")),
    )
    .toBe(true);
  page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => p.url().includes("tauri.localhost"));
  const invoke = (command, args = {}) =>
    page.evaluate(
      ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
      { command, args },
    );
  await expect(
    page.getByText("Corrigir destino", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Aplicativo movido Corrigir destino" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Editar botão" }),
  ).toBeVisible();
  await page
    .getByLabel("Destino", { exact: true })
    .fill("C:\\Windows\\System32\\notepad.exe");
  await page
    .getByRole("button", { name: "Ícone do aplicativo", exact: true })
    .click();
  await expect(page.locator(".preview-tile img")).toHaveAttribute(
    "src",
    /^data:image\/png;base64,/,
  );
  await page.getByRole("button", { name: "Salvar botão" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Corrigir destino", { exact: true })).toHaveCount(
    0,
  );
  let cfg = (await invoke("load_config")).config;
  expect(cfg.schemaVersion).toBe(6);
  expect(cfg.appearance.blur).toBe(32);
  expect(
    await fs.readFile(path.join(data, "config.v3.backup.json"), "utf8"),
  ).toBe(original);
  expect(cfg.profiles[0].pages[0].buttons[0].image.length).toBeGreaterThan(300);
  report.checks.push(
    "v3 migration preserves original bytes; missing path is marked and repaired; native executable icon is a persisted PNG",
  );
  // Set a deliberately empty-space position and export all assets.
  cfg.profiles[0].pages[0].layout.missing = { x: 14, y: 6, w: 3, h: 3 };
  cfg.appearance.background = "#8b36ed";
  cfg.appearance.glow = 95;
  cfg.appearance.blur = 0;
  await invoke("save_config", { config: cfg });
  expect(await invoke("export_backup")).toBe(backupPath);
  const exported = await invoke("read_backup");
  expect(exported.config).toEqual(cfg);
  cfg.profiles[0].name = "Alterado";
  await invoke("save_config", { config: cfg });
  exported.config.monitor = "not-connected";
  exported.config.fullscreen = true;
  exported.config.lifecycle.autostart = true;
  const restored = await invoke("restore_backup", { backup: exported });
  expect(restored.profiles[0].name).toBe("Design");
  expect(restored.monitor).toBeNull();
  expect(restored.fullscreen).toBe(false);
  expect(restored.lifecycle.autostart).toBe(false);
  expect(restored.appearance.blur).toBe(0);
  expect(restored.profiles[0].pages[0].layout.missing).toEqual({
    x: 14,
    y: 6,
    w: 3,
    h: 3,
  });
  expect(restored.profiles[0].pages[0].widgets[0].tasks[0].done).toBe(true);
  expect(
    (await fs.readdir(data)).some((n) =>
      n.startsWith("config.before-restore-"),
    ),
  ).toBe(true);
  await expect(
    invoke("restore_backup", { backup: { ...exported, format: "foreign" } }),
  ).rejects.toThrow();
  report.checks.push(
    "Backup export/read/restore retains layout holes, embedded icon, tasks and theme; preserves local startup/monitor; saves prior configuration; rejects invalid backup",
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Oceano", exact: true }).click();
  await page.getByRole("slider", { name: "Desfoque do fundo" }).fill("60");
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await expect
    .poll(
      async () => (await invoke("load_config")).config.appearance.background,
    )
    .toBe("#009bc4");
  expect((await invoke("load_config")).config.appearance.blur).toBe(60);
  const invalidBlur = structuredClone((await invoke("load_config")).config);
  invalidBlur.appearance.blur = 61;
  await expect(invoke("save_config", { config: invalidBlur })).rejects.toThrow(
    /desfoque/,
  );
  report.checks.push(
    "Blur defaults from older schema, zero survives backup restore, 60 persists from settings and out-of-range 61 is rejected",
  );
  await page
    .getByRole("button", { name: "Aplicativo movido", exact: true })
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Editar botão" }).click();
  await page
    .getByRole("button", { name: "Buscar ícones", exact: true })
    .click();
  await page.getByLabel("Buscar ícones online").fill("photoshop");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.locator(".online-icon img").first()).toBeVisible({
    timeout: 20000,
  });
  await page.locator(".online-icon:not([disabled])").first().click();
  await page.getByRole("button", { name: "Salvar botão" }).click();
  const online = (await invoke("load_config")).config.profiles[0].pages[0]
    .buttons[0];
  expect(online.image).toMatch(/^data:image\/png;base64,/);
  expect(online.iconSource).toContain(":");
  report.checks.push(
    "Actual Iconify search and SVG-to-PNG conversion work through packaged CSP; selected icon and attribution saved offline; theme persists",
  );
  await page.screenshot({ path: path.join(dir, "panel.png") });
  report.passed = true;
} catch (e) {
  report.failure = String(e.stack || e);
  await page
    ?.screenshot({ path: path.join(dir, "failure.png") })
    .catch(() => {});
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
  child.kill();
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
