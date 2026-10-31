import { test, expect, type Page } from "@playwright/test";
import { selectValue } from "./select-helper";

async function folderEditor(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Adicionar botão", exact: true })
    .first()
    .click();
  await selectValue(page.getByLabel("Tipo de ação"), "folder");
  await page.getByLabel("Destino", { exact: true }).fill("G:\\Meu Drive");
  await page.getByLabel("Nome do botão", { exact: true }).fill("Meu Drive");
  return page.getByRole("dialog", { name: "Adicionar botão", exact: true });
}

test("folder shortcut renaming does not dismiss or save the editor", async ({
  page,
}) => {
  const dialog = await folderEditor(page);
  const name = page.getByLabel("Nome do botão", { exact: true });
  for (const text of ["Projetos", "Meus arquivos", "Iluminação e Design"]) {
    await name.press("Control+a");
    await name.press("Backspace");
    await name.pressSequentially(text);
    await expect(name).toHaveValue(text);
    await expect(dialog).toBeVisible();
  }
  await page.getByRole("button", { name: "Salvar botão", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Iluminação e Design", exact: true }),
  ).toBeVisible();
});

test("dragging a name selection outside must keep the unsaved editor open", async ({
  page,
}) => {
  const dialog = await folderEditor(page);
  const name = page.getByLabel("Nome do botão", { exact: true });
  const box = (await name.boundingBox())!;
  const modal = (await dialog.boundingBox())!;
  await page.mouse.move(box.x + 85, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(modal.x - 12, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await name.press("Control+a");
  await name.pressSequentially("Projetos");
  await expect(name).toHaveValue("Projetos");
  await expect(dialog).toBeVisible();
  // An intentional click that starts and ends on the backdrop still dismisses.
  await page.mouse.click(modal.x - 12, box.y + box.height / 2);
  await expect(dialog).toHaveCount(0);
});

test("inside clicks, reverse drags, Escape and explicit close remain predictable", async ({
  page,
}) => {
  let dialog = await folderEditor(page);
  const box = (await dialog.boundingBox())!;
  const name = page.getByLabel("Nome do botão", { exact: true });
  const input = (await name.boundingBox())!;
  await page.mouse.move(box.x - 12, input.y + input.height / 2);
  await page.mouse.down();
  await page.mouse.move(input.x + 30, input.y + input.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.click(box.x + 10, box.y + 10);
  await expect(dialog).toBeVisible();
  await name.press("Escape");
  await expect(dialog).toHaveCount(0);
  dialog = await folderEditor(page);
  await dialog.getByRole("button", { name: "Fechar janela" }).click();
  await expect(dialog).toHaveCount(0);
});
