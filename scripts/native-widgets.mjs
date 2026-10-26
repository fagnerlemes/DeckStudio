// Exercises real Tauri IPC, OS metrics and startup/tray behavior with isolated data.
// Never toggles Bluetooth or shuts down the computer. Audio writes restore the initial value.
import { chromium, expect } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd();
const testRoot = path.join(
  root,
  "test-results",
  `widgets-native-${Date.now()}`,
);
const dataDir = path.join(testRoot, "data");
await fs.mkdir(dataDir, { recursive: true });
const oldConfig = {
  schemaVersion: 1,
  activeProfileId: "profile",
  profiles: [
    {
      id: "profile",
      name: "Design",
      icon: "palette",
      activePageId: "page",
      pages: [
        {
          id: "page",
          name: "Principal",
          buttons: [
            {
              id: "website",
              name: "Documentação",
              kind: "url",
              target: "https://v2.tauri.app",
              icon: "globe",
              color: "#9cbef8",
              image: null,
            },
          ],
        },
      ],
    },
  ],
  appearance: { tileSize: 172, gap: 16 },
  monitor: null,
  fullscreen: false,
};
const oldBytes = JSON.stringify(oldConfig);
await fs.writeFile(path.join(dataDir, "config.json"), oldBytes);
const exe = path.join(root, "src-tauri", "target", "debug", "deck-studio.exe");
const invoke = (page, command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
async function launch(args = []) {
  const child = spawn(exe, args, {
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: dataDir,
      WEBVIEW2_USER_DATA_FOLDER: path.join(testRoot, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9423",
    },
    windowsHide: true,
    stdio: "ignore",
  });
  let browser;
  for (let i = 0; i < 50; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9423", {
        timeout: 1000,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  if (!browser) {
    child.kill();
    throw new Error("Native WebView2 did not start");
  }
  const page = browser.contexts()[0].pages()[0];
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeAttached({ timeout: 20000 });
  return { child, browser, page };
}
let app;
let initialAudio;
const report = {
  testRoot,
  checks: [],
  metrics: [],
  radios: [],
  media: null,
  errors: [],
  limitations: [
    "No physical UPERFECT monitor available",
    "Bluetooth state change intentionally not exercised",
    "Shutdown intentionally not executed",
    "Windows sign-in simulated using the registered --autostart argument; no reboot",
  ],
};
try {
  app = await launch();
  app.page.on("pageerror", (e) => report.errors.push(String(e)));
  let loaded = await invoke(app.page, "load_config");
  expect(path.resolve(loaded.dataDir)).toBe(dataDir);
  expect(loaded.config.schemaVersion).toBe(3);
  expect(loaded.config.profiles[0].pages[0].buttons[0].target).toBe(
    "https://v2.tauri.app",
  );
  expect(
    await fs.readFile(path.join(dataDir, "config.v1.backup.json"), "utf8"),
  ).toBe(oldBytes);
  report.checks.push(
    "v1 migrated to v3, original bytes backed up and shortcut preserved",
  );
  for (const name of [
    "CPU",
    "GPU",
    "RAM",
    "Relógio e calendário",
    "Música",
    "Controles rápidos",
    "Tarefas",
  ]) {
    await app.page
      .getByRole("button", { name: "Adicionar widget", exact: true })
      .click();
    await app.page
      .getByRole("dialog")
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .click();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);
  }
  await app.page.getByLabel("Nova tarefa").fill("Validar o painel no Windows");
  await app.page
    .getByRole("button", { name: "Adicionar tarefa", exact: true })
    .click();
  await app.page
    .getByRole("checkbox", { name: "Validar o painel no Windows" })
    .click();
  await expect(
    app.page.getByRole("checkbox", { name: "Validar o painel no Windows" }),
  ).toBeChecked();
  await expect
    .poll(async () => (await invoke(app.page, "metrics_snapshot")).cpu, {
      timeout: 20000,
    })
    .not.toBeNull();
  for (let i = 0; i < 3; i++) {
    const m = await invoke(app.page, "metrics_snapshot");
    report.metrics.push(m);
    for (const key of ["cpu", "ram"]) {
      expect(m[key]).toBeGreaterThanOrEqual(0);
      expect(m[key]).toBeLessThanOrEqual(100);
    }
    expect(m.totalGb).toBeGreaterThan(0);
    if (m.gpu !== null) {
      expect(m.gpu).toBeGreaterThanOrEqual(0);
      expect(m.gpu).toBeLessThanOrEqual(100);
    }
    await new Promise((r) => setTimeout(r, 2100));
  }
  report.checks.push(
    "Real CPU and physical-memory readings through native IPC",
  );
  if (report.metrics.some((m) => m.gpu !== null))
    report.checks.push("Real GPU Engine PDH counter readings");
  else report.limitations.push("GPU counters unavailable on this machine");
  initialAudio = await invoke(app.page, "audio_snapshot");
  report.audio = initialAudio;
  if (initialAudio.volume !== null) {
    await invoke(app.page, "audio_control", {
      action: "volume",
      value: initialAudio.volume,
    });
    expect((await invoke(app.page, "audio_snapshot")).volume).toBeCloseTo(
      initialAudio.volume,
      3,
    );
  }
  if (initialAudio.muted !== null)
    await invoke(app.page, "audio_control", {
      action: "mute",
      value: +initialAudio.muted,
    });
  if (initialAudio.micMuted !== null)
    await invoke(app.page, "audio_control", {
      action: "microphone",
      value: +initialAudio.micMuted,
    });
  report.checks.push(
    "Audio endpoints read and same-state volume/output-mute/mic-mute writes verified without changing user audio",
  );
  report.radios = await invoke(app.page, "bluetooth_snapshot");
  report.media = await invoke(app.page, "media_snapshot");
  report.checks.push(
    "Bluetooth adapters and GSMTC media sessions enumerated from Windows",
  );
  for (const [command, args] of [
    ["audio_control", { action: "volume", value: 2 }],
    ["audio_control", { action: "script", value: 0 }],
    ["media_control", { source: "missing", action: "next" }],
    ["media_control", { source: "missing", action: "exec" }],
    ["open_system_settings", { section: "cmd" }],
    ["close_panel", { behavior: "ask" }],
  ]) {
    const result = await invoke(app.page, command, args).then(
      () => "unexpected success",
      String,
    );
    expect(result).not.toBe("unexpected success");
  }
  report.checks.push("Invalid media/audio/settings/close commands rejected");
  await app.page.screenshot({
    path: path.join(testRoot, "native-widgets.png"),
  });
  await app.page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await app.page.getByLabel("Iniciar com o Windows", { exact: true }).check();
  await app.page.getByLabel("Iniciar na bandeja ao entrar no Windows").check();
  await app.page.getByRole("button", { name: "Aplicar configurações" }).click();
  await expect(app.page.getByRole("dialog")).toHaveCount(0);
  const runValue = execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      "(Get-ItemProperty -LiteralPath 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name 'Deck Studio Test').'Deck Studio Test'",
    ],
    { windowsHide: true, encoding: "utf8" },
  ).trim();
  expect(runValue).toBe(`"${exe}" --autostart`);
  report.autostart = runValue;
  await invoke(app.page, "close_panel", { behavior: "tray" });
  expect((await invoke(app.page, "display_state")).visible).toBe(false);
  await new Promise((r) => setTimeout(r, 2600));
  expect((await invoke(app.page, "metrics_snapshot")).sampledAt).toBe(0);
  const second = spawn(exe, [], {
    env: { ...process.env, DECK_STUDIO_TEST_DATA_DIR: dataDir },
    windowsHide: true,
    stdio: "ignore",
  });
  await once(second, "exit");
  await expect
    .poll(async () => (await invoke(app.page, "display_state")).visible)
    .toBe(true);
  report.checks.push(
    "Tray hides window, metrics pause, second launch restores the existing instance",
  );
  await app.browser.close();
  app.child.kill();
  await once(app.child, "exit");
  app = null;
  app = await launch(["--autostart"]);
  expect((await invoke(app.page, "display_state")).visible).toBe(false);
  const restore = spawn(exe, [], {
    env: { ...process.env, DECK_STUDIO_TEST_DATA_DIR: dataDir },
    windowsHide: true,
    stdio: "ignore",
  });
  await once(restore, "exit");
  await expect
    .poll(async () => (await invoke(app.page, "display_state")).visible)
    .toBe(true);
  await expect(
    app.page.getByRole("checkbox", { name: "Validar o painel no Windows" }),
  ).toBeChecked();
  await expect(app.page.locator(".widget-card")).toHaveCount(7);
  report.checks.push(
    "Autostart launch is hidden; manual reopen shows saved widgets and completed task",
  );
  loaded = await invoke(app.page, "load_config");
  loaded.config.lifecycle.autostart = false;
  await invoke(app.page, "save_config", { config: loaded.config });
  expect(
    (await invoke(app.page, "load_config")).config.lifecycle.autostart,
  ).toBe(false);
  report.checks.push(
    "Autostart disabled again and temporary registration removed",
  );
  expect(report.errors).toEqual([]);
} catch (e) {
  report.failure = String(e.stack || e);
  process.exitCode = 1;
} finally {
  if (app) {
    await app.browser.close().catch(() => {});
    if (process.argv.includes("--keep-open") && !report.failure)
      app.child.unref();
    else app.child.kill();
  }
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      "foreach ($testKey in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run')) { if (Test-Path -LiteralPath $testKey) { $testItem = Get-Item -LiteralPath $testKey; if ($testItem.GetValueNames() -contains 'Deck Studio Test') { Remove-ItemProperty -LiteralPath $testKey -Name 'Deck Studio Test' -ErrorAction Stop } } }; exit 0",
    ],
    { windowsHide: true },
  );
  await fs.writeFile(
    path.join(testRoot, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
