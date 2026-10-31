import { selectValue } from "./select-helper";
import { test, expect } from "@playwright/test";

test("first launch has local site icons, reference widgets and aligned browser; duplicate options are disabled per page", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-26T21:50:00-03:00") });
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  await expect(page.locator(".widget-card")).toHaveCount(10);
  await expect(page.locator(".add-tile")).toHaveCount(2);
  const config = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("deck-studio-preview")!),
  );
  const starter = config.profiles[0].pages[0];
  const web = starter.widgets.find(
    (w: { kind: string }) => w.kind === "browser",
  );
  expect(starter.layout[web.id]).toMatchObject({ w: 9, h: 7 });
  expect(
    await page
      .locator(".deck-tile img")
      .evaluateAll((imgs) =>
        imgs.every(
          (i) =>
            (i as HTMLImageElement).complete &&
            (i as HTMLImageElement).naturalWidth === 128,
        ),
      ),
  ).toBe(true);
  for (const [width, height] of [
    [1600, 900],
    [1920, 1080],
    [2560, 1600],
    [1707, 1067],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page
          .locator(".canvas-viewport")
          .evaluate(
            (el) =>
              el.scrollHeight <= el.clientHeight + 1 &&
              el.scrollWidth <= el.clientWidth + 1,
          ),
      )
      .toBe(true);
    const boxes = await page
      .locator(".canvas-item")
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    boxes.forEach((r, i) => {
      expect(r.bottom).toBeLessThan(height);
      boxes
        .slice(i + 1)
        .forEach((other) =>
          expect(
            r.x < other.right &&
              r.right > other.x &&
              r.y < other.bottom &&
              r.bottom > other.y,
          ).toBe(false),
        );
    });
    await page.screenshot({ path: `test-results/starter-043-${width}.png` });
  }
  await page.setViewportSize({ width: 1707, height: 1067 });
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await expect(page.locator(".widget-option:disabled")).toHaveCount(10);
  await expect(
    page.getByText("Já adicionado nesta página", { exact: true }),
  ).toHaveCount(10);
  await page.screenshot({ path: "test-results/widgets-added-043.png" });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page
    .getByRole("button", { name: "Organizar CPU", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Remover widget", exact: true })
    .click();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await expect(page.locator(".widget-option:disabled")).toHaveCount(9);
  await page.getByRole("button", { name: /^CPU Uso/ }).click();
  await expect(page.locator(".widget-cpu")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".widget-cpu")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Programação 0", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await expect(page.locator(".widget-option:disabled")).toHaveCount(0);
  await page.getByRole("button", { name: /^Navegador Site/ }).click();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page
    .getByRole("button", { name: "Organizar Navegador", exact: true })
    .click();
  await expect(
    page.getByRole("slider", { name: "Largura do navegador" }),
  ).toHaveValue("9");
  await expect(
    page.getByRole("slider", { name: "Altura do navegador" }),
  ).toHaveValue("6");
});

test("the two initial spaces create a shortcut in the clicked slot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto("/");
  await expect(page.locator(".add-tile")).toHaveCount(2);
  await page.locator(".add-tile").nth(1).click();
  await selectValue(page.getByLabel("Tipo de ação"), "url");
  await page.getByLabel("Endereço do site").fill("https://example.org");
  await page.getByLabel("Nome do botão").fill("Novo espaço");
  await page.getByRole("button", { name: "Salvar botão" }).click();
  await expect(page.locator(".add-tile")).toHaveCount(1);
  const panel = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0],
  );
  const created = panel.buttons.find(
    (b: { name: string }) => b.name === "Novo espaço",
  );
  expect(panel.layout[created.id]).toEqual({ x: 21, y: 4, w: 3, h: 3 });
  await page.reload();
  await expect(page.locator(".deck-tile")).toHaveCount(7);
  await expect(page.locator(".add-tile")).toHaveCount(1);
});

test("updating an existing empty or customized panel does not install starter content or resize its browser", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    p.name = "Meu painel";
    p.buttons = [];
    p.widgets = p.widgets.filter((w: { kind: string }) => w.kind === "browser");
    p.layout = { [p.widgets[0].id]: { x: 2, y: 3, w: 12, h: 7 } };
    c.appearance.background = "#235a45";
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  const before = await page.evaluate(() =>
    localStorage.getItem("deck-studio-preview"),
  );
  await page.reload();
  await expect(page.locator(".widget-browser")).toHaveCount(1);
  await expect(page.locator(".deck-tile")).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("deck-studio-preview")),
  ).toBe(before);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    c.profiles[0].pages[0].widgets = [];
    c.profiles[0].pages[0].layout = {};
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await expect(page.locator(".widget-card")).toHaveCount(0);
  await expect(page.locator(".deck-tile")).toHaveCount(0);
});
