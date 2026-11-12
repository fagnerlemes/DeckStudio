import { test, expect } from "@playwright/test";

for (const width of [1440, 1100, 800]) {
  test(`system settings and add actions fit at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "Organizar", exact: true }).click();
    const widget = page.getByRole("button", {
      name: "Adicionar widget",
      exact: true,
    });
    const shortcut = page.getByRole("button", {
      name: "Adicionar botão",
      exact: true,
    });
    await expect(widget.locator("span")).toBeVisible();
    await expect(shortcut.locator("span")).toBeVisible();
    await widget.click();
    await expect(
      page.getByRole("heading", { name: "Adicionar widget", exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(widget).toBeFocused();
    await shortcut.click();
    await expect(
      page.getByLabel("Nome do botão", { exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(shortcut).toBeFocused();
    await page.getByRole("button", { name: "Concluir", exact: true }).click();
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Tela e inicialização", exact: true })
      .click();
    const column = page.locator(".system-body > .settings-column").nth(1);
    await expect(
      page.getByRole("heading", { name: "Tema e aparência", exact: true }),
    ).toBeHidden();
    await expect(
      page.getByRole("heading", { name: "Tela do painel", exact: true }),
    ).toBeVisible();
    await expect(
      column.getByLabel("Ao fechar a janela", { exact: true }),
    ).toBeVisible();
    await column.getByText("Personalizar lingueta", { exact: true }).click();
    const preview = page.locator(".motion-tab-preview");
    expect((await preview.boundingBox())!.height).toBeLessThanOrEqual(151);
    const size = page.getByRole("slider", { name: "Tamanho da lingueta" });
    await size.fill("150");
    await expect(preview.locator("div")).toHaveCSS("height", "96px");
    await expect(page.locator("dialog")).toBeVisible();
    for (const range of await page
      .locator(".tab-preview-controls input")
      .all()) {
      const r = (await range.boundingBox())!,
        c = (await column.boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(c.x);
      expect(r.x + r.width).toBeLessThanOrEqual(c.x + c.width + 1);
    }
    await page.screenshot({ path: `test-results/system-fix4-${width}.png` });
    await preview.scrollIntoViewIfNeeded();
    await page
      .getByRole("slider", { name: "Opacidade da lingueta" })
      .scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-results/tab-fix4-${width}.png` });
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Tela e inicialização", exact: true })
      .click();
    await page.getByText("Personalizar lingueta", { exact: true }).click();
    await expect(size).toHaveValue("100");
    await size.fill("125");
    await page
      .getByRole("button", { name: "Aplicar configurações", exact: true })
      .click();
    await page.reload();
    const saved = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("deck-studio-preview")!).lifecycle
          .motion.tabSize,
    );
    expect(saved).toBe(125);
  });
}
