// Own local site and isolated native configuration; never controls the user's media.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd(),
  dir = path.join(root, "test-results", `studio-native-110-${Date.now()}`),
  data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
const fixture = await fs.readFile("tests/fixtures/browser-video.html", "utf8");
const server = createServer((request, res) => {
  const frame = request.url === "/frame";
  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    ...(!frame ? { "x-frame-options": "DENY" } : {}),
  });
  res.end(
    fixture.replace(
      "__FRAME_SOURCE__",
      JSON.stringify(
        frame ? "" : `http://localhost:${server.address().port}/frame`,
      ),
    ),
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
let child, browser, page;
const report = { passed: false, dir, checks: [] };
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9451",
    },
  });
  for (let i = 0; i < 60; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9451", {
        timeout: 700,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  if (!browser) throw Error("Native WebView did not start");
  await expect
    .poll(() => {
      page = browser
        .contexts()[0]
        .pages()
        .find((p) => p.url().includes("tauri.localhost"));
      return !!page;
    })
    .toBe(true);
  await expect(page.locator(".widget-card")).toHaveCount(10, {
    timeout: 20000,
  });
  const loaded = await invoke("load_config");
  expect(path.resolve(loaded.dataDir)).toBe(data);
  const config = loaded.config;
  config.profiles[0].pages[0].widgets.find(
    (w) => w.kind === "browser",
  ).browser.homeUrl = base;
  config.profiles[0].pages[0].widgets.find(
    (w) => w.kind === "browser",
  ).browser.restoreLast = false;
  await invoke("save_config", { config });
  await page.reload();
  await page
    .getByRole("button", { name: "Abrir página inicial", exact: true })
    .click();
  await expect
    .poll(
      () =>
        browser
          .contexts()[0]
          .pages()
          .some((p) => p.url().startsWith(base)),
      { timeout: 20000 },
    )
    .toBe(true);
  const web = browser
    .contexts()[0]
    .pages()
    .find((p) => p.url().startsWith(base));
  await expect
    .poll(() => page.locator(".widget-cpu .metric-value").innerText(), {
      timeout: 15000,
    })
    .toMatch(/\d/);
  await expect
    .poll(() => page.locator(".storage-gauge").count(), { timeout: 15000 })
    .toBe(1);
  await expect
    .poll(() => page.locator(".network-rates polygon").count(), {
      timeout: 15000,
    })
    .toBe(2);
  report.readings = {
    metrics: await invoke("metrics_snapshot"),
    hardware: await invoke("hardware_snapshot"),
  };
  report.checks.push(
    "Native CPU/GPU/RAM, network histories and drive gauge use Windows readings.",
  );
  const before = await invoke("display_state");
  const geometry = () =>
    page
      .locator(".canvas-item")
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  const originalGeometry = await geometry();
  const originalSurface = await page.locator(".browser-surface").boundingBox();
  expect(
    Math.abs(before.size.width / before.size.height - 16 / 9),
  ).toBeLessThan(0.025);
  await web
    .getByRole("button", { name: "Ampliar conteúdo" })
    .click({ force: true });
  await expect
    .poll(() => web.evaluate(() => document.fullscreenElement?.id))
    .toBe("player");
  await expect(page.locator(".browser-widget")).toHaveClass(
    /browser-immersive/,
  );
  await expect(page.locator(".browser-toolbar")).toBeHidden();
  const expanded = await page.locator(".browser-surface").boundingBox();
  const card = await page.locator(".widget-browser").boundingBox();
  expect(expanded.height).toBeGreaterThan(originalSurface.height + 40);
  expect(Math.abs(card.height - expanded.height)).toBeLessThan(10);
  expect(await geometry()).toEqual(originalGeometry);
  expect(await invoke("display_state")).toEqual(before);
  const exitPage = browser
    .contexts()[0]
    .pages()
    .find((p) => p.url().includes("browser-exit.html"));
  expect(exitPage).toBeTruthy();
  const browserId = config.profiles[0].pages[0].widgets.find(
    (w) => w.kind === "browser",
  ).id;
  const exitVisible = async () =>
    (await invoke("browser_snapshot", { widgetId: browserId })).exitVisible;
  const exitVideo = exitPage.getByRole("button", {
    name: "Sair do vídeo ampliado",
    exact: true,
  });
  await expect.poll(exitVisible).toBe(true);
  // The site may only reveal the control; it cannot request an exit or call Deck commands.
  await web.evaluate(() =>
    window.chrome.webview.postMessage(JSON.stringify({ kind: "exit" })),
  );
  expect(await web.evaluate(() => document.fullscreenElement?.id)).toBe(
    "player",
  );
  const denied = await exitPage.evaluate(() =>
    window.__TAURI_INTERNALS__
      .invoke("load_config")
      .then(() => "unexpected access", String),
  );
  expect(denied).toContain("não têm acesso");
  await expect.poll(exitVisible, { timeout: 6000 }).toBe(false);
  await web.locator("#player").click({ force: true });
  await expect.poll(exitVisible).toBe(true);
  await exitVideo.click({ force: true });
  await expect(page.locator(".browser-widget")).not.toHaveClass(
    /browser-immersive/,
  );
  await expect(page.locator(".browser-toolbar")).toBeVisible();
  await expect
    .poll(() => page.locator(".browser-surface").boundingBox())
    .toEqual(originalSurface);
  // A direct video is a replaced element: the exit control stays in a local native child.
  await web
    .getByRole("button", { name: "Ampliar vídeo", exact: true })
    .click({ force: true });
  await expect(page.locator(".browser-widget")).toHaveClass(
    /browser-immersive/,
  );
  await expect.poll(exitVisible).toBe(true);
  await exitVideo.click({ force: true });
  await expect(page.locator(".browser-toolbar")).toBeVisible();
  // The same exit control works through the cross-origin fullscreen iframe chain.
  await web
    .frameLocator('iframe[title="Player incorporado"]')
    .getByRole("button", { name: "Ampliar vídeo", exact: true })
    .click({ force: true });
  await expect(page.locator(".browser-widget")).toHaveClass(
    /browser-immersive/,
  );
  await expect.poll(exitVisible).toBe(true);
  await web.mouse.move(0, 0);
  await expect.poll(exitVisible, { timeout: 6000 }).toBe(false);
  await web
    .frameLocator('iframe[title="Player incorporado"]')
    .locator("video")
    .click({ force: true });
  await expect.poll(exitVisible).toBe(true);
  await exitVideo.click({ force: true });
  await expect(page.locator(".browser-toolbar")).toBeVisible();
  // Escape restores the widget and never changes Deck's fullscreen preference.
  await web
    .getByRole("button", { name: "Ampliar vídeo", exact: true })
    .click({ force: true });
  await expect(page.locator(".browser-widget")).toHaveClass(
    /browser-immersive/,
  );
  await web.keyboard.press("Escape");
  await expect(page.locator(".browser-toolbar")).toBeVisible();
  expect(await invoke("display_state")).toEqual(before);
  expect(await geometry()).toEqual(originalGeometry);
  const zoom = config.profiles[0].pages[0].widgets.find(
    (w) => w.kind === "browser",
  ).browser.zoom;
  await expect
    .poll(async () => {
      const nativeSurface = await page
        .locator(".browser-surface")
        .boundingBox();
      const childViewport = await web.evaluate(() => ({
        width: innerWidth,
        height: innerHeight,
      }));
      return Math.max(
        Math.abs(childViewport.width * zoom - nativeSurface.width),
        Math.abs(childViewport.height * zoom - nativeSurface.height),
      );
    })
    .toBeLessThan(3);
  // Fullscreen on the monitor remains independent from fullscreen inside the widget.
  await page.getByRole("button", { name: "Tela cheia", exact: true }).click();
  await expect
    .poll(async () => (await invoke("display_state")).fullscreen)
    .toBe(true);
  const parentFullscreen = await invoke("display_state");
  expect(parentFullscreen.fullscreen).toBe(true);
  await web
    .getByRole("button", { name: "Ampliar vídeo", exact: true })
    .click({ force: true });
  await expect(page.locator(".browser-widget")).toHaveClass(
    /browser-immersive/,
  );
  await expect.poll(exitVisible).toBe(true);
  await exitVideo.click({ force: true });
  await expect(page.locator(".browser-toolbar")).toBeVisible();
  expect(await invoke("display_state")).toEqual(parentFullscreen);
  await page
    .getByRole("button", { name: "Sair da tela cheia", exact: true })
    .click();
  report.checks.push(
    "Video/container/cross-origin iframe fullscreen covers the widget toolbar; click reveals exit, exit/Escape restore geometry; parent unchanged.",
  );
  await page
    .getByRole("button", { name: "Maximizar ou restaurar janela", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Maximizar ou restaurar janela", exact: true })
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
  await page
    .getByRole("button", { name: "Fechar aplicativo", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Como deseja fechar o Deck Studio?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  report.checks.push(
    "Integrated native minimize, maximize/restore and close prompt work.",
  );
  const old = (await invoke("load_config")).config;
  await page
    .getByRole("button", { name: "Ajustar espaços", exact: true })
    .click();
  await page.getByLabel("Composição do painel").selectOption("free");
  await page
    .getByRole("button", { name: "Aplicar distribuição", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Desfazer ajuste", exact: true })
    .click();
  expect((await invoke("load_config")).config).toEqual(old);
  report.checks.push(
    "Automatic fit and undo persist exact prior geometry through real Rust storage.",
  );
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await expect(page.locator(".browser-surface")).toContainText(
    "Navegador oculto durante a edição",
  );
  await expect
    .poll(() =>
      page
        .locator(".canvas-viewport")
        .evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 &&
            e.scrollHeight <= e.clientHeight + 1,
        ),
    )
    .toBe(true);
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect
    .poll(
      () =>
        page
          .locator(".widget-cpu polygon")
          .getAttribute("points")
          .then((s) => s.split(" ").length),
      { timeout: 60000 },
    )
    .toBeGreaterThanOrEqual(22);
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const png = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(
    path.join(dir, "native-dashboard.png"),
    Buffer.from(png.data, "base64"),
  );
  report.checks.push(
    "Native 16:9 dashboard fits without scrolling; screenshot captured in Organizar so the child is intentionally hidden.",
  );
  report.passed = true;
} finally {
  if (!report.passed && browser) {
    report.diagnostics = await Promise.all(
      browser
        .contexts()[0]
        .pages()
        .filter((p) => p.url().startsWith(base))
        .flatMap((p) =>
          p
            .frames()
            .map((f) =>
              f
                .evaluate(() => ({
                  url: location.href,
                  fullscreen: document.fullscreenElement?.tagName,
                  clicks: window.testClicks,
                  width: innerWidth,
                  height: innerHeight,
                }))
                .catch(String),
            ),
        ),
    );
  }
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  await browser?.close();
  if (child && child.exitCode === null) child.kill();
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
}
