// Run only with explicit permission to skip/pause the user's current YouTube Music session.
// Controls the Deck Studio test window, never automates the external music website.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import path from "node:path";
if (!process.argv.includes("--authorized-playback"))
  throw new Error("Playback testing requires explicit user authorization.");
const root = process.cwd();
const mode = process.argv.includes("--native") ? "native" : "keys";
const testRoot = path.join(root, "test-results", `media-native-${Date.now()}`);
const dataDir = path.join(testRoot, "data");
await fs.mkdir(dataDir, { recursive: true });
const config = {
  schemaVersion: 2,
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
            "Photoshop",
            "Illustrator",
            "Premiere",
            "VS Code",
            "Trello",
            "Drive",
            "Navegador",
            "Música",
            "Documentos",
            "Downloads",
            "Terminal",
            "Projetos",
          ].map((name, i) => ({
            id: `fixture-${i}`,
            name,
            kind: "url",
            target: "https://example.org",
            icon: [
              "palette",
              "palette",
              "video",
              "code",
              "work",
              "folder",
              "globe",
              "music",
              "folder",
              "folder",
              "terminal",
              "layers",
            ][i],
            color: [
              "#9cbef8",
              "#f2bd82",
              "#d7abf4",
              "#9cbef8",
              "#9cbef8",
              "#97d9b3",
            ][i % 6],
            image: null,
          })),
          widgets: [
            "cpu",
            "gpu",
            "ram",
            "calendar",
            "media",
            "controls",
            "tasks",
          ].map((kind) => ({
            id: kind,
            kind,
            placement: ["cpu", "gpu", "ram", "calendar"].includes(kind)
              ? "top"
              : "bottom",
            tasks: [],
            source: null,
          })),
        },
      ],
    },
  ],
  appearance: { tileSize: 172, gap: 16 },
  monitor: null,
  fullscreen: false,
  lifecycle: { closeBehavior: "ask", autostart: false, startMinimized: false },
};
await fs.writeFile(path.join(dataDir, "config.json"), JSON.stringify(config));
const exe = path.join(root, "src-tauri/target/debug/deck-studio.exe");
const env = {
  ...process.env,
  DECK_STUDIO_TEST_DATA_DIR: dataDir,
  WEBVIEW2_USER_DATA_FOLDER: path.join(testRoot, "webview"),
  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9424",
};
const child = spawn(exe, [], { env, windowsHide: true, stdio: "ignore" });
let browser, page, original, source;
const report = { checks: [], testRoot, mode };
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
try {
  for (let i = 0; i < 50; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9424", {
        timeout: 1000,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  if (!browser) throw new Error("WebView2 did not open");
  page = browser.contexts()[0].pages()[0];
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => {
    window.__testCalls = [];
    document.addEventListener(
      "click",
      (e) =>
        window.__testCalls.push({
          target: e.target.closest("button")?.getAttribute("aria-label"),
          x: e.clientX,
          y: e.clientY,
        }),
      true,
    );
  });
  const media = await invoke("media_snapshot");
  original = media.sessions.find((s) =>
    /music\.youtube\.com|youtube/i.test(s.id),
  );
  if (!original)
    throw new Error("YouTube Music is not publishing a Windows media session");
  source = original.id;
  const current = async () =>
    (await invoke("media_snapshot")).sessions.find((s) => s.id === source);
  report.initial = original;
  if (!original.playing) {
    await invoke("media_control", { source, action: "toggle", mode: "keys" });
    await expect.poll(async () => (await current())?.playing).toBe(true);
    report.checks.push(
      "Resumed session left paused after previous authorized test",
    );
  }
  await page
    .getByRole("button", { name: "Opções de música", exact: true })
    .click();
  if (mode === "keys") {
    await page.getByRole("checkbox", { name: /Compatibilidade/ }).click();
    await expect(
      page.getByRole("checkbox", { name: /Compatibilidade/ }),
    ).toBeChecked();
  }
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Concluir", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Próxima música", exact: true }),
  ).toBeEnabled({ timeout: 15000 });
  await page
    .getByRole("button", { name: "Próxima música", exact: true })
    .click();
  report.afterNextSnapshots = [];
  await expect
    .poll(
      async () => {
        const s = await current();
        report.afterNextSnapshots.push(s);
        return s?.title || original.title;
      },
      { timeout: 20000 },
    )
    .not.toBe(original.title);
  report.afterNext = await current();
  await expect(
    page.getByRole("button", { name: "Pausar música", exact: true }),
  ).toBeEnabled({ timeout: 12000 });
  await page
    .getByRole("button", { name: "Pausar música", exact: true })
    .click();
  await expect.poll(async () => (await current())?.playing).toBe(false);
  await expect(
    page.getByRole("button", { name: "Reproduzir música", exact: true }),
  ).toBeEnabled({ timeout: 12000 });
  await page
    .getByRole("button", { name: "Reproduzir música", exact: true })
    .click();
  await expect.poll(async () => (await current())?.playing).toBe(true);
  report.checks.push(
    `Real YouTube Music next track, pause and resume from Deck Studio UI; mode=${mode}, state verified with GSMTC`,
  );
  const p1 = (await current()).position;
  await new Promise((r) => setTimeout(r, 1500));
  expect((await current()).position).toBeGreaterThan(p1);
  report.checks.push("Track progress advances from Windows media timeline");
  await invoke("set_display", { monitor: null, fullscreen: true });
  await page.locator(".dashboard").evaluate((el) => el.scrollTo(0, 0));
  await page.screenshot({ path: path.join(testRoot, "native-dashboard.png") });
  await invoke("set_display", { monitor: null, fullscreen: false });
  await invoke("plugin:window|close", { label: "main" });
  const dialog = page.getByRole("dialog", {
    name: "Como deseja fechar o Deck Studio?",
  });
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: path.join(testRoot, "close-dialog.png") });
  await dialog.getByRole("checkbox", { name: "Lembrar minha escolha" }).check();
  await dialog
    .getByRole("button", { name: /Minimizar para a bandeja/ })
    .click();
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(false);
  expect((await invoke("load_config")).config.lifecycle.closeBehavior).toBe(
    "tray",
  );
  const second = spawn(exe, [], { env, windowsHide: true, stdio: "ignore" });
  await once(second, "exit");
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(true);
  await invoke("plugin:window|close", { label: "main" });
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(false);
  const third = spawn(exe, [], { env, windowsHide: true, stdio: "ignore" });
  await once(third, "exit");
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(true);
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByLabel("Ao fechar a janela").selectOption("ask");
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await invoke("plugin:window|close", { label: "main" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  report.checks.push(
    "Real close request prompts, remembers tray, hides without prompt next time, settings restore Ask, Cancel keeps app open",
  );
  report.final = await current();
} catch (e) {
  report.failure = String(e.stack || e);
  if (page) {
    report.uiErrors = await page
      .locator(".widget-error")
      .allTextContents()
      .catch(() => []);
    report.calls = await page.evaluate(() => window.__testCalls);
    await page
      .screenshot({ path: path.join(testRoot, "failure.png") })
      .catch(() => {});
  }
  process.exitCode = 1;
} finally {
  if (page && original?.playing && source) {
    try {
      const now = (await invoke("media_snapshot")).sessions.find(
        (s) => s.id === source,
      );
      if (now && !now.playing)
        await invoke("media_control", {
          source,
          action: "toggle",
          mode: "keys",
        });
    } catch (e) {
      report.restoreError = String(e);
    }
  }
  await browser?.close().catch(() => {});
  child.kill();
  await fs.writeFile(
    path.join(testRoot, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
