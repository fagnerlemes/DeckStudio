import { test, expect } from "./fixtures";
import { selectValue } from "./select-helper";

test.setTimeout(60_000);

test("wide editor fits core fields, preview and expanded material controls", async ({
  page,
}, info) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page
    .getByRole("button", { name: "Adicionar botão", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Adicionar botão" });
  const content = dialog.locator(".button-editor-content");
  await dialog
    .getByText("Personalizar vidro e bordas", { exact: true })
    .click();
  for (const [width, height] of [
    [1920, 1080],
    [1536, 864],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => content.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeLessThanOrEqual(1);
    expect(
      await dialog.evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeLessThanOrEqual(1);
    const panel = (await dialog.boundingBox())!;
    expect(panel.width).toBeGreaterThan(1000);
    for (const target of [
      dialog.getByRole("button", { name: "Salvar botão", exact: true }),
      dialog.getByLabel("Nome do botão", { exact: true }),
      dialog.getByRole("slider", { name: "Brilho das bordas", exact: true }),
      dialog.locator(".preview-tile"),
    ]) {
      const rect = (await target.boundingBox())!;
      expect(rect.y).toBeGreaterThanOrEqual(panel.y);
      expect(rect.y + rect.height).toBeLessThanOrEqual(panel.y + panel.height);
    }
    await dialog.screenshot({
      path: info.outputPath(`editor-${width}x${height}.png`),
    });
  }
});

test("short windows keep save visible and preserve edits while scrolling and resizing", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page
    .getByRole("button", { name: "Adicionar botão", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Adicionar botão" });
  await selectValue(
    dialog.getByRole("combobox", { name: "Tipo de ação" }),
    "folder",
  );
  await dialog.getByLabel("Destino", { exact: true }).fill("C:\\Projetos");
  await dialog.getByLabel("Nome do botão", { exact: true }).fill("Projetos");
  await dialog
    .getByRole("button", { name: "Ícone folder", exact: true })
    .click();
  await dialog
    .getByText("Personalizar vidro e bordas", { exact: true })
    .click();
  const slider = dialog.getByRole("slider", {
    name: "Opacidade do vidro",
    exact: true,
  });
  await slider.fill("42");
  for (const [width, height] of [
    [800, 600],
    [540, 700],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await dialog.locator(".button-editor-content").evaluate((el) => {
      el.scrollTop = 0;
    });
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    const save = (await dialog
      .getByRole("button", { name: "Salvar botão" })
      .boundingBox())!;
    expect(save.y + save.height).toBeLessThanOrEqual(height - 10);
    expect(save.y).toBeGreaterThan(0);
    await dialog.screenshot({
      path: info.outputPath(`editor-small-${width}.png`),
    });
  }
  await dialog.getByRole("button", { name: "Salvar botão" }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page
    .getByRole("button", { name: "Projetos", exact: true })
    .click({ button: "right" });
  await page
    .getByRole("menuitem", { name: "Editar botão", exact: true })
    .click();
  const edit = page.getByRole("dialog", { name: "Editar botão" });
  await expect(edit.getByLabel("Destino", { exact: true })).toHaveValue(
    "C:\\Projetos",
  );
  await expect(edit.getByLabel("Nome do botão", { exact: true })).toHaveValue(
    "Projetos",
  );
  await edit.getByText("Personalizar vidro e bordas", { exact: true }).click();
  await expect(
    edit.getByRole("slider", { name: "Opacidade do vidro", exact: true }),
  ).toHaveValue("42");
  await edit.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(edit).toHaveCount(0);
});
