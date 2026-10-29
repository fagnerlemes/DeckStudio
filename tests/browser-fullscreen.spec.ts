import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";

test("fullscreen reveal works through video and cross-origin iframe without replacing page APIs", async ({
  page,
  context,
}) => {
  const html = await fs.readFile("tests/fixtures/browser-video.html", "utf8");
  await context.addInitScript(() => {
    const w = window as unknown as {
      chrome: { webview: unknown };
      signals: unknown[];
      originalFullscreen: unknown;
    };
    w.signals = [];
    w.originalFullscreen = Element.prototype.requestFullscreen;
    w.chrome.webview = { postMessage: (data: unknown) => w.signals.push(data) };
  });
  await context.addInitScript({
    path: path.resolve("src-tauri/src/browser_fullscreen.js"),
  });
  await context.route(/\/__fullscreen-(test|frame)$/, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: html.replace(
        "__FRAME_SOURCE__",
        JSON.stringify(
          route.request().url().endsWith("frame")
            ? ""
            : "http://localhost:1420/__fullscreen-frame",
        ),
      ),
    }),
  );
  await page.goto("http://127.0.0.1:1420/__fullscreen-test", {
    waitUntil: "domcontentloaded",
  });
  const count = () =>
    page.evaluate(
      () => (window as unknown as { signals: unknown[] }).signals.length,
    );
  await page.locator("#player").click({ position: { x: 5, y: 5 } });
  await page.evaluate(() =>
    window.postMessage("deck-studio:reveal-video-exit", "*"),
  );
  expect(await count()).toBe(0);
  for (const name of ["Ampliar conteúdo", "Ampliar vídeo"]) {
    const previous = await count();
    await page.getByRole("button", { name, exact: true }).click();
    await expect.poll(count).toBeGreaterThan(previous);
    const entered = await count();
    await page
      .locator(name === "Ampliar vídeo" ? "video" : "#player")
      .click({ force: true, position: { x: 10, y: 10 } });
    await expect.poll(count).toBeGreaterThan(entered);
    await page.keyboard.press("Escape");
    await expect
      .poll(() => page.evaluate(() => document.fullscreenElement === null))
      .toBe(true);
  }
  const frame = page.frameLocator('iframe[title="Player incorporado"]');
  await frame
    .getByRole("button", { name: "Ampliar vídeo", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement?.tagName))
    .toBe("IFRAME");
  const previous = await count();
  await frame
    .locator("video")
    .click({ force: true, position: { x: 10, y: 10 } });
  await expect.poll(count).toBeGreaterThan(previous);
  await page.keyboard.press("Escape");
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement === null))
    .toBe(true);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { originalFullscreen: unknown })
          .originalFullscreen === Element.prototype.requestFullscreen,
    ),
  ).toBe(true);
  expect(await page.evaluate(() => "__TAURI_INTERNALS__" in window)).toBe(
    false,
  );
});
