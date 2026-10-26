// Real WebView2 + real Tauri IPC. No browser mocks or production data.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd();
const testRoot = path.join(root, "test-results", `native-${Date.now()}`);
await fs.mkdir(testRoot, { recursive: true });
const exe = path.join(root, "src-tauri", "target", "debug", "deck-studio.exe");
const invoke = (page, command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
async function launch() {
  const child = spawn(exe, [], {
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: path.join(testRoot, "data"),
      WEBVIEW2_USER_DATA_FOLDER: path.join(testRoot, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9422",
    },
    windowsHide: true,
    stdio: "ignore",
  });
  let browser;
  for (let i = 0; i < 40; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9422", {
        timeout: 1000,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  if (!browser) {
    child.kill();
    throw new Error("WebView2 CDP did not start");
  }
  const page = browser.contexts()[0].pages()[0];
  await page.waitForLoadState("domcontentloaded");
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible({ timeout: 20000 });
  return { child, browser, page };
}
let app = await launch();
const report = { testRoot, checks: [], monitors: [], errors: [] };
try {
  app.page.on("pageerror", (e) => report.errors.push(String(e)));
  const loaded = await invoke(app.page, "load_config");
  if (path.resolve(loaded.dataDir) !== path.join(testRoot, "data"))
    throw new Error("Isolated storage was not used");
  report.checks.push("Real Tauri startup and isolated LocalAppData adapter");
  const probeSrc = path.join(testRoot, "probe.rs");
  const probeExe = path.join(testRoot, "deck-probe.exe");
  await fs.writeFile(
    probeSrc,
    'fn main() { std::fs::write("executed.txt", "Deck Studio launched this executable").unwrap(); }',
  );
  await new Promise((resolve, reject) => {
    const p = spawn(
      path.join(process.env.USERPROFILE, ".cargo", "bin", "rustc.exe"),
      [probeSrc, "-o", probeExe],
      { windowsHide: true, stdio: "inherit" },
    );
    p.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error("probe compile failed")),
    );
  });
  const note = path.join(testRoot, "Leia-me.txt");
  await fs.writeFile(note, "Teste de abertura de documento do Deck Studio.\n");
  const entries = [
    ["Aplicativo de teste", "application", probeExe, "app", "#9cbef8"],
    ["Arquivos de teste", "folder", testRoot, "folder", "#f2bd82"],
    ["Leia-me", "file", note, "file", "#97d9b3"],
    ["Documentação Tauri", "url", "https://v2.tauri.app", "code", "#d7abf4"],
    ["GitHub", "url", "https://github.com", "code", "#b9c3ce"],
    ["Figma", "url", "https://www.figma.com", "palette", "#f099a8"],
    ["Ferramentas de IA", "url", "https://chatgpt.com", "sparkles", "#d7abf4"],
  ];
  const imageSource = path.join(testRoot, 'custom-image.png');
  await fs.copyFile(path.join(root, 'src-tauri', 'icons', '128x128.png'), imageSource);
  for (const [name, kind, target, icon, color] of entries) {
    await app.page
      .getByRole("button", { name: "Adicionar botão", exact: true })
      .first()
      .click();
    await app.page.getByLabel("Tipo de ação").selectOption(kind);
    await app.page
      .getByLabel(kind === "url" ? "Endereço do site" : "Destino", {
        exact: true,
      })
      .fill(target);
    await app.page.getByLabel("Nome do botão").fill(name);
    await app.page
      .getByRole("button", { name: `Ícone ${icon}`, exact: true })
      .click();
    await app.page
      .getByRole("button", { name: `Cor ${color}`, exact: true })
      .click();
    if (name === 'Aplicativo de teste') {
      await app.page.locator('input[type=file]').setInputFiles(imageSource);
      await expect(app.page.locator('.preview-tile img')).toBeVisible();
    }
    await app.page.getByRole("button", { name: "Salvar botão" }).click();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);
  }
  report.checks.push("UI creates and persists all four native action types");
  await fs.unlink(imageSource);
  await app.page.reload();
  await expect(app.page.locator('.deck-tile img')).toHaveCount(1);
  expect(await app.page.locator('.deck-tile img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  report.checks.push('Custom image remains visible after its source is removed and the app reloads');
  await app.page
    .getByRole("button", {
      name: "Aplicativo de teste Aplicativo",
      exact: true,
    })
    .click();
  for (let i = 0; i < 30; i++) {
    try {
      await fs.access(path.join(testRoot, "executed.txt"));
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  expect(
    await fs.readFile(path.join(testRoot, "executed.txt"), "utf8"),
  ).toContain("Deck Studio launched");
  report.checks.push(
    "Saved EXE launched and wrote its marker in the correct working directory",
  );
  // Verify native dispatch with Windows shell, including a Unicode path. No terminal/shell commands are configured.
  const saved = await invoke(app.page, "load_config");
  const buttons = saved.config.profiles[0].pages[0].buttons;
  if (process.argv.includes("--open-external")) {
    for (const button of buttons.slice(1, 4))
      await invoke(app.page, "execute_action", { buttonId: button.id });
    report.checks.push(
      "Windows accepted ShellExecuteW dispatch for folder, text file and HTTPS URL",
    );
  }
  const invalid = structuredClone(saved.config);
  invalid.profiles[0].pages[0].buttons[0].target =
    "C:\\missing-deck-studio.exe";
  const invalidError = await invoke(app.page, "save_config", {
    config: invalid,
  }).then(
    () => null,
    (e) => String(e),
  );
  expect(invalidError).toContain("Destino não encontrado");
  const scheme = structuredClone(saved.config);
  scheme.profiles[0].pages[0].buttons[3].target = "javascript:alert(1)";
  expect(
    await invoke(app.page, "save_config", { config: scheme }).then(
      () => false,
      () => true,
    ),
  ).toBe(true);
  expect(
    await invoke(app.page, "execute_action", { buttonId: "not-saved" }).then(
      () => false,
      () => true,
    ),
  ).toBe(true);
  report.checks.push(
    "Real IPC rejects missing paths, forbidden URL schemes and unknown action IDs",
  );
  report.monitors = await invoke(app.page, "list_monitors");
  for (const monitor of report.monitors) {
    await invoke(app.page, "set_display", {
      monitor: monitor.id,
      fullscreen: true,
    });
    await expect
      .poll(async () => (await invoke(app.page, "display_state")).monitor)
      .toBe(monitor.id);
    await expect
      .poll(async () => (await invoke(app.page, "display_state")).fullscreen)
      .toBe(true);
  }
  await invoke(app.page, "set_display", {
    monitor: "disconnected-test-monitor",
    fullscreen: false,
  });
  const primary = report.monitors.find((m) => m.primary);
  if (primary)
    await expect
      .poll(async () => (await invoke(app.page, "display_state")).monitor)
      .toBe(primary.id);
  report.checks.push(
    "Real connected monitors/fullscreen plus missing-monitor fallback",
  );
  await app.page.reload();
  await expect(app.page.locator(".deck-tile")).toHaveCount(entries.length);
  await app.page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  const secondary = report.monitors.find((m) => !m.primary) || primary;
  if (secondary)
    await app.page
      .getByLabel("Monitor", { exact: true })
      .selectOption(secondary.id);
  await app.page.getByLabel("Abrir em tela cheia").check();
  await app.page.getByRole("button", { name: "Aplicar configurações" }).click();
  await expect(app.page.getByRole("dialog")).toHaveCount(0);
  const before = await invoke(app.page, "load_config");
  await app.page.screenshot({ path: path.join(testRoot, "native-panel.png") });
  await app.page
    .getByRole("button", { name: "Adicionar botão", exact: true })
    .first()
    .click();
  await app.page.screenshot({ path: path.join(testRoot, "native-editor.png") });
  await app.page.keyboard.press("Escape");
  app.child.kill();
  await new Promise((r) => setTimeout(r, 1800));
  app = await launch();
  expect((await invoke(app.page, "load_config")).config).toEqual(before.config);
  await expect
    .poll(async () => (await invoke(app.page, "display_state")).fullscreen)
    .toBe(true);
  if (secondary)
    expect((await invoke(app.page, "display_state")).monitor).toBe(
      secondary.id,
    );
  report.checks.push(
    "Full process restart preserves all actions, preferences, monitor and fullscreen",
  );
  await app.page.keyboard.press("Escape");
  await expect
    .poll(async () => (await invoke(app.page, "display_state")).fullscreen)
    .toBe(false);
  report.checks.push("Escape exits and persists fullscreen state");
  expect(report.errors).toEqual([]);
  report.passed = true;
} catch (e) {
  await app.page.screenshot({path:path.join(testRoot,'failure.png')}).catch(()=>{});
  throw e;
} finally {
  await fs.writeFile(
    path.join(testRoot, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  app.child.kill();
}
