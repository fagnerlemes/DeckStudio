import { chromium, expect } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const directory = path.join(
  root,
  "test-results",
  `stage-four-adjustments-${Date.now()}`,
);
const data = path.join(directory, "data");
await fs.mkdir(data, { recursive: true });
const report = {
  passed: false,
  version: "1.1.0-alpha.4.1",
  directory,
  checks: [],
};
let child, browser, page;
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
const load = async () => (await invoke("load_config")).config;
const click = (name) =>
  page.getByRole("button", { name, exact: true }).evaluate((el) => el.click());
async function capture(name) {
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const png = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(
    path.join(directory, name),
    Buffer.from(png.data, "base64"),
  );
  await cdp.detach();
}
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(directory, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9456",
    },
  });
  for (let i = 0; i < 80; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9456", {
        timeout: 700,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  if (!browser) throw Error("Native preview unavailable");
  await expect
    .poll(() => {
      page = browser
        .contexts()[0]
        .pages()
        .find((p) => p.url().includes("tauri.localhost"));
      return !!page;
    })
    .toBe(true);
  page.setDefaultTimeout(15000);
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  expect(path.resolve((await invoke("load_config")).dataDir)).toBe(data);
  const initial = await load();
  const config = structuredClone(initial),
    p = config.profiles[0].pages[0];
  p.widgets = p.widgets.filter((w) =>
    ["calendar", "network", "storage", "controls", "media"].includes(w.kind),
  );
  p.buttons = [];
  const rects = {
    calendar: { x: 0, y: 0, w: 4, h: 4 },
    network: { x: 4, y: 0, w: 3, h: 3 },
    storage: { x: 7, y: 0, w: 6, h: 4 },
    controls: { x: 13, y: 0, w: 6, h: 4 },
    media: { x: 0, y: 5, w: 6, h: 4 },
  };
  p.layout = Object.fromEntries(p.widgets.map((w) => [w.id, rects[w.kind]]));
  await invoke("save_config", { config });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".clock-calendar")).toHaveClass(/clock-only/);
  await expect(page.locator(".calendar")).toBeHidden();
  await expect(page.locator(".widget-network")).toHaveClass(/network-compact/);
  expect((await load()).profiles[0].pages[0].layout).toEqual(p.layout);
  report.checks.push("Native save/reload preserves clock 4x4 and network 3x3.");
  await expect
    .poll(async () => (await invoke("metrics_snapshot")).connection, {
      timeout: 12000,
    })
    .not.toBeNull();
  const metrics = await invoke("metrics_snapshot");
  report.connection = metrics.connection;
  report.networkAdapters = JSON.parse(
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        "ConvertTo-Json -Compress -InputObject @(Get-NetAdapter -Physical | Where-Object Status -eq Up | Select-Object InterfaceType,Status)",
      ],
      { encoding: "utf8", windowsHide: true },
    ),
  );
  await expect(page.locator(".network-connection")).toBeVisible();
  report.checks.push(
    "Connection label supplied by native adapter counters; physical adapter types recorded without addresses.",
  );
  await click("Abrir Este Computador");
  await expect
    .poll(
      () =>
        Number(
          execFileSync(
            "powershell.exe",
            [
              "-NoProfile",
              "-Command",
              "@((New-Object -ComObject Shell.Application).Windows() | Where-Object { $_.Document.Folder.Self.Path -eq '::{20D04FE0-3AEA-1069-A2D8-08002B30309D}' }).Count",
            ],
            { encoding: "utf8", windowsHide: true },
          ).trim(),
        ),
      { timeout: 12000 },
    )
    .toBeGreaterThan(0);
  report.checks.push("Storage card command opens Windows Explorer at This PC.");
  const media = await invoke("media_snapshot");
  report.media = media.sessions.map((s) => ({
    id: s.id,
    hasArtwork: !!s.artwork,
    artworkBytes: s.artwork?.length || 0,
  }));
  const real = media.sessions.find((s) => s.artwork);
  if (real) {
    const c = await load();
    c.profiles[0].pages[0].widgets.find((w) => w.kind === "media").source =
      real.id;
    await invoke("save_config", { config: c });
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect
      .poll(
        () =>
          page
            .locator(".album-placeholder img")
            .evaluateAll((imgs) => imgs.some((img) => img.naturalWidth > 0)),
        { timeout: 15000 },
      )
      .toBe(true);
    report.checks.push(
      "Real Windows media thumbnail renders in WebView2 under the application CSP.",
    );
  } else
    report.checks.push(
      "No current native session supplied artwork; real artwork remains unconfirmed on this machine.",
    );
  await capture("compact-native.png");
  await click("Configurações");
  await expect(
    page.getByRole("navigation", { name: "Categorias de configurações" }),
  ).toBeVisible();
  await capture("settings-native.png");
  await click("Fundo");
  await page
    .getByRole("slider", { name: "Desfoque do fundo", exact: true })
    .fill("9");
  await click("Aplicar configurações");
  expect((await load()).appearance.blur).toBe(9);
  await click("Configurações");
  await click("Tela e inicialização");
  await expect(
    page.getByText("Iniciar com o Windows", { exact: true }),
  ).toBeVisible();
  await click("Backup e dados");
  await expect(
    page.getByRole("button", { name: "Exportar backup" }),
  ).toBeVisible();
  await click("Cancelar");
  report.checks.push(
    "Settings sidebar switches all categories; background slider persists through native save.",
  );
  report.passed = true;
} catch (error) {
  report.error = String(error);
  if (page) await capture("failure.png").catch(() => {});
  throw error;
} finally {
  await fs.writeFile(
    path.join(directory, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  await browser?.close();
  if (child && child.exitCode === null) child.kill();
}
