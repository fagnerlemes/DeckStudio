// Isolated native QA for the 17/11/2026 round (Claude): new browser fills its frame (A),
// close an application from the shortcut menu (B), border light states (C) and the
// read-only Bluetooth device list (D).
// - Debug build only (target/debug): DECK_STUDIO_TEST_DATA_DIR isolates data AND the
//   single-instance identifier, so the user's Deck may stay open.
// - Needs Vite on 127.0.0.1:1420 and scripts/build-wpf-tray-fixture.ps1 built first.
// - Driven through CDP inside the WebView: the physical pointer is never moved.
// - Bluetooth: lists only; never connects or disconnects a device.
import { chromium } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const started = Date.now() - 1000;
const root = process.cwd(),
  dir = path.join(root, "test-results", "native-atalhos-" + Date.now()),
  data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
const fixture = path.join(dir, "wpf-tray-fixture.exe"),
  ready = path.join(dir, "ready.txt");
await fs.copyFile(path.join(root, "test-results/fixtures/wpf-tray-fixture.exe"), fixture);
const config = {
  schemaVersion: 18,
  activeProfileId: "p",
  profiles: [
    {
      id: "p",
      name: "Teste isolado",
      icon: "layers",
      activePageId: "page",
      pages: [
        {
          id: "page",
          name: "Principal",
          buttons: [
            {
              id: "fixture",
              name: "Fixture",
              kind: "application",
              target: fixture,
              icon: "code",
              color: "#4285ff",
              image: null,
              application: { mode: "toggle", appId: null, arguments: `"${ready}"` },
            },
            {
              id: "compact",
              name: "Pasta",
              kind: "folder",
              target: dir,
              icon: "folder",
              color: "#ffad35",
              image: null,
            },
          ],
          widgets: [],
          layout: {
            fixture: { x: 0, y: 0, w: 3, h: 3 },
            compact: { x: 3, y: 0, w: 1.5, h: 1.5 },
          },
        },
      ],
    },
  ],
  appearance: { tileSize: 172, gap: 16, background: "#385bff", glow: 80, blur: 12 },
  monitor: null,
  fullscreen: false,
  lifecycle: {
    closeBehavior: "exit",
    autostart: false,
    startMinimized: true,
    motion: { level: "full", speed: 100, tabSize: 130, tabPosition: 80, tabOpacity: 70 },
  },
  dockShortcut: "",
  collapseAnimation: true,
};
await fs.writeFile(path.join(data, "config.json"), JSON.stringify(config));
await fs.writeFile(path.join(data, "quick-guide.json"), JSON.stringify({ hideOnStartup: true }));
const child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), ["--autostart"], {
  env: {
    ...process.env,
    DECK_STUDIO_TEST_DATA_DIR: data,
    WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9499",
  },
  windowsHide: true,
  stdio: "ignore",
});
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
let browser, page, isolated = false;
const report = { dir, cases: [] };
const invoke = (cmd, args = {}) =>
  page.evaluate(({ cmd, args }) => window.__TAURI_INTERNALS__.invoke(cmd, args), { cmd, args });
function check(name, value, detail) {
  report.cases.push({ name, pass: !!value, ...(detail === undefined ? {} : { detail }) });
  if (!value) throw Error(name + (detail === undefined ? "" : " " + JSON.stringify(detail)));
}
async function waitFor(fn, ms = 8000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn().catch(() => null);
    if (v) return v;
    await delay(150);
  }
  return null;
}
const indicator = () =>
  page.evaluate(
    () => document.querySelector('[data-id="fixture"] .application-indicator, .shortcut-item:has([aria-label="Fixture"]) .application-indicator')?.className || "",
  );
