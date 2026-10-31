import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

async function mockSignal(page: Page) {
  await page.addInitScript(() => {
    const fixture = {
      state: {
        enabled: true,
        brightness: 70,
        effectId: "visor",
        effectName: "Visor",
        color: "#7e040f",
      },
      calls: [] as unknown[],
      offline: false,
    };
    Object.assign(window, { signalFixture: fixture });
  });
  // Intercept only this adapter module, including Vite HMR cache keys.
  await page.route("**/src/lighting.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
    const fixture = window.signalFixture;
    export const lightingApi = {};
    lightingApi.snapshot = async () => {
      if (fixture.offline) throw new Error("SignalRGB indisponível");
      return { ...fixture.state };
    };
    lightingApi.effects = async () => [
      { id: "visor", name: "Visor" },
      { id: "Solid Color.html", name: "Solid Color" },
      { id: "rainbow", name: "Rainbow" },
    ];
    lightingApi.control = async (action) => {
      fixture.calls.push(action);
      if (action.kind === "power") fixture.state.enabled = action.value;
      if (action.kind === "brightness") fixture.state.brightness = action.value;
      if (action.kind === "color") fixture.state.color = action.value.color;
      if (action.kind === "effect") {
        fixture.state.effectId = action.value;
        fixture.state.effectName = action.value;
      }
      return { ...fixture.state };
    };
  `,
    }),
  );
  await page.reload();
}

test("lighting is opt-in, controls Visor independently and persists", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await mockSignal(page);
  await expect(page.locator(".widget-lighting")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Iluminação/ })
    .click();
  const widget = page.getByRole("article", { name: "Iluminação", exact: true });
  await expect(widget.getByText("SignalRGB conectado")).toBeVisible();
  await expect(widget.getByRole("combobox")).toHaveAttribute(
    "data-value",
    "visor",
  );
  await widget.getByRole("button", { name: "Cor ciano", exact: true }).click();
  await expect(
    widget.getByRole("button", { name: "Cor ciano", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(widget.getByRole("combobox")).toHaveAttribute(
    "data-value",
    "visor",
  );
  await widget
    .getByRole("button", { name: "Apagar iluminação", exact: true })
    .click();
  await expect(
    widget.getByRole("button", { name: "Ligar iluminação", exact: true }),
  ).toHaveClass(/is-off/);
  await widget
    .getByRole("button", { name: "Ligar iluminação", exact: true })
    .click();
  const slider = widget.getByRole("slider");
  await slider.focus();
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("71");
  const sizes = await widget
    .locator(".lighting-body")
    .evaluate((el) => ({ scroll: el.scrollHeight, height: el.clientHeight }));
  expect(sizes.scroll).toBeLessThanOrEqual(sizes.height + 1);
  await slider.blur();
  await page.locator(".toast").getByRole("button").click();
  await widget.screenshot({ path: "test-results/lighting-expanded.png" });
  await page.reload();
  await mockSignal(page);
  await expect(widget).toBeVisible();
  await expect(widget.getByRole("combobox")).toHaveAttribute(
    "data-value",
    "visor",
  );
});

test("3x3 lighting keeps the slider inside and exposes full controls in options", async ({
  page,
}) => {
  await page.goto("/");
  await mockSignal(page);
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Iluminação/ })
    .click();
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const pg = c.profiles[0].pages[0];
    pg.layout[
      pg.widgets.find((w: { kind: string }) => w.kind === "lighting").id
    ] = { x: 0, y: 0, w: 3, h: 3 };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await mockSignal(page);
  const widget = page.getByRole("article", { name: "Iluminação", exact: true });
  await expect(widget.getByRole("slider")).toBeEnabled();
  await expect(widget.getByRole("combobox")).toHaveCount(0);
  const bounds = await widget.boundingBox();
  await expect(widget.locator(".widget-icon")).toBeVisible();
  const heading = (await widget.locator("h2").boundingBox())!;
  const options = (await widget
    .getByRole("button", { name: "Opções de Iluminação" })
    .boundingBox())!;
  expect(heading.x + heading.width).toBeLessThanOrEqual(options.x);
  const slider = await widget.getByRole("slider").boundingBox();
  expect(slider!.y + slider!.height).toBeLessThan(
    bounds!.y + bounds!.height - 3,
  );
  await widget.screenshot({ path: "test-results/lighting-compact.png" });
  await widget.getByRole("button", { name: "Opções de Iluminação" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox")).toHaveAttribute(
    "data-value",
    "visor",
  );
  await expect(dialog.getByText(/mantém|preserva/)).toBeVisible();
  await page.evaluate(() => {
    (window as any).signalFixture.offline = true;
  });
  await expect(
    dialog.getByRole("button", { name: "Ligar iluminação", exact: true }),
  ).toBeDisabled({ timeout: 6000 });
  await expect(dialog.getByRole("alert")).toContainText(
    "SignalRGB indisponível",
  );
  await page.evaluate(() => {
    (window as any).signalFixture.offline = false;
  });
  await dialog.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(
    dialog.getByRole("button", { name: "Apagar iluminação", exact: true }),
  ).toBeEnabled();
});

test("progressive sizes keep controls visible and effect menus inside the widget", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto("/");
  await mockSignal(page);
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Iluminação/ })
    .click();
  for (const [w, h] of [3, 4, 5, 6].flatMap((w) =>
    [3, 4, 5, 6, 7].map((h) => [w, h]),
  )) {
    await page.evaluate(
      ([w, h]) => {
        const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
        const pg = c.profiles[0].pages[0];
        pg.layout[
          pg.widgets.find((v: { kind: string }) => v.kind === "lighting").id
        ] = { x: 0, y: 0, w, h };
        localStorage.setItem("deck-studio-preview", JSON.stringify(c));
      },
      [w, h],
    );
    await page.reload();
    const widget = page.getByRole("article", {
      name: "Iluminação",
      exact: true,
    });
    await expect(widget.getByRole("slider")).toBeEnabled();
    const box = (await widget.boundingBox())!;
    for (const selector of [
      ".lighting-power-icon",
      ".lighting-brightness",
      ".lighting-effect",
      ".lighting-colors",
      ".lighting-apply-color",
    ]) {
      const el = widget.locator(selector);
      if (!(await el.count())) continue;
      const b = (await el.boundingBox())!;
      expect(b.y, `${w}x${h} ${selector} top`).toBeGreaterThanOrEqual(
        box.y + 3,
      );
      expect(
        b.y + b.height,
        `${w}x${h} ${selector} bottom`,
      ).toBeLessThanOrEqual(box.y + box.height - 3);
      expect(b.x + b.width, `${w}x${h} ${selector} right`).toBeLessThanOrEqual(
        box.x + box.width - 3,
      );
    }
    if (w >= 5) {
      const trigger = widget.getByRole("combobox");
      await trigger.click();
      const list = widget.getByRole("listbox");
      await expect(list).toBeVisible();
      const b = (await list.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(box.x + 3);
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width - 3);
      expect(b.y).toBeGreaterThanOrEqual(box.y + 3);
      expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height - 3);
      await trigger.press("End");
      await trigger.press("Enter");
      await expect(trigger).toHaveAttribute("data-value", "rainbow");
      await trigger.click();
      await trigger.press("Escape");
      await expect(list).toHaveCount(0);
    }
    await widget.screenshot({
      path: `test-results/fix5-lighting-${w}x${h}.png`,
    });
  }
});
