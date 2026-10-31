import { selectValue } from "./select-helper";
import { test, expect } from "./fixtures";
test("CRUD, pages, profiles, reordering, persistence and safe browser preview", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible();
  async function add(name: string, url: string) {
    await page
      .getByRole("button", { name: "Adicionar botão", exact: true })
      .first()
      .click();
    await selectValue(page.getByLabel("Tipo de ação"), "url");
    await page.getByLabel("Endereço do site").fill(url);
    await page.getByLabel("Nome do botão").fill(name);
    await page.getByRole("button", { name: "Salvar botão" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await add("GitHub", "https://github.com");
  await add("Documentação", "https://v2.tauri.app");
  const a = page.getByRole("button", { name: "GitHub", exact: true }),
    b = page.getByRole("button", { name: "Documentação", exact: true });
  const original = (await a.boundingBox())!;
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  expect((await a.boundingBox())!).toEqual(original);
  const target = (await b.boundingBox())!;
  await a.dragTo(b);
  await expect
    .poll(async () => Math.round((await a.boundingBox())!.x))
    .toBe(Math.round(target.x));
  await a.dragTo(b);
  await expect
    .poll(async () => Math.round((await a.boundingBox())!.x))
    .toBe(Math.round(original.x));
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await a.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Duplicar" }).click();
  await expect(page.locator(".deck-tile")).toHaveCount(3);
  await page
    .getByRole("button", { name: "GitHub (cópia)", exact: true })
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Editar botão" }).click();
  await page.getByLabel("Nome do botão").fill("Meu GitHub");
  await page.getByRole("button", { name: "Salvar botão" }).click();
  await page.reload();
  await expect(page.locator(".deck-tile")).toHaveCount(3);
  await page.getByLabel("Buscar botões").fill("Meu GitHub");
  await expect(page.locator(".deck-tile:visible")).toHaveCount(1);
  await page.getByRole("button", { name: "Meu GitHub", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("aplicativo Windows");
  await page.getByRole("button", { name: "Fechar aviso" }).click();
  await expect(page.getByLabel("Buscar botões")).toHaveValue("");
  await page
    .getByRole("button", { name: "Meu GitHub", exact: true })
    .click({ button: "right" });
  await page.getByRole("menuitem", { name: "Excluir botão" }).click();
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(page.locator(".deck-tile")).toHaveCount(2);
  await page.getByRole("button", { name: "Adicionar página" }).click();
  await page
    .getByRole("textbox", { name: "Nome", exact: true })
    .fill("Projetos");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.locator(".deck-tile")).toHaveCount(0);
  await page.getByRole("tab", { name: "Principal" }).click();
  await expect(page.locator(".deck-tile")).toHaveCount(2);
  await page.getByRole("button", { name: "Adicionar perfil" }).click();
  await page
    .getByRole("textbox", { name: "Nome", exact: true })
    .fill("Trabalho");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Trabalho", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".deck-tile")).toHaveCount(0);
  await page.getByRole("button", { name: "Design 2", exact: true }).click();
  await page.screenshot({
    path: "test-results/panel-1440.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("responsive layouts and keyboard focus", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Buscar botões")).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(page.getByLabel("Buscar botões")).toBeFocused();
  for (const viewport of [
    { width: 2560, height: 1600 },
    { width: 1280, height: 800 },
    { width: 680, height: 500 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(
      page.getByRole("heading", { name: "Design", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/empty-${viewport.width}.png`,
      fullPage: true,
    });
  }
});
