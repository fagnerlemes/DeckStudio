import { test, expect } from "@playwright/test";

test("display standby is adjacent to shutdown and sends only one fixed request", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.isTauri = true;
    w.calls = [];
    w.__TAURI_INTERNALS__ = {
      invoke: (command: string) => {
        w.calls.push(command);
        return new Promise((resolve, reject) => { w.resolve = resolve; w.reject = reject; });
      },
    };
  });
  await page.goto("/tests/fixtures/system-actions.html");
  const standby = page.getByRole("button", { name: "Apagar todas as telas", exact: true });
  const shutdown = page.getByRole("button", { name: "Desligar computador", exact: true });
  expect(await standby.evaluate(el => el.nextElementSibling?.getAttribute("aria-label"))).toBe("Desligar computador");
  await standby.click();
  await expect(standby).toBeDisabled();
  await expect(shutdown).toBeDisabled();
  expect(await page.evaluate(() => (window as any).calls)).toEqual(["turn_off_displays"]);
  await page.evaluate(() => (window as any).reject(Error("Windows indisponível")));
  await expect(page.getByRole("alert")).toContainText("Windows indisponível");
  await expect(standby).toBeEnabled();
  await standby.focus();
  await page.keyboard.press("Enter");
  await page.evaluate(() => (window as any).resolve());
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).calls)).toEqual(["turn_off_displays", "turn_off_displays"]);
});

test("standby and shutdown remain unavailable in browser preview", async ({ page }) => {
  await page.goto("/tests/fixtures/system-actions.html");
  await expect(page.getByRole("button", { name: "Apagar todas as telas", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Desligar computador", exact: true })).toBeDisabled();
});

test("the complete toolbar fits both power actions at 800px", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto("/");
  const standby = page.getByRole("button", { name: "Apagar todas as telas", exact: true });
  const shutdown = page.getByRole("button", { name: "Desligar computador", exact: true });
  await expect(standby).toBeVisible();
  await expect(shutdown).toBeVisible();
  const a = (await standby.boundingBox())!, b = (await shutdown.boundingBox())!;
  expect(Math.abs(a.y-b.y)).toBeLessThan(2);
  expect(a.x+a.width).toBeLessThanOrEqual(b.x);
  expect(b.x+b.width).toBeLessThanOrEqual(800);
  await page.locator(".topbar").screenshot({path:"test-results/display-power-toolbar.png"});
});
