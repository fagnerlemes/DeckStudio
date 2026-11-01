import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, width = 24) {
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await page.evaluate(
    ({ width }) => {
      const config = JSON.parse(localStorage.getItem("deck-studio-preview")!);
      const target = config.profiles[0].pages[0];
      config.activeProfileId = config.profiles[0].id;
      config.sidebarCollapsed = false;
      target.buttons = [];
      target.widgets = [{ ...target.widgets[0], id: "wall", kind: "spacer" }];
      target.layout = { wall: { x: 0, y: 0, w: width, h: 13 } };
      target.locked = [];
      localStorage.setItem("deck-studio-preview", JSON.stringify(config));
    },
    { width },
  );
  await page.reload();
}
async function add(page: Page) {
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page.getByRole("button", { name: /^Espaço reservado/ }).click();
}
const warning = (page: Page) =>
  page.getByRole("dialog", { name: "Encaixe o widget antes de concluir" });
const savedPage = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0],
  );

test("overflow starts a draft, blocks conclusion and Escape, and cancellation keeps other edits", async ({
  page,
}) => {
  await setup(page);
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page
    .locator('[data-layout-id="wall"] .edit-surface')
    .press("Alt+Shift+ArrowUp");
  await expect(page.locator('[data-layout-id="wall"]')).toHaveAttribute(
    "data-grid-height",
    "12",
  );
  await add(page);
  await expect(
    page.getByRole("button", { name: "Concluir", exact: true }),
  ).toBeVisible();
  expect((await savedPage(page)).widgets).toHaveLength(1);
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await expect(warning(page)).toBeVisible();
  await page.screenshot({ path: "test-results/widget-placement/warning.png" });
  await warning(page)
    .getByRole("button", { name: "Continuar organizando" })
    .click();
  await page.keyboard.press("Escape");
  await expect(warning(page)).toBeVisible();
  await warning(page)
    .getByRole("button", { name: "Cancelar inclusão", exact: true })
    .click();
  await expect(warning(page)).toHaveCount(0);
  await expect(page.locator(".widget-spacer")).toHaveCount(1);
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  expect((await savedPage(page)).layout.wall.h).toBe(12);
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
});

test("adding without space automatically enters organization; dragging inside allows saving", async ({
  page,
}) => {
  await setup(page);
  await add(page);
  await expect(
    page.getByRole("button", { name: "Concluir", exact: true }),
  ).toBeVisible();
  expect((await savedPage(page)).widgets).toHaveLength(1);
  const wall = page.locator('[data-layout-id="wall"]');
  for (let i = 0; i < 4; i++)
    await wall.locator(".edit-surface").press("Alt+Shift+ArrowLeft");
  await expect(wall).toHaveAttribute("data-grid-width", "20");
  const fresh = page.locator('.widget-item:not([data-layout-id="wall"])');
  const from = (await fresh.boundingBox())!;
  const canvas = await page
    .locator(".deck-canvas")
    .evaluate((el) => ({
      box: el.getBoundingClientRect().toJSON(),
      scale: el.getBoundingClientRect().width / (el as HTMLElement).offsetWidth,
    }));
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    canvas.box.x + 22 * 60 * canvas.scale,
    canvas.box.y + 2 * 60 * canvas.scale,
    { steps: 10 },
  );
  await page.mouse.up();
  await expect(fresh).toHaveCSS("top", "6px");
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await expect(warning(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  const data = await savedPage(page);
  expect(data.widgets).toHaveLength(2);
  expect(Object.values(data.layout).every((r: any) => r.y + r.h <= 13)).toBe(
    true,
  );
  await page.reload();
  await expect(page.locator(".widget-spacer")).toHaveCount(2);
});

test("a widget fitting existing free space saves normally", async ({
  page,
}) => {
  await setup(page, 20);
  await add(page);
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Concluir", exact: true }),
  ).toHaveCount(0);
  expect((await savedPage(page)).widgets).toHaveLength(2);
});
