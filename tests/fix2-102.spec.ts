import { test, expect, type Page } from "@playwright/test";

const config = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("deck-studio-preview")!));
const profileMenu = (page: Page) =>
  page
    .locator(".profile-row.selected")
    .getByRole("button", { name: "Opções do perfil" })
    .click();

test("profile icon can be created, edited, cancelled and duplicated independently", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".profile-row.selected")).toBeVisible();
  await page.evaluate(async () => {
    const modelPath = "/src/model.ts";
    const { migrateConfig } = await import(modelPath);
    const fixture = migrateConfig(JSON.parse(localStorage.getItem("deck-studio-preview")!));
    for (const profile of fixture.profiles) for (const p of profile.pages) p.locked ??= [];
    localStorage.setItem("deck-studio-preview", JSON.stringify(fixture));
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".profile-row.selected")).toBeVisible();
  const original = (await config(page)).profiles[0];
  await profileMenu(page);
  await page.getByRole("menuitem", { name: "Editar perfil" }).click();
  await expect(
    page.getByRole("button", { name: "Ícone Design", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Ícone Trabalho", exact: true })
    .click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  expect((await config(page)).profiles[0]).toEqual(original);
  await profileMenu(page);
  await page.getByRole("menuitem", { name: "Editar perfil" }).click();
  await page
    .getByRole("button", { name: "Ícone Trabalho", exact: true })
    .focus();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".profile-row.selected")).toBeVisible();
  const updated = (await config(page)).profiles[0];
  expect(updated.icon).toBe("work");
  expect({ ...updated, icon: original.icon }).toEqual(original);
  await profileMenu(page);
  await page.getByRole("menuitem", { name: "Duplicar perfil" }).click();
  await expect(
    page.getByRole("button", { name: "Ícone Trabalho", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Ícone Games", exact: true }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  const copied = await config(page);
  expect(
    copied.profiles.find((p: any) => p.id === copied.activeProfileId).icon,
  ).toBe("gamepad");
  expect(copied.profiles[0]).toEqual(updated);
  await page
    .getByRole("button", { name: "Adicionar perfil", exact: true })
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Música teste");
  await page.getByRole("button", { name: "Ícone Música", exact: true }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".profile-row.selected")).toContainText(
    "Música teste",
  );
  const created = await config(page);
  expect(
    created.profiles.find((p: any) => p.id === created.activeProfileId).icon,
  ).toBe("music");
});

test("shared dialog footers are transparent and their actions stay accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  const checkFooter = async () => {
    const footer = page.locator("dialog[open] .dialog-footer");
    await expect(footer).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(footer).toHaveCSS("position", "static");
    await expect(footer).toHaveCSS("border-top-width", "0px");
    await footer.scrollIntoViewIfNeeded();
    const box = (await footer.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(720);
    await page
      .getByRole("button", { name: "Fechar janela", exact: true })
      .click();
  };
  for (const name of [
    "Adicionar perfil",
    "Adicionar página",
    "Adicionar botão",
    "Configurações",
    "Ajustar espaços",
    "Opções do navegador",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await checkFooter();
  }
  await page.locator(".deck-tile").first().click({ button: "right" });
  await page.getByRole("menuitem", { name: "Editar botão" }).click();
  await checkFooter();
  await profileMenu(page);
  await page.getByRole("menuitem", { name: "Excluir perfil" }).click();
  await checkFooter();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page
    .getByRole("button", { name: "Organizar Rede", exact: true })
    .click();
  const footer = page.locator("dialog[open] .dialog-footer");
  await expect(footer).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page
    .getByRole("button", { name: "Personalizar aparência", exact: true })
    .click();
  await checkFooter();
});

test("browser tab never overlaps the page as the panel scales", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Recolher controles do navegador",
      exact: true,
    })
    .click();
  for (const width of [1920, 1440, 900]) {
    await page.setViewportSize({ width, height: 850 });
    const tab = page.getByRole("button", {
      name: "Mostrar controles do navegador",
      exact: true,
    });
    await expect
      .poll(async () => {
        const a = (await tab.boundingBox())!,
          b = (await page.locator(".browser-surface").boundingBox())!;
        return (
          a.y + a.height < b.y &&
          Math.abs(a.x + a.width / 2 - b.x - b.width / 2) < 1
        );
      })
      .toBe(true);
  }
  await page.reload();
  await page
    .getByRole("button", {
      name: "Mostrar controles do navegador",
      exact: true,
    })
    .click();
  await expect(page.locator(".browser-toolbar")).toBeVisible();
});
