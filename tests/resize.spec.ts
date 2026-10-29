import { test, expect } from "./fixtures";
test("widget edges resize, snap and persist; compact network and controls remain usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1707, height: 960 });
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    p.widgets = ["network", "controls", "media", "cpu"].map((kind) => ({
      id: kind,
      kind,
      placement: "bottom",
      tasks: [],
      source: null,
      mediaMode: "native",
    }));
    p.layout = {
      network: { x: 6, y: 4, w: 6, h: 4 },
      controls: { x: 0, y: 0, w: 3, h: 3 },
      media: { x: 0, y: 7, w: 3, h: 5 },
      cpu: { x: 14, y: 4, w: 4, h: 4 },
    };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  const saved = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
          .pages[0].layout,
    );
  const shapes = () =>
    page
      .locator(".canvas-item")
      .evaluateAll((els) => els.map((el) => el.getAttribute("style")));
  const before = await shapes();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  expect(await shapes()).toEqual(before);
  expect(await page.locator(".resize-edge").count()).toBe(32);
  expect(await page.locator(".shortcut-item .resize-edge").count()).toBe(0);
  const item = page.locator('[data-layout-id="network"]');
  const cell = await page
    .locator(".deck-canvas")
    .evaluate((el) => el.getBoundingClientRect().width / 24);
  const edge = await item.locator(".resize-se").boundingBox();
  const x = edge!.x + edge!.width / 2,
    y = edge!.y + edge!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 3 * cell, y + 2 * cell, { steps: 6 });
  await expect(item).toHaveAttribute("data-grid-width", "3");
  await expect(item).toHaveAttribute("data-grid-height", "6");
  await page.mouse.up();
  await expect(item).toHaveAttribute("data-grid-width", "3");
  await expect(item).toHaveAttribute("data-grid-height", "6");
  expect((await saved()).network).toEqual({ x: 6, y: 4, w: 6, h: 4 });
  const rates = await item
    .locator(".network-rates > div")
    .evaluateAll((els) =>
      els.map((el) => ({
        x: el.getBoundingClientRect().x,
        y: el.getBoundingClientRect().y,
      })),
    );
  expect(Math.abs(rates[0].x - rates[1].x)).toBeLessThan(1);
  expect(rates[1].y).toBeGreaterThan(rates[0].y + 30);
  const controls = page.locator(".widget-controls");
  await expect(
    controls.getByRole("button", { name: "Silenciar áudio", exact: true }),
  ).toBeVisible();
  await expect(controls.locator(".quick-controls span").first()).toBeHidden();
  await expect(
    controls.getByRole("slider", { name: "Volume do sistema" }),
  ).toBeVisible();
  // Cancel must restore both the preview and persisted geometry.
  const e = await item.locator(".resize-e").boundingBox();
  await page.mouse.move(e!.x + 5, e!.y + 10);
  await page.mouse.down();
  await page.mouse.move(e!.x + 5 + cell, e!.y + 10);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(item).toHaveAttribute("data-grid-width", "3");
  expect((await saved()).network.w).toBe(6);
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.reload();
  expect((await saved()).network).toEqual({ x: 6, y: 4, w: 3, h: 6 });
  // Window scaling does not change cell geometry.
  await page.setViewportSize({ width: 1280, height: 720 });
  expect((await saved()).network).toEqual({ x: 6, y: 4, w: 3, h: 6 });
});
