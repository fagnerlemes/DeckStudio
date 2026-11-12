import { test, expect } from "./fixtures";

test("background columns flow independently with colors first and compact previews", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  await page.getByRole("button", { name: "Aurora", exact: true }).click();
  await expect(page.locator(".genie-layer")).toHaveCount(0);
  const columns = page.locator(".background-column");
  await expect(columns).toHaveCount(2);
  const models = await page.locator(".background-models").boundingBox();
  const editors = await page.locator(".background-editors").boundingBox();
  const colors = await page.locator(".background-colors").boundingBox();
  const palette = await page
    .getByRole("heading", { name: "Paleta de cores" })
    .boundingBox();
  expect(editors!.y - models!.y - models!.height).toBeLessThanOrEqual(24);
  expect(colors!.y).toBeLessThan(palette!.y);
  expect(
    (await page.locator(".shader-live-preview").boundingBox())!.height,
  ).toBeLessThanOrEqual(105);
  await page
    .locator(".settings-dialog")
    .screenshot({ path: "test-results/background-fix2.png" });
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  const tab = page.locator(".motion-settings[data-part=tab]");
  expect((await tab.boundingBox())!.height).toBeLessThanOrEqual(50);
  await tab.getByText("Personalizar lingueta", { exact: true }).click();
  await expect(
    tab.getByRole("slider", { name: "Tamanho da lingueta" }),
  ).toBeVisible();
  await page.locator(".settings-body").evaluate((e) => (e.scrollTop = 0));
  await page
    .locator(".settings-dialog")
    .screenshot({ path: "test-results/system-fix2.png" });
});

test("widget catalog uses two columns and stacks on a narrow window", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await expect(page.locator(".genie-layer")).toHaveCount(0);
  const cards = page.locator(".widget-picker .widget-option");
  const first = (await cards.nth(0).boundingBox())!,
    second = (await cards.nth(1).boundingBox())!;
  expect(second.y).toBeCloseTo(first.y, 0);
  expect(second.x).toBeGreaterThan(first.x + first.width);
  await page
    .locator(".widget-picker")
    .screenshot({ path: "test-results/widget-picker-fix2.png" });
  await page.setViewportSize({ width: 540, height: 850 });
  const narrowFirst = (await cards.nth(0).boundingBox())!,
    narrowSecond = (await cards.nth(1).boundingBox())!;
  expect(narrowSecond.y).toBeGreaterThan(narrowFirst.y + narrowFirst.height);
  expect(narrowSecond.x).toBeCloseTo(narrowFirst.x, 0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Genie has one timeline and connected strips without a second entrance animation", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.getByRole("button", {
    name: "Configurações",
    exact: true,
  });
  await trigger.focus();
  await trigger.evaluate((b: HTMLButtonElement) => b.click());
  const result = await page.evaluate(() => {
    const dialog = document.querySelector("dialog[open]")!;
    const strips = [...document.querySelectorAll<HTMLElement>(".genie-strip")];
    const animations = strips.map((s) => s.getAnimations()[0]);
    const starts = animations.map((a) => a.startTime);
    const cssAnimation = getComputedStyle(dialog).animationName;
    animations.forEach((a) => {
      a.pause();
      a.currentTime = 213;
    });
    const widths = strips.map((s) => s.getBoundingClientRect().width);
    return {
      cssAnimation,
      starts,
      widths,
      dialogs: document.querySelectorAll("dialog[open]").length,
    };
  });
  expect(result.cssAnimation).toBe("none");
  expect(result.dialogs).toBe(1);
  expect(new Set(result.starts).size).toBe(1);
  expect(result.widths.every((w) => w > 0)).toBe(true);
  await page.screenshot({ path: "test-results/genie-fix2-midpoint.png" });
  await expect(page.locator(".genie-layer")).toHaveCount(0, { timeout: 2500 });
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.locator(".genie-layer")).toHaveCount(0, { timeout: 2500 });
});
