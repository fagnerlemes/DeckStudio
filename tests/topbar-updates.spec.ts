import { test, expect } from "@playwright/test";

test("update notice opens updates directly, clears when current, and respects reduced motion", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await expect(page.locator(".update-notice")).toHaveCount(0);
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("deck-update-status", {
        detail: { phase: "available", version: "9.0.0" },
      }),
    ),
  );
  const notice = page.getByRole("button", {
    name: "Atualização 9.0.0 disponível. Abrir atualizações",
  });
  await expect(notice).toBeVisible();
  await expect(notice).toHaveCSS("width", "36px");
  expect(
    await notice.evaluate(
      (el) => getComputedStyle(el, "::before").animationName,
    ),
  ).toBe("update-notice-orbit");
  await page.screenshot({ path: "test-results/topbar-update-notice.png" });
  await notice.click();
  await expect(
    page.getByRole("dialog", { name: "Configurações" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Atualizações", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await notice.evaluate(
      (el) => getComputedStyle(el, "::before").animationName,
    ),
  ).toBe("none");
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("deck-update-status", {
        detail: { phase: "current", version: null },
      }),
    ),
  );
  await expect(notice).toHaveCount(0);
});

test("touch notice is tappable without covering the search or monitor selector", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:1420",
          localStorage: [{ name: "deck-studio-hide-guide", value: "true" }],
        },
      ],
    },
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:1420/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("deck-update-status", {
        detail: { phase: "available", version: "9.0.0" },
      }),
    ),
  );
  const notice = page.locator(".update-notice");
  await expect(notice).toHaveCSS("width", "44px");
  const n = await notice.boundingBox(),
    search = await page.locator(".panel-search").boundingBox(),
    monitor = await page.locator(".monitor-picker").boundingBox();
  expect(n!.x).toBeGreaterThanOrEqual(search!.x + search!.width);
  expect(monitor!.x).toBeGreaterThan(n!.x + n!.width);
  await notice.tap();
  await expect(
    page.getByRole("heading", { name: "Atualizações", exact: true }),
  ).toBeVisible();
  await context.close();
});