try {
  for (let i = 0; i < 150; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9499", { timeout: 500 });
      page = browser.contexts()[0].pages()[0];
      if (page) break;
    } catch {}
    await delay(200);
  }
  if (!page) throw Error("No private test page");
  await page.waitForFunction(() => !!window.__TAURI_INTERNALS__);
  await page.locator('[aria-label="Adicionar widget"]').first().waitFor({ state: "attached" });
  check("private data isolated", path.resolve((await invoke("load_config")).dataDir) === data);
  isolated = true;
  await invoke("restore_deck");
  await delay(600);

  // A) A browser added to an empty page fills its frame from creation.
  await page.locator('[aria-label="Adicionar widget"]').first().evaluate((b) => b.click());
  await page.locator(".widget-picker button", { hasText: "Navegador" }).first().evaluate((b) => b.click());
  const sizes = await waitFor(() =>
    page.evaluate(() => {
      const w = document.querySelector(".browser-widget"),
        s = w?.querySelector(".browser-surface");
      return w && s && { fill: w.classList.contains("browser-fill"), widget: w.getBoundingClientRect().width, surface: s.getBoundingClientRect().width };
    }),
  );
  check("A: new browser has browser-fill", sizes?.fill, sizes);
  check("A: site area spans the frame width", sizes && Math.abs(sizes.widget - sizes.surface) < 2, sizes);
  const saved = (await invoke("load_config")).config.profiles[0].pages[0].widgets.find((w) => w.kind === "browser");
  check("A: fill persisted on the new frame", saved?.browser?.fill === true);

  // G) Import Edge favorites into the new-tab pins. Reads the real Edge favorites
  //    (read-only); the report keeps only counts, never titles or addresses.
  const before = saved.browser.pins.length;
  // The import has its own tile on the new-tab page (next to "Adicionar").
  await page.locator(".start-import").screenshot({ path: path.join(dir, "g-bloco-importar.png") }).catch(() => {});
  await page.locator(".browser-start").screenshot({ path: path.join(dir, "g-nova-aba.png") }).catch(() => {});
  await page.locator(".start-import").evaluate((b) => b.click());
  const importer = page.locator(".edge-import");
  await importer.waitFor();
  await waitFor(() => importer.evaluate((d) => !d.innerText.includes("Lendo os favoritos")), 10000);
  const rows = await importer.locator(".edge-import-row input:not(:disabled)").count();
  report.edgeImport = { selectable: rows };
  if (rows) {
    await importer.locator(".edge-import-row input:not(:disabled)").first().check();
    await importer.getByRole("button", { name: /^Fixar/ }).evaluate((b) => b.click());
    const after = await waitFor(async () => {
      const w = (await invoke("load_config")).config.profiles[0].pages[0].widgets.find((x) => x.kind === "browser");
      return w.browser.pins.length > before && w.browser.pins.length;
    }, 6000);
    check("G: chosen Edge favorite pinned", after === before + 1, { before, after });
  } else {
    check("G: Edge import dialog explains why nothing is listed", await importer.locator(".device-empty").isVisible());
    await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  }

  // B + C) Open the fixture from its shortcut; the light appears on the border.
  await page.getByRole("button", { name: "Fixture", exact: true }).evaluate((b) => b.click());
  check("fixture launched", await waitFor(() => fs.stat(ready).then(() => true), 10000));
  const lit = await waitFor(async () => /app-(running|active)/.test(await indicator()) && (await indicator()));
  check("C: open state draws the travelling light", lit, await indicator());
  check("C: closed folder keeps the original border", !(await page.evaluate(() => document.querySelector('.shortcut-item:has([aria-label="Pasta"]) .application-indicator'))));
  // Page clip around the tile: the light and its halo reach past the element box.
  const shot = async (name) => {
    const b = await page.getByRole("button", { name: "Fixture", exact: true }).boundingBox();
    await page.screenshot({ path: path.join(dir, name), clip: { x: b.x - 16, y: b.y - 16, width: b.width + 32, height: b.height + 32 } });
  };
  await shot("c-aberto.png");
  // Context menu → Fechar aplicativo (normal close; the WPF fixture hides to its tray).
  await page.getByRole("button", { name: "Fixture", exact: true }).dispatchEvent("contextmenu", { clientX: 40, clientY: 40 });
  const close = page.getByRole("menuitem", { name: /Fechar aplicativo/ });
  await close.waitFor();
  check("B: close action enabled while open", await close.isEnabled());
  await close.evaluate((b) => b.click());
  const notice = await waitFor(() => page.evaluate(() => document.body.innerText.includes("continua em execução")), 6000);
  check("B: tray application reported as still running", notice);
  const tray = await waitFor(async () => /app-background/.test(await indicator()) && (await indicator()), 6000);
  check("C: tray state draws the still base segment", tray, await indicator());
  await shot("c-bandeja.png");
  await page.screenshot({ path: path.join(dir, "c-pagina.png") });
  report.trayStyle = await page.evaluate(() => {
    const sp = document.querySelector('.shortcut-item:has([aria-label="Fixture"]) .application-indicator');
    const item = sp.parentElement, b = getComputedStyle(sp, "::before"), r = sp.getBoundingClientRect(), ir = item.getBoundingClientRect();
    return { visibility: document.visibilityState, focused: document.hasFocus(), rect: [r.x, r.y, r.width, r.height], item: [ir.x, ir.y, ir.width, ir.height], itemOverflow: getComputedStyle(item).overflow, opacity: getComputedStyle(sp).opacity, display: getComputedStyle(sp).display, z: getComputedStyle(sp).zIndex, before: { content: b.content, h: b.height, w: b.width, bottom: b.bottom, bg: b.backgroundImage.slice(0, 80), shadow: b.boxShadow.slice(0, 60) }, dpr: devicePixelRatio, siblings: [...item.children].map((c) => c.className) };
  });
  await page.getByRole("button", { name: "Fixture", exact: true }).dispatchEvent("contextmenu", { clientX: 40, clientY: 40 });
  await close.waitFor();
  check("B: close action disabled for a tray-only app", !(await close.isEnabled()));
  await page.keyboard.press("Escape");

  // D) Bluetooth: device list (read-only).
  // The Bluetooth control lives in the "Controles rápidos" widget.
  await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  await page.locator('[aria-label="Adicionar widget"]').first().evaluate((b) => b.click());
  await page.locator(".widget-picker button", { hasText: "Controles rápidos" }).first().evaluate((b) => b.click());
  await page.locator('[data-control="bluetooth"]').first().waitFor({ state: "attached" });
  await page.locator('[data-control="bluetooth"]').first().evaluate((b) => b.click());
  const list = await waitFor(() =>
    page.evaluate(() => {
      const s = document.querySelector(".bluetooth-devices");
      return s && !s.innerText.includes("Consultando") && s.innerText;
    }),
    10000,
  );
  check("D: Bluetooth device section rendered", list);
  report.bluetooth = list;
  await page.locator(".bluetooth-dialog").screenshot({ path: path.join(dir, "d-bluetooth.png") });
  await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));

  // E) Microphone request from a site shows the Deck's own prompt. Answered with
  //    "Bloquear" and without remembering: the real microphone is never opened.
  const browserId = (await invoke("load_config")).config.profiles[0].pages[0].widgets.find((w) => w.kind === "browser").id;
  // The browser starts on the Deck's own new-tab page: "open" creates the native tab.
  await invoke("browser_tab", { widgetId: browserId, action: "open", tab: null, url: "http://localhost:1420/tests/fixtures/permission.html" });
  const prompt = page.locator(".permission-prompt");
  check("E: Deck permission prompt appears", await waitFor(() => prompt.isVisible(), 10000));
  const promptText = await prompt.innerText();
  check("E: prompt names the site and the microphone", /localhost/.test(promptText) && /microfone/.test(promptText), promptText);
  await prompt.screenshot({ path: path.join(dir, "e-permissao.png") });
  await prompt.locator("input[type=checkbox]").uncheck();
  await prompt.getByRole("button", { name: "Bloquear" }).evaluate((b) => b.click());
  const denied = await waitFor(async () => {
    const s = await invoke("browser_snapshot", { widgetId: browserId });
    return s.tabs.find((t) => t.title.startsWith("negado"))?.title;
  }, 8000);
  check("E: site receives the refusal", denied === "negado:NotAllowedError", denied);
  check("E: prompt closed after answering", !(await prompt.isVisible()));

  // F) Audio outputs listed alphabetically (read-only).
  const names = (await invoke("audio_outputs")).map((o) => o.name);
  check("F: audio outputs in alphabetical order", names.every((n, i) => i === 0 || names[i - 1].toLowerCase() <= n.toLowerCase()), names);
} catch (e) {
  report.error = String(e.stack || e);
  report.page = await page
    ?.evaluate(() => ({ url: location.href, text: document.body.innerText.slice(0, 600) }))
    .catch(() => null);
  process.exitCode = 1;
} finally {
  if (isolated) await invoke("close_panel", { behavior: "exit" }).catch(() => {});
  await browser?.close().catch(() => {});
  if (child.exitCode === null) child.kill();
  // Only the fixture copy from this run's folder.
  try {
    execFileSync("powershell", ["-NoProfile", "-Command", `Get-Process | Where-Object { $_.Path -eq '${fixture}' } | Stop-Process`]);
  } catch {}
  // The isolated identifier (com.fagnerlemes.deckstudio.test<hash>) leaves a folder in
  // %LOCALAPPDATA%; remove only the ones created during this run, never the real data.
  await delay(800);
  const local = process.env.LOCALAPPDATA;
  for (const name of await fs.readdir(local).catch(() => [])) {
    if (!/^com\.fagnerlemes\.deckstudio\.test[0-9a-f]+$/.test(name)) continue;
    const full = path.join(local, name);
    const info = await fs.stat(full).catch(() => null);
    if (info && info.birthtimeMs >= started) await fs.rm(full, { recursive: true, force: true }).catch(() => {});
  }
  await fs.writeFile(path.join(dir, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
