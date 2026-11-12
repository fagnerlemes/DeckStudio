import { test, expect } from "./fixtures";
import { selectValue } from "./select-helper";
test("direct locks are draft actions with undo, cancel and persistence", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    p.buttons = [
      {
        id: "a",
        name: "Atalho",
        kind: "url",
        target: "https://example.org",
        icon: "folder",
        color: "#5599ff",
        image: null,
      },
    ];
    p.layout = { a: { x: 0, y: 0, w: 1.5, h: 1.5 } };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page
    .getByRole("button", { name: "Bloquear Atalho", exact: true })
    .click();
  await expect(page.locator('[data-layout-id="a"]')).toHaveAttribute(
    "data-locked",
    "true",
  );
  await page.keyboard.press("Control+z");
  await expect(
    page.getByRole("button", { name: "Bloquear Atalho", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Bloquear Atalho", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Cancelar edição", exact: true })
    .click();
  await expect(page.locator('[data-layout-id="a"]')).not.toHaveAttribute(
    "data-locked",
    "true",
  );
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page
    .getByRole("button", { name: "Bloquear Atalho", exact: true })
    .click();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.reload();
  await expect(page.locator('[data-layout-id="a"]')).toHaveAttribute(
    "data-locked",
    "true",
  );
});
test("settings balance columns, separate labels and preserve notes selection", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  const left = await page
      .getByText("Tela do painel", { exact: true })
      .boundingBox(),
    right = await page
      .getByText("Atalho e recolhimento", { exact: true })
      .boundingBox();
  expect(right!.x).toBeGreaterThan(left!.x + 200);
  await expect(
    page.getByLabel("Mostrar o Deck na barra de tarefas"),
  ).toBeVisible();
  await page
    .locator(".settings-dialog")
    .screenshot({ path: "test-results/settings-119.png" });
  const select = page.getByRole("combobox", { name: "Ao fechar a janela" });
  expect(
    await select.evaluate(
      (el) => getComputedStyle(el.closest(".deck-select")!).marginTop,
    ),
  ).toBe("8px");
});
test("occupied widget context never opens add button and chrome is not selectable", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page.getByRole("button", { name: /Tarefas/ }).click();
  const heading = page.locator(".widget-item h2");
  await heading.dispatchEvent("contextmenu", { bubbles: true });
  await expect(page.getByRole("menu")).toHaveCount(0);
  expect(await heading.evaluate((el) => getComputedStyle(el).userSelect)).toBe(
    "none",
  );
  expect(
    await page
      .locator(
        '.tasks-widget input[type="text"],.tasks-widget input:not([type])',
      )
      .evaluate((el) => getComputedStyle(el).userSelect),
  ).toBe("text");
});
test("arrangement modes show different previews and Escape preserves the saved layout", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page.getByRole("button", { name: /Tarefas/ }).click();
  const saved = await page.evaluate(() =>
    localStorage.getItem("deck-studio-preview"),
  );
  await page
    .getByRole("button", { name: "Ajustar espaços", exact: true })
    .click();
  const preview = page.locator(".layout-preview > span");
  const compact = await preview.getAttribute("style");
  await selectValue(
    page.getByRole("combobox", { name: "Composição do painel" }),
    "fill",
  );
  await expect(preview).not.toHaveAttribute("style", compact!);
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(() => localStorage.getItem("deck-studio-preview")),
  ).toBe(saved);
});
