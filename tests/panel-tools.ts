import type { Page } from "@playwright/test";

/**
 * "Organizar", "Adicionar widget" and "Adicionar botão" live in the "Organizar Painel"
 * popover (a <details>) since 1.2.2. Opens it when the action is not already visible
 * (while organising, the actions are shown on the toolbar) and clicks the action.
 */
export async function panelAction(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true });
  if (!(await button.first().isVisible())) {
    await page.locator("summary", { hasText: "Organizar Painel" }).click();
  }
  await button.first().click();
}
