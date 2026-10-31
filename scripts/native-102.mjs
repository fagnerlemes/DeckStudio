// Real WebView2 and an isolated Edge player; never sends global media keys.
import { chromium, expect } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  dir = path.join(root, "test-results", `native-102-${Date.now()}`),
  data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
const probe = path.join(dir, "NativeRegionProbe.exe");
execFileSync(
  path.join(process.env.WINDIR, "Microsoft.NET/Framework64/v4.0.30319/csc.exe"),
  [
    "/nologo",
    `/out:${probe}`,
    path.join(root, "tests", "fixtures", "NativeRegionProbe.cs"),
  ],
  { windowsHide: true },
);
const video = await fs.readFile("tests/fixtures/browser-video.html", "utf8");
// An actual silent WAV has an audio timeline without making noise during the test.
const pcm = Buffer.alloc(22050 * 2 * 40),
  wav = Buffer.alloc(44 + pcm.length);
wav.write("RIFF");
wav.writeUInt32LE(wav.length - 8, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(22050, 24);
wav.writeUInt32LE(44100, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(pcm.length, 40);
pcm.copy(wav, 44);
const server = createServer((req, res) => {
  if (req.url === "/silent.wav") {
    res.writeHead(200, {
      "content-type": "audio/wav",
      "content-length": wav.length,
    });
    res.end(wav);
    return;
  }
  const external = req.url === "/external";
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(
    video.replace("__FRAME_SOURCE__", '""').replace(
      "</body>",
      `<audio id="music" loop src="/silent.wav"></audio><button id="start">Reproduzir áudio de teste</button><script>
    const music=document.querySelector('#music');
    document.querySelector('#start').onclick=async()=>{await music.play();navigator.mediaSession.metadata=new MediaMetadata({title:'${external ? "Deck external test 102" : "Deck embedded test 102"}',artist:'Isolated validation'});navigator.mediaSession.playbackState='playing';};
    navigator.mediaSession.setActionHandler('play',()=>{music.play();navigator.mediaSession.playbackState='playing'});
    navigator.mediaSession.setActionHandler('pause',()=>{music.pause();navigator.mediaSession.playbackState='paused'});
  </script></body>`,
    ),
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const report = { passed: false, dir, checks: [], regions: [] };
let child, browser, page, external;
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
const regions = () =>
  JSON.parse(
    execFileSync(probe, [String(child.pid)], {
      windowsHide: true,
      encoding: "utf8",
    }),
  );
async function checkClip(label) {
  await expect
    .poll(() =>
      regions().some(
        (r) => r.kind === 3 && !r.corner && !r.rightCorner && r.center,
      ),
    )
    .toBe(true);
  await expect
    .poll(async () => {
      const surface = await page.locator(".browser-surface").boundingBox();
      const dpr = await page.evaluate(() => devicePixelRatio);
      const region = regions().find(
        (r) => r.kind === 3 && !r.corner && r.center,
      );
      return Math.max(
        Math.abs(region.width - surface.width * dpr),
        Math.abs(region.height - surface.height * dpr),
      );
    })
    .toBeLessThan(3);
  const surface = await page.locator(".browser-surface").boundingBox();
  const dpr = await page.evaluate(() => devicePixelRatio);
  const region = regions().find((r) => r.kind === 3 && !r.corner && r.center);
  expect(Math.abs(region.width - surface.width * dpr)).toBeLessThan(3);
  expect(Math.abs(region.height - surface.height * dpr)).toBeLessThan(3);
  report.regions.push({ label, surface, dpr, region });
}
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9462",
    },
  });
  for (let i = 0; i < 65; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9462", {
        timeout: 700,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  if (!browser) throw Error("Preview unavailable");
  await expect
    .poll(() => {
      page = browser
        .contexts()[0]
        .pages()
        .find(
          (p) =>
            p.url().includes("tauri.localhost") &&
            !p.url().includes("browser-exit"),
        );
      return !!page;
    })
    .toBe(true);
  await expect(page.locator(".widget-browser")).toBeVisible({ timeout: 20000 });
  const loaded = await invoke("load_config");
  expect(path.resolve(loaded.dataDir)).toBe(data);
  // Exercise the native config serializer as well as the web-only UI tests.
  await page
    .getByRole("button", { name: "Adicionar perfil", exact: true })
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Teste Fix 2");
  await page.getByRole("button", { name: "Ícone Música", exact: true }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await page.reload();
  const withProfile = (await invoke("load_config")).config;
  expect(
    withProfile.profiles.find((p) => p.id === withProfile.activeProfileId).icon,
  ).toBe("music");
  expect(withProfile.profiles[0]).toEqual(loaded.config.profiles[0]);
  await invoke("save_config", { config: loaded.config });
  await page.reload();
  report.checks.push(
    "Profile icon choice persists through the native config serializer and reload, without changing existing profiles.",
  );
  const config = loaded.config,
    widget = config.profiles[0].pages[0].widgets.find(
      (w) => w.kind === "browser",
    );
  widget.browser.homeUrl = base;
  widget.browser.restoreLast = false;
  await invoke("save_config", { config });
  await page.reload();
  await page
    .getByRole("button", { name: "Abrir página inicial", exact: true })
    .click();
  let web;
  await expect
    .poll(
      () => {
        web = browser
          .contexts()[0]
          .pages()
          .find((p) => p.url().startsWith(base));
        return !!web;
      },
      { timeout: 20000 },
    )
    .toBe(true);
  await checkClip("normal");
  const startTime = await web.evaluate(() => performance.timeOrigin);
  await page
    .getByRole("button", {
      name: "Recolher controles do navegador",
      exact: true,
    })
    .click();
  await expect(page.locator(".browser-toolbar")).toBeHidden();
  await checkClip("collapsed");
  expect(report.regions.at(-1).surface.height).toBeGreaterThan(
    report.regions[0].surface.height + 10,
  );
  expect(await web.evaluate(() => performance.timeOrigin)).toBe(startTime);
  const collapsedSurface = await page.locator(".browser-surface").boundingBox();
  const collapsedWidget = await page.locator(".browser-widget").boundingBox();
  const restoreTab = page.getByRole("button", {
    name: "Mostrar controles do navegador",
    exact: true,
  });
  const tabBounds = await restoreTab.boundingBox();
  expect(tabBounds.y + tabBounds.height).toBeLessThan(collapsedSurface.y);
  expect(collapsedSurface.y - collapsedWidget.y).toBeCloseTo(28, 0);
  expect(
    (await invoke("browser_snapshot", { widgetId: widget.id })).exitVisible,
  ).toBe(false);
  if (process.env.DECK_TEST_VISUAL_COLLAPSED === "1") {
    console.log(JSON.stringify({ visualPreviewPid: child.pid, dir }));
    for (let i = 0; i < 120; i++) {
      if (await fs.stat(path.join(dir, "visual-done")).catch(() => null)) break;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  await restoreTab.click();
  await expect(page.locator(".browser-toolbar")).toBeVisible();
  await web
    .getByRole("button", { name: "Ampliar vídeo", exact: true })
    .click({ force: true });
  await expect(page.locator(".browser-widget")).toHaveClass(
    /browser-immersive/,
  );
  await checkClip("fullscreen-video");
  if (process.env.DECK_TEST_VISUAL === "1") {
    console.log(JSON.stringify({ visualPreviewPid: child.pid, dir }));
    for (let i = 0; i < 120; i++) {
      if (await fs.stat(path.join(dir, "visual-done")).catch(() => null)) break;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  const exit = browser
    .contexts()[0]
    .pages()
    .find((p) => p.url().includes("browser-exit.html"));
  await exit
    .getByRole("button", { name: "Sair do vídeo ampliado", exact: true })
    .click({ force: true });
  await expect(page.locator(".browser-toolbar")).toBeVisible();
  await web.locator("#start").click({ force: true });
  await expect
    .poll(() =>
      web.locator("#music").evaluate((v) => !v.paused && v.currentTime > 1),
    )
    .toBe(true);
  // A separate Edge data directory registers a real external Windows media session.
  external = await chromium.launchPersistentContext(
    path.join(dir, "external-edge"),
    {
      channel: "msedge",
      headless: false,
      args: ["--enable-features=HardwareMediaKeyHandling"],
      viewport: { width: 800, height: 600 },
    },
  );
  const player = external.pages()[0];
  await player.goto(base + "/external");
  await player.locator("#start").click();
  let session;
  await expect
    .poll(
      async () => {
        const snapshot = await invoke("media_snapshot");
        session = snapshot.sessions.find(
          (s) => s.title === "Deck external test 102",
        );
        return !!session;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  const snapshot = await invoke("media_snapshot");
  expect(
    snapshot.sessions.some((s) => s.title === "Deck embedded test 102"),
  ).toBe(false);
  await invoke("media_control", {
    source: session.id,
    action: "toggle",
    mode: "native",
  });
  await expect
    .poll(() => player.locator("#music").evaluate((v) => v.paused))
    .toBe(true);
  expect(await web.locator("#music").evaluate((v) => v.paused)).toBe(false);
  await invoke("media_control", {
    source: session.id,
    action: "toggle",
    mode: "native",
  });
  await expect
    .poll(() => player.locator("#music").evaluate((v) => v.paused))
    .toBe(false);
  await web.locator("#music").evaluate((v) => v.pause());
  expect(await player.locator("#music").evaluate((v) => v.paused)).toBe(false);
  report.checks.push(
    "Native rounded HWND regions match actual surface bounds in normal, collapsed and HTML video fullscreen modes.",
  );
  report.checks.push(
    "Collapse/expand preserves the loaded native page; centered restore tab is in the 28px frame above the page, with no native overlay outside fullscreen.",
  );
  report.checks.push(
    "External Edge SMTC is detected and paused/resumed directly; embedded media is absent and keeps playing. Pausing embedded media leaves external player playing.",
  );
  report.passed = true;
} catch (error) {
  report.error = String(error.stack || error);
  report.urls = browser
    ?.contexts()
    .flatMap((c) => c.pages().map((p) => p.url()));
  report.body = await page
    ?.locator("body")
    .innerText({ timeout: 2000 })
    .catch(() => "");
  report.nativeStatus = await invoke("browser_snapshot", {
    widgetId: (
      await invoke("load_config")
    ).config.profiles[0].pages[0].widgets.find((w) => w.kind === "browser").id,
  }).catch(String);
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  await external?.close().catch(() => {});
  await browser?.close().catch(() => {});
  child?.kill();
  server.close();
}
