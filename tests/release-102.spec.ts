import { selectValue } from "./select-helper";
import { test, expect, type Page } from "@playwright/test";

const config = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("deck-studio-preview")!));
const settings = (page: Page) =>
  page.getByRole("button", { name: "Configurações", exact: true }).click();

test("compact search stays above Principal, expands and contains its empty state", async ({
  page,
}) => {
  await page.goto("/");
  const search = page.getByLabel("Buscar botões");
  const compact = (await page.locator(".search").boundingBox())!;
  const tab = (await page
    .getByRole("tab", { name: "Principal" })
    .boundingBox())!;
  expect(Math.abs(compact.x - tab.x)).toBeLessThan(1);
  expect(compact.y + compact.height).toBeLessThan(tab.y);
  await search.fill("nenhum-atalho-com-este-nome");
  const expanded = (await page.locator(".search").boundingBox())!;
  expect(expanded.width).toBeGreaterThan(compact.width);
  const empty = page.locator(".panel-search").getByRole("status");
  await expect(empty).toHaveText("Nenhum resultado encontrado");
  const box = (await empty.boundingBox())!;
  expect(box.x).toBe(expanded.x);
  expect(box.y).toBeGreaterThanOrEqual(expanded.y + expanded.height);
  await search.press("Escape");
  await expect(empty).toHaveCount(0);
  await expect(search).toHaveValue("");
  expect((await page.locator(".search").boundingBox())!.width).toBe(
    compact.width,
  );
});

test("duplicated profile keeps content and changes its own theme; reset supports cancel and apply", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  const original = (await config(page)).profiles[0];
  for (const p of original.pages) p.locked ??= [];
  await page
    .locator(".profile-row.selected")
    .getByRole("button", { name: "Opções do perfil" })
    .click();
  await page.getByRole("menuitem", { name: "Duplicar perfil" }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Cópia independente");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.locator(".profile-row.selected")).toContainText(
    "Cópia independente",
  );
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  await settings(page);
  await page.getByRole("button", { name: /Neon Glass/ }).click();
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  const themed = await config(page);
  expect(themed.profiles[0]).toEqual(original);
  expect(
    themed.profiles.find((p: any) => p.id === themed.activeProfileId).appearance
      .theme,
  ).toBe("neon");
  await settings(page);
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-theme",
    "neon",
  );
  await page
    .getByRole("button", { name: "Restaurar tema original", exact: true })
    .click();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-theme",
    "liquid",
  );
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-theme",
    "neon",
  );
  await settings(page);
  await expect(page.locator(".settings-dialog .dialog-footer")).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  await page
    .getByRole("button", { name: "Restaurar tema original", exact: true })
    .click();
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await page.reload();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-theme",
    "liquid",
  );
  const reset = await config(page);
  expect(reset.profiles[0]).toEqual(original);
  expect(
    reset.profiles.find((p: any) => p.id === reset.activeProfileId).pages,
  ).toEqual(
    themed.profiles.find((p: any) => p.id === themed.activeProfileId).pages,
  );
});

test("storage accepts three rows; drive selection moves to options; browser chrome persists", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".widget-storage")).toBeVisible();
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    const storage = p.widgets.find((w: any) => w.kind === "storage");
    p.layout[storage.id].h = 3;
    storage.drive = "D:\\";
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  const storage = page.locator(".widget-storage");
  await expect(storage).toHaveClass(/storage-compact/);
  await expect(storage.locator("select")).toHaveCount(0);
  await storage.getByRole("button", { name: /Opções/ }).click();
  await expect(page.getByLabel("Unidade de armazenamento")).toHaveAttribute(
    "data-value",
    "D:\\",
  );
  await selectValue(page.getByLabel("Unidade de armazenamento"), "");
  await page.getByRole("button", { name: "Voltar ao painel" }).click();
  const hide = page.getByRole("button", {
    name: "Recolher controles do navegador",
    exact: true,
  });
  const toggleBox = (await hide.boundingBox())!;
  const navigationBox = (await page
    .getByRole("button", { name: "Voltar no navegador", exact: true })
    .boundingBox())!;
  expect(toggleBox.height).toBeLessThanOrEqual(navigationBox.height + 1);
  const before = (await page.locator(".browser-surface").boundingBox())!;
  await hide.click();
  await expect(page.locator(".browser-toolbar")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Mostrar controles do navegador" }),
  ).toBeVisible();
  const collapsed = (await page.locator(".browser-surface").boundingBox())!;
  const widget = (await page.locator(".browser-widget").boundingBox())!;
  expect(collapsed.y - widget.y).toBeCloseTo(28, 0);
  const tab = (await page
    .getByRole("button", { name: "Mostrar controles do navegador" })
    .boundingBox())!;
  expect(tab.y + tab.height).toBeLessThan(collapsed.y);
  expect(
    Math.abs(tab.x + tab.width / 2 - widget.x - widget.width / 2),
  ).toBeLessThan(1);
  expect(
    (await page.locator(".browser-surface").boundingBox())!.height,
  ).toBeGreaterThan(before.height);
  await page.reload();
  await expect(page.locator(".browser-toolbar")).toBeHidden();
  await page
    .getByRole("button", { name: "Mostrar controles do navegador" })
    .click();
  await expect(page.locator(".browser-toolbar")).toBeVisible();
  const saved = (await config(page)).profiles[0].pages[0];
  expect(saved.widgets.find((w: any) => w.kind === "storage").drive).toBeNull();
  expect(
    saved.layout[saved.widgets.find((w: any) => w.kind === "storage").id].h,
  ).toBe(3);
});

test("page menu stays inside the viewport when opened at the edge and resized", async ({
  page,
}) => {
  await page.goto("/");
  for (const width of [1920, 1280, 900]) {
    await page.setViewportSize({ width, height: 800 });
    await page
      .getByRole("button", { name: "Opções da página", exact: true })
      .click();
    const menu = page.getByRole("menu");
    await expect(
      menu.getByRole("menuitem", { name: "Renomear página" }),
    ).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: "Excluir página" }),
    ).toBeVisible();
    for (const resized of [width, width - 120]) {
      await page.setViewportSize({ width: resized, height: 700 });
      await expect
        .poll(async () => {
          const b = (await menu.boundingBox())!;
          return (
            b.x >= 11 &&
            b.y >= 11 &&
            b.x + b.width <= resized - 11 &&
            b.y + b.height <= 689
          );
        })
        .toBe(true);
    }
    await page.keyboard.press("Escape");
  }
});
