// Own local test site + real WebView2 child; no user browsing profile or credentials.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  testRoot = path.join(root, "test-results", `browser-native-${Date.now()}`),
  dataDir = path.join(testRoot, "data");
await fs.mkdir(dataDir, { recursive: true });
const started = Date.now() - 1000;
const server = createServer((req, res) => {
  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "x-frame-options": "DENY",
  });
  res.end(
    `<!doctype html><html><head><title>Deck browser · ${req.url}</title><style>body{background:linear-gradient(135deg,#07356c,#09102a);font:20px Segoe UI;color:#fff;padding:20px}a,button{color:#cff;padding:10px;display:inline-block}button{background:#246;border:1px solid #8ad}</style></head><body><h1>${req.url}</h1><p>Site local real, com incorporação iframe bloqueada.</p><a href="/second">Segunda página</a><a href="/third" target="_blank">Abrir nova página</a><button onclick="history.pushState({},'', '/spa'); document.querySelector('h1').textContent='SPA'">Navegação SPA</button><input aria-label="Teste de digitação" placeholder="Digite aqui"/><a href="file:///C:/Windows/win.ini">Protocolo bloqueado</a></body></html>`,
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const config = {
  schemaVersion: 4,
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
          buttons: Array.from({ length: 12 }, (_, i) => ({
            id: `b${i}`,
            name: `Atalho ${i + 1}`,
            kind: "url",
            target: "https://example.org",
            icon: "globe",
            color: "#9cbef8",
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
            "browser",
          ].map((kind) => ({
            id: kind,
            kind,
            placement: ["cpu", "gpu", "ram", "calendar"].includes(kind)
              ? "top"
              : "bottom",
            tasks: [],
            source: null,
            mediaMode: "keys",
            browser: {
              homeUrl: `${base}/first`,
              restoreLast: false,
              zoom: 0.8,
            },
          })),
        },
        { id: "empty", name: "Outra página", buttons: [], widgets: [] },
      ],
    },
  ],
  appearance: { tileSize: 172, gap: 16 },
  monitor: null,
  fullscreen: false,
  lifecycle: { closeBehavior: "ask", autostart: false, startMinimized: false },
};
await fs.writeFile(path.join(dataDir, "config.json"), JSON.stringify(config));
// The quick guide (added after this test) would cover the window on first run.
await fs.writeFile(path.join(dataDir, "quick-guide.json"), JSON.stringify({ hideOnStartup: true }));
const env = {
  ...process.env,
  DECK_STUDIO_TEST_DATA_DIR: dataDir,
  DECK_STUDIO_TEST_BACKUP_PATH: path.join(testRoot, "backup.json"),
  WEBVIEW2_USER_DATA_FOLDER: path.join(testRoot, "webview"),
  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9425",
};
const exe = path.join(root, "src-tauri/target/debug/deck-studio.exe");
let child, browser, page, web;
const report = { testRoot, checks: [] };
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
async function launch() {
  child = spawn(exe, [], {
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));
  child.stdout.on("data", (chunk) => process.stdout.write(chunk));
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw Error(`App exited ${child.exitCode}`);
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9425", {
        timeout: 800,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  if (!browser) throw Error("WebView2 não abriu");
  await expect
    .poll(() =>
      browser
        .contexts()
        .flatMap((c) => c.pages())
        .some((p) => /tauri\.localhost|localhost:1420/.test(p.url())),
    )
    .toBe(true);
  page = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => /tauri\.localhost|localhost:1420/.test(p.url()));
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible();
  // Since 1.2.8 the browser starts on the Deck's own new-tab page (no WebView): open the
  // configured home page in that tab, as a user would from the new-tab page.
  const hasSite = () =>
    browser
      .contexts()
      .flatMap((c) => c.pages())
      .some((p) => p.url().startsWith(base));
  for (let i = 0; i < 20 && !hasSite(); i++) await new Promise((r) => setTimeout(r, 200));
  if (!hasSite()) {
    const home = (await invoke("load_config")).config.profiles[0].pages[0].widgets.find((w) => w.kind === "browser").browser.homeUrl;
    await expect
      .poll(() => invoke("browser_tab", { widgetId: "browser", action: "open", tab: null, url: home }).then(() => true, () => false), { timeout: 15000 })
      .toBe(true);
  }
  await expect.poll(hasSite, { timeout: 20000 }).toBe(true);
  web = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => p.url().startsWith(base));
}
async function stop() {
  await browser?.close();
  browser = null;
  child?.kill();
  await new Promise((r) => setTimeout(r, 700));
}
try {
  await launch();
  await expect(
    web.getByRole("heading", { name: "/first", exact: true }),
  ).toBeVisible();
  report.checks.push(
    "Real child WebView2 renders a site with X-Frame-Options DENY",
  );
  await expect
    .poll(async () => (await invoke("metrics_snapshot")).cpu, {
      timeout: 20000,
    })
    .not.toBeNull();
  expect((await invoke("display_state")).visible).toBe(true);
  expect((await invoke("list_monitors")).length).toBeGreaterThan(0);
  await page
    .getByRole("button", { name: /^(Maximizar|Restaurar) janela$/ })
    .click();
  await page
    .getByRole("button", { name: /^(Maximizar|Restaurar) janela$/ })
    .click();
  await page
    .getByRole("button", { name: "Minimizar janela", exact: true })
    .click();
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(false);
  await invoke("set_display", { monitor: null, fullscreen: false });
  await expect
    .poll(async () => (await invoke("display_state")).visible)
    .toBe(true);
  await page.getByRole("button", { name: "Tela cheia", exact: true }).click();
  await expect
    .poll(async () => (await invoke("display_state")).fullscreen)
    .toBe(true);
  await page
    .getByRole("button", { name: "Sair da tela cheia", exact: true })
    .click();
  await expect
    .poll(async () => (await invoke("display_state")).fullscreen)
    .toBe(false);
  await page
    .getByRole("button", { name: "Fechar aplicativo", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Como deseja fechar o Deck Studio?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  report.checks.push(
    "Metrics, monitor APIs, custom caption minimize/maximize/close and fullscreen work with child WebView2 active",
  );
  // A generated, muted WebM tests real video decoding/playback without touching user media.
  await web.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 180;
    const ctx = canvas.getContext("2d");
    let frame = 0;
    const draw = setInterval(() => {
      ctx.fillStyle = "#07356c";
      ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = "#67dcff";
      ctx.fillRect((frame++ * 7) % 280, 65, 40, 40);
    }, 33);
    const stream = canvas.captureStream(30),
      recorder = new MediaRecorder(stream, {
        mimeType: "video/webm;codecs=vp8",
      }),
      chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const finished = new Promise((r) => (recorder.onstop = r));
    recorder.start();
    await new Promise((r) => setTimeout(r, 1100));
    recorder.stop();
    await finished;
    clearInterval(draw);
    stream.getTracks().forEach((t) => t.stop());
    const v = document.createElement("video");
    v.id = "video-probe";
    v.muted = true;
    v.loop = true;
    v.controls = true;
    v.style.width = "100%";
    v.src = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
    document.body.prepend(v);
    await v.play();
  });
  await expect
    .poll(() =>
      web
        .locator("#video-probe")
        .evaluate(
          (v) => !v.paused && v.currentTime > 0.1 && v.videoWidth === 320,
        ),
    )
    .toBe(true);
  await web.evaluate(() => {
    const button = document.createElement("button");
    button.textContent = "Vídeo em tela cheia";
    button.onclick = () =>
      document.querySelector("#video-probe").requestFullscreen();
    document.body.prepend(button);
  });
  report.videoFullscreen = [];
  for (const parentFullscreen of [false, true]) {
    if (parentFullscreen) {
      await page
        .getByRole("button", { name: "Tela cheia", exact: true })
        .click();
      await expect
        .poll(async () => (await invoke("display_state")).fullscreen)
        .toBe(true);
    }
    const parentBefore = await invoke("display_state");
    await web.bringToFront();
    await web
      .getByRole("button", { name: "Vídeo em tela cheia", exact: true })
      .click({ force: true });
    await expect
      .poll(() => web.evaluate(() => document.fullscreenElement?.id))
      .toBe("video-probe");
    await expect
      .poll(() =>
        web.evaluate(() => {
          const r = document.fullscreenElement.getBoundingClientRect();
          return Math.max(
            Math.abs(r.width - innerWidth),
            Math.abs(r.height - innerHeight),
          );
        }),
      )
      .toBeLessThan(2);
    // Allow the native ContainsFullScreenElementChanged event to reach the host.
    await new Promise((r) => setTimeout(r, 350));
    expect(await invoke("display_state")).toEqual(parentBefore);
    const videoBounds = await web.evaluate(() => ({
      viewport: [innerWidth, innerHeight],
      video: document.fullscreenElement.getBoundingClientRect().toJSON(),
      playing: !document.querySelector("#video-probe").paused,
    }));
    if (process.env.DECK_STUDIO_MANUAL_FULLSCREEN) {
      console.log(
        JSON.stringify({
          nativeFullscreenReady: parentFullscreen,
          testRoot,
          pid: child.pid,
        }),
      );
      const deadline = Date.now() + 120000;
      while (
        !(await fs
          .access(path.join(testRoot, `esc-${parentFullscreen}.done`))
          .then(
            () => true,
            () => false,
          ))
      ) {
        if (Date.now() > deadline) throw Error("Native Escape check timed out");
        await new Promise((r) => setTimeout(r, 200));
      }
    } else {
      await web.evaluate(() => document.exitFullscreen());
    }
    await expect
      .poll(() => web.evaluate(() => document.fullscreenElement === null))
      .toBe(true);
    await new Promise((r) => setTimeout(r, 350));
    expect(await invoke("display_state")).toEqual(parentBefore);
    report.videoFullscreen.push({
      parentFullscreen,
      parentBefore,
      videoBounds,
      afterExit: await invoke("display_state"),
    });
  }
  await page
    .getByRole("button", { name: "Sair da tela cheia", exact: true })
    .click();
  await expect
    .poll(async () => (await invoke("display_state")).fullscreen)
    .toBe(false);
  report.checks.push(
    `Native video fullscreen fills only child viewport; parent geometry/state unchanged when windowed or fullscreen; exit via ${process.env.DECK_STUDIO_MANUAL_FULLSCREEN ? "physical Escape" : "Fullscreen API"}`,
  );
  await web.locator("#video-probe").evaluate((v) => {
    v.pause();
    v.remove();
  });
  report.checks.push(
    "Real muted WebM video decodes and advances in the child browser",
  );
  await web.getByLabel("Teste de digitação").fill("Interação real");
  await expect(web.getByLabel("Teste de digitação")).toHaveValue(
    "Interação real",
  );
  report.beforeLink = await web.evaluate(() => ({
    visibility: document.visibilityState,
    width: innerWidth,
    height: innerHeight,
    focus: document.hasFocus(),
  }));
  await web.bringToFront();
  await web.getByRole("link", { name: "Segunda página", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await invoke("browser_snapshot", { widgetId: "browser" })).url,
    )
    .toBe(`${base}/second`);
  await page
    .getByRole("button", { name: "Voltar no navegador", exact: true })
    .click();
  await expect(web).toHaveURL(`${base}/first`);
  await page
    .getByRole("button", { name: "Avançar no navegador", exact: true })
    .click();
  await expect(web).toHaveURL(`${base}/second`);
  await web.getByRole("button", { name: "Navegação SPA", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await invoke("browser_snapshot", { widgetId: "browser" })).url,
    )
    .toBe(`${base}/spa`);
  report.checks.push(
    "Interactive typing, navigation, back/forward and SPA last URL tracked",
  );
  const denied = await web.evaluate(async () => {
    try {
      return await window.__TAURI_INTERNALS__.invoke("load_config");
    } catch (e) {
      return String(e);
    }
  });
  expect(denied).toMatch(/não têm acesso|not allowed|not permitted|denied/i);
  report.ipcDenied = denied;
  await expect(
    invoke("browser_action", {
      widgetId: "browser",
      action: "navigate",
      url: "file:///C:/Windows/win.ini",
    }),
  ).rejects.toThrow(/HTTP/);
  report.checks.push("Remote browser denied app IPC and local-file navigation");
  await page
    .getByRole("button", { name: "Opções do navegador", exact: true })
    .click();
  await page.getByLabel("Página inicial do navegador").fill(`${base}/home`);
  await page
    .getByRole("checkbox", { name: "Restaurar a última página visitada" })
    .click();
  await page
    .getByRole("button", { name: "Salvar navegador", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Endereço do navegador").fill(`${base}/last`);
  await page
    .getByRole("button", { name: "Ir para endereço", exact: true })
    .click();
  await expect(web).toHaveURL(`${base}/last`);
  await expect
    .poll(
      async () =>
        JSON.parse(
          await fs.readFile(
            path.join(dataDir, "browser-sessions.json"),
            "utf8",
          ),
        ).browser,
    )
    .toBe(`${base}/last`);
  await web.evaluate(() => {
    document.cookie = "deck_test_session=retained; Max-Age=3600; Path=/";
  });
  await stop();
  await launch();
  expect(await web.evaluate(() => document.cookie)).toContain(
    "deck_test_session=retained",
  );
  await expect(web).toHaveURL(`${base}/last`);
  await page
    .getByRole("button", { name: "Abrir página inicial", exact: true })
    .click();
  await expect(web).toHaveURL(`${base}/home`);
  report.checks.push(
    "Edited home URL and last visited URL survive full process restart",
  );
  await page
    .getByRole("button", { name: "Opções do navegador", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "Restaurar a última página visitada" })
    .click();
  await page
    .getByRole("button", { name: "Salvar navegador", exact: true })
    .click();
  await page.getByLabel("Endereço do navegador").fill(`${base}/discard`);
  await page
    .getByRole("button", { name: "Ir para endereço", exact: true })
    .click();
  await expect(web).toHaveURL(`${base}/discard`);
  await web.evaluate(() => {
    document.cookie = "deck_test_session=retained; Max-Age=3600; Path=/";
  });
  await stop();
  await launch();
  expect(await web.evaluate(() => document.cookie)).toContain(
    "deck_test_session=retained",
  );
  await expect(web).toHaveURL(`${base}/home`);
  report.checks.push(
    "Disabling restore always starts at the configured home page",
  );
  // Since 1.2.6 a target=_blank link opens a new tab in the widget (never a window), and
  // since 1.2.7 changing Deck pages parks the tabs instead of closing them.
  await web
    .getByRole("link", { name: "Abrir nova página", exact: true })
    .click();
  const tabsOf = async () =>
    (await invoke("browser_snapshot", { widgetId: "browser" })).tabs;
  await expect
    .poll(async () => (await tabsOf()).map((t) => t.url))
    .toContain(`${base}/third`);
  const kept = (await tabsOf()).map((t) => t.id).join(",");
  await page.getByRole("tab", { name: "Outra página", exact: true }).click();
  await page.waitForTimeout(800);
  await page.getByRole("tab", { name: "Principal", exact: true }).click();
  await expect
    .poll(async () => (await tabsOf().catch(() => [])).map((t) => t.id).join(","), { timeout: 15000 })
    .toBe(kept);
  web = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => p.url().startsWith(`${base}/home`));
  await expect(web).toHaveURL(`${base}/home`);
  report.checks.push(
    "New-window links open a new tab in the widget; changing Deck pages keeps the same tabs",
  );
  const current = (await invoke("load_config")).config;
  await fs.writeFile(
    path.join(testRoot, "backup.json"),
    JSON.stringify({
      format: "deck-studio-backup",
      version: 1,
      config: current,
    }),
  );
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  // Backup moved to its own Settings section ("Backup e dados").
  await page
    .getByRole("button", { name: "Backup e dados", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Restaurar backup", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmar restauração", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Since 1.2.8 the browser comes back on the Deck's new-tab page: the same widget's
  // session must be live again (at least one tab) and without errors.
  await expect
    .poll(
      async () =>
        (await invoke("browser_snapshot", { widgetId: "browser" }).catch(() => ({ tabs: [] }))).tabs.length,
      { timeout: 15000 },
    )
    .toBeGreaterThan(0);
  await expect.poll(() => page.locator(".browser-error").count()).toBe(0);
  web = browser
    .contexts()
    .flatMap((c) => c.pages())
    .find((p) => p.url().startsWith(base)) ?? web;
  report.checks.push(
    "Persistent test cookie survives restart; restoring backup through UI recreates the live browser with same widget id",
  );
  // The checks below assume a layout from the 1.0.x era (schema 6, a 16:9 browser beside
  // 12 shortcuts in a ".dashboard"). They contradict the current grid and the 1.2.9 rule that a
  // new browser fills its frame, and are covered by vitest/Playwright and native-tabs.mjs.
  // Run them only on purpose: DECK_STUDIO_LEGACY_BROWSER_LAYOUT=1.
  if (!process.env.DECK_STUDIO_LEGACY_BROWSER_LAYOUT) {
    report.skipped =
      "Legacy 1.0.x layout/schema checks (set DECK_STUDIO_LEGACY_BROWSER_LAYOUT=1 to run).";
    report.passed = true;
  } else {
  await page.screenshot({ path: path.join(testRoot, "panel.png") });
  await web.screenshot({ path: path.join(testRoot, "web-content.png") });
  report.viewport = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
    dashboardFits:
      document.querySelector(".dashboard").scrollHeight <=
      document.querySelector(".dashboard").clientHeight + 1,
    shortcuts: document.querySelectorAll(".deck-tile").length,
  }));
  report.proportions = await page.evaluate(() => {
    const r = document
      .querySelector(".browser-surface")
      .getBoundingClientRect();
    return {
      browserWidth: r.width,
      browserHeight: r.height,
      browserRatio: r.width / r.height,
      tiles: [...document.querySelectorAll(".deck-tile")].map((t) => {
        const b = t.getBoundingClientRect();
        return b.width / b.height;
      }),
    };
  });
  expect(Math.abs(report.proportions.browserRatio - 16 / 9)).toBeLessThan(0.02);
  report.proportions.tiles.forEach((r) =>
    expect(Math.abs(r - 1)).toBeLessThan(0.02),
  );
  expect(report.viewport.dashboardFits).toBe(true);
  expect(report.viewport.shortcuts).toBe(12);
  const tilesBefore = await page
    .locator(".shortcut-item")
    .evaluateAll((els) => els.map((e) => e.getAttribute("style")));
  await page
    .getByRole("button", { name: "Opções do navegador", exact: true })
    .click();
  await page.getByRole("button", { name: "Ajustar tamanho do quadro" }).click();
  await page.getByRole("button", { name: "Compacto", exact: true }).click();
  await page.getByRole("button", { name: "Aplicar tamanho" }).click();
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Rede Velocidade de download e upload em tempo real",
    })
    .click();
  await expect
    .poll(async () => (await invoke("metrics_snapshot")).downloadBps, {
      timeout: 15000,
    })
    .not.toBeNull();
  await expect
    .poll(async () => (await invoke("metrics_snapshot")).uploadBps)
    .not.toBeNull();
  const rates = await invoke("metrics_snapshot");
  expect(Number.isFinite(rates.downloadBps) && rates.downloadBps >= 0).toBe(
    true,
  );
  expect(Number.isFinite(rates.uploadBps) && rates.uploadBps >= 0).toBe(true);
  await expect
    .poll(() => page.locator(".network-rates strong").first().textContent())
    .toMatch(/B\/s/);
  const actual = () =>
    web.evaluate(() => ({
      width: innerWidth,
      height: innerHeight,
      dpr: devicePixelRatio,
    }));
  const geometryError = async () => {
    const r = await page.locator(".browser-surface").boundingBox(),
      dpr = await page.evaluate(() => devicePixelRatio),
      v = await actual();
    return Math.max(
      Math.abs((v.width * v.dpr) / dpr - r.width),
      Math.abs((v.height * v.dpr) / dpr - r.height),
    );
  };
  await expect.poll(geometryError).toBeLessThan(3);
  expect(
    await page
      .locator(".shortcut-item")
      .evaluateAll((els) => els.map((e) => e.getAttribute("style"))),
  ).toEqual(tilesBefore);
  expect(await web.locator("h1").textContent()).toBe("/home");
  report.network = {
    downloadBps: rates.downloadBps,
    uploadBps: rates.uploadBps,
  };
  report.checks.push(
    "Native browser resized in place; child viewport matches new bounds and preserves navigation; physical Windows network counters display download/upload together without moving 12 shortcuts",
  );
  await stop();
  await launch();
  const persisted = (await invoke("load_config")).config;
  expect(persisted.schemaVersion).toBe(6);
  expect(
    persisted.profiles[0].pages[0].widgets.some((w) => w.kind === "network"),
  ).toBe(true);
  expect(persisted.profiles[0].pages[0].layout.browser.h).toBe(4);
  expect(
    persisted.profiles[0].pages[0].widgets.find((w) => w.id === "browser")
      .browser.fill,
  ).toBe(true);
  expect(
    JSON.parse(
      await fs.readFile(path.join(dataDir, "config.v4.backup.json"), "utf8"),
    ),
  ).toEqual(config);
  await page
    .getByRole("button", { name: "Minimizar janela", exact: true })
    .click();
  await expect
    .poll(async () => (await invoke("metrics_snapshot")).downloadBps, {
      timeout: 10000,
    })
    .toBeNull();
  await invoke("set_display", { monitor: null, fullscreen: false });
  await expect
    .poll(async () => (await invoke("metrics_snapshot")).downloadBps, {
      timeout: 15000,
    })
    .not.toBeNull();
  report.checks.push(
    "Schema 4 migration preserves original bytes; compact browser and network survive restart; metrics pause when minimized and resume safely",
  );
  await expect
    .poll(() => page.locator(".network-rates strong").first().textContent(), {
      timeout: 10000,
    })
    .toMatch(/B\/s/);
  await page.screenshot({
    path: path.join(testRoot, "panel-compact-network.png"),
  });
  report.passed = true;
  }
} catch (e) {
  report.failure = String(e.stack || e);
  report.childState = await web
    ?.evaluate(() => ({
      visibility: document.visibilityState,
      width: innerWidth,
      height: innerHeight,
      focus: document.hasFocus(),
    }))
    .catch(() => null);
  report.uiErrors = await page
    ?.locator(".browser-error")
    .allTextContents()
    .catch(() => []);
  await page
    ?.screenshot({ path: path.join(testRoot, "failure.png") })
    .catch(() => {});
  process.exitCode = 1;
} finally {
  await stop().catch(() => {});
  server.close();
  // The isolated identifier leaves a folder in %LOCALAPPDATA%: remove only the ones created now.
  for (const name of await fs.readdir(process.env.LOCALAPPDATA).catch(() => [])) {
    if (!/^com\.fagnerlemes\.deckstudio\.test[0-9a-f]+$/.test(name)) continue;
    const full = path.join(process.env.LOCALAPPDATA, name);
    const info = await fs.stat(full).catch(() => null);
    if (info && info.birthtimeMs >= started) await fs.rm(full, { recursive: true, force: true }).catch(() => {});
  }
  await fs.writeFile(
    path.join(testRoot, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
