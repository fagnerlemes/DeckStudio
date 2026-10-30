import { chromium, expect } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const directory = path.join(
  root,
  "test-results",
  `visual-refinements-${Date.now()}`,
);
const data = path.join(directory, "data");
await fs.mkdir(data, { recursive: true });
const report = { passed: false, version: JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8")).version, checks: [] };
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<body style="background:#146c43;color:white;font:32px sans-serif">Native browser test<script>window.sessionMarker=Math.random()</script>',
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;
let child, browser, page, fixture;
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
const capture = async (name) => {
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const png = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(
    path.join(directory, name),
    Buffer.from(png.data, "base64"),
  );
  await cdp.detach();
};
async function start() {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(directory, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9457",
    },
  });
  for (let i = 0; i < 80; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9457", {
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
}
try {
  await start();
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  const loaded = await invoke("load_config");
  expect(path.resolve(loaded.dataDir)).toBe(data);
  const config = loaded.config,
    panel = config.profiles[0].pages[0];
  // Copy only the configured Steam shortcut; never modify the user's preview data.
  const preview = JSON.parse(
    await fs.readFile(
      path.join(root, "maintenance/preview-1.1/data/config.json"),
      "utf8",
    ),
  );
  const steam = preview.profiles
    .flatMap((p) => p.pages)
    .flatMap((p) => p.buttons)
    .find((b) => b.name.toLowerCase() === "steam");
  panel.buttons = steam ? [steam] : [];
  panel.widgets = panel.widgets.filter((w) =>
    ["browser", "media", "controls"].includes(w.kind),
  );
  const rects = {
    browser: { x: 0, y: 0, w: 9, h: 6 },
    media: { x: 9, y: 0, w: 6, h: 4 },
    controls: { x: 15, y: 0, w: 3, h: 3 },
  };
  panel.layout = Object.fromEntries(
    panel.widgets.map((w) => [w.id, rects[w.kind]]),
  );
  if (steam) panel.layout[steam.id] = { x: 18, y: 0, w: 3, h: 3 };
  const web = panel.widgets.find((w) => w.kind === "browser");
  if (!web) throw Error("Default browser missing");
  web.browser = { homeUrl: url, restoreLast: false, zoom: 1, fill: false };
  const media = await invoke("media_snapshot");
  const real = media.sessions.find((s) => s.artwork);
  if (real) panel.widgets.find((w) => w.kind === "media").source = real.id;
  await invoke("save_config", { config });
  await browser.close();
  child.kill();
  await new Promise((r) => child.once("exit", r));
  browser = null;
  await start();
  await expect(page.locator(".browser-surface")).toBeVisible();
  let childPage;
  await expect
    .poll(
      () => {
        childPage = browser
          .contexts()[0]
          .pages()
          .find((p) => p.url() === url);
        return !!childPage;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  await childPage.waitForLoadState("domcontentloaded");
  const marker = await childPage.evaluate(() => window.sessionMarker);
  await expect.poll(() => invoke("browser_native_visibility")).toBe(true);
  report.steam = await invoke("applications_snapshot");
  report.steamVisibleWindows = (await invoke("application_windows"))
    .filter((w) => w.appId === "Valve.Steam.Client")
    .map((w) => ({ title: w.title, minimized: w.minimized, appId: w.appId }));
  await page.evaluate(() => {
    const r = document
      .querySelector(".browser-surface")
      .getBoundingClientRect();
    const toast = document.createElement("div");
    toast.id = "test-notice";
    toast.className = "toast error";
    Object.assign(toast.style, {
      position: "fixed",
      left: `${r.left + 15}px`,
      top: `${r.top + 15}px`,
      bottom: "auto",
      transform: "none",
      width: "260px",
      height: "55px",
    });
    toast.textContent = "Aviso de teste sobre o navegador";
    document.body.append(toast);
  });
  await expect.poll(() => invoke("browser_native_visibility")).toBe(false);
  // The native child visibility changes while its document remains alive.
  expect(await childPage.evaluate(() => window.sessionMarker)).toBe(marker);
  await capture("toast-over-browser.png");
  await page.evaluate(() => document.getElementById("test-notice").remove());
  await expect.poll(() => invoke("browser_native_visibility")).toBe(true);
  expect(await childPage.evaluate(() => window.sessionMarker)).toBe(marker);
  await page.evaluate(() => {
    const toast = document.createElement("div");
    toast.id = "test-notice";
    toast.className = "toast";
    Object.assign(toast.style, {
      position: "fixed",
      left: "10px",
      top: "10px",
      bottom: "auto",
      transform: "none",
      width: "100px",
      height: "30px",
    });
    toast.textContent = "Aviso lateral";
    document.body.append(toast);
  });
  await page.waitForTimeout(1000);
  expect(await invoke("browser_native_visibility")).toBe(true);
  await page.evaluate(() => document.getElementById("test-notice").remove());
  report.checks.push(
    "Overlapping toast hides native child, dismissal restores it without reload; nonoverlapping toast keeps child visible.",
  );
  await capture("native-refinements.png");
  report.artworkRendered = await page
    .locator(".album-placeholder img")
    .evaluateAll((imgs) => imgs.some((img) => img.naturalWidth > 0));
  const click = (name) =>
    page
      .getByRole("button", { name, exact: true })
      .evaluate((el) => el.click());
  await click("Configurações");
  const geometry = () =>
    page
      .locator(".settings-dialog,.settings-nav,.settings-dialog .dialog-footer")
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return [r.x, r.y, r.width, r.height];
        }),
      );
  const frame = await geometry();
  for (const name of [
    "Fundo",
    "Tela e inicialização",
    "Backup e dados",
    "Aparência",
  ]) {
    await click(name);
    expect(await geometry()).toEqual(frame);
  }
  await capture("native-settings.png");
  await click("Cancelar");
  report.checks.push(
    "Settings frame, navigation and footer remain identical across categories in native WebView2.",
  );
  // Reproduce a tray application's hidden window using our existing fixture,
  // without closing, hiding or changing any user application's window.
  const helper = path.join(directory, "AppWindows.exe");
  execFileSync(
    path.join(
      process.env.WINDIR,
      "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
    ),
    [
      "/nologo",
      "/target:winexe",
      `/out:${helper}`,
      "/r:System.Windows.Forms.dll",
      "/r:System.Drawing.dll",
      path.join(root, "tests/fixtures/AppWindows.cs"),
    ],
    { windowsHide: true, stdio: "pipe" },
  );
  fixture = spawn(helper, [], { windowsHide: true, stdio: "ignore" });
  const command = async (value) => {
    await fs.writeFile(helper.replace(/\.exe$/, ".ack"), "");
    await fs.writeFile(helper.replace(/\.exe$/, ".command"), value);
    await expect
      .poll(() =>
        fs.readFile(helper.replace(/\.exe$/, ".ack"), "utf8").catch(() => ""),
        { timeout: 20000 },
      )
      .toBe(value);
  };
  await command("pwa");
  const testConfig = (await invoke("load_config")).config;
  testConfig.profiles[0].pages[0].buttons = [
    {
      id: "owned-app",
      name: "Teste de bandeja",
      kind: "application",
      target: helper,
      icon: "app",
      color: "#4285ff",
      image: null,
      application: { mode: "toggle", appId: "DeckStudio.Test.Web.One" },
    },
  ];
  testConfig.profiles[0].pages[0].layout = {};
  await invoke("save_config", { config: testConfig });
  const state = async () => (await invoke("applications_snapshot"))[0]?.state;
  await expect
    .poll(async () => (await invoke("applications_snapshot"))[0]?.count)
    .toBe(1);
  await command("hide");
  await expect.poll(state).toBe("background");
  expect(
    (await invoke("application_windows")).filter(
      (w) => w.path.toLowerCase() === helper.toLowerCase(),
    ),
  ).toHaveLength(0);
  testConfig.profiles[0].pages[0].buttons[0].application.appId =
    "DeckStudio.Test.Missing";
  await invoke("save_config", { config: testConfig });
  await expect.poll(state).toBe("unavailable");
  await command("exit");
  report.checks.push(
    "Real Win32 hidden windows retain exact executable/AppUserModelID background status; a missing identity sharing the same executable remains unavailable.",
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
  console.log(JSON.stringify({ directory, ...report }, null, 2));
  await browser?.close();
  if (child && child.exitCode === null) child.kill();
  if (fixture && fixture.exitCode === null) fixture.kill();
  server.close();
}
