import { test, expect } from "@playwright/test";

for (const name of ["Navegador", "Armazenamento", "CPU"]) {
  test(`removing ${name} leaves the panel usable and survives reload`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(`UI error while removing ${name}: ${e.stack}`);
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Organizar", exact: true }).click();
    await page
      .getByRole("button", { name: `Organizar ${name}`, exact: true })
      .click();
    await page
      .getByRole("button", { name: "Remover widget", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".deck-canvas")).toBeVisible();
    await page.getByRole("button", { name: "Concluir", exact: true }).click();
    await expect(page.getByRole("article", { name, exact: true })).toHaveCount(
      0,
    );
    await page.reload();
    await expect(page.locator(".deck-canvas")).toBeVisible();
    await expect(page.getByRole("article", { name, exact: true })).toHaveCount(
      0,
    );
    expect(errors).toEqual([]);
  });
}
