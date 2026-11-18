import { selectValue } from "./select-helper";
import { test, expect } from "@playwright/test";
import { panelAction } from "./panel-tools";

test("click glow fades independently, restarts, respects reduced motion and stays off in editing", async ({
  page,
}) => {
  await page.goto("/");
  const tile = page.locator(".deck-tile").first();
  const glow = page.locator(".click-glow").first();
  await tile.click();
  expect(
    await glow.evaluate(
      (el) => el.getAnimations()[0]?.effect?.getTiming().duration,
    ),
  ).toBe(2000);
  await expect
    .poll(() => glow.evaluate((el) => Number(getComputedStyle(el).opacity)))
    .toBeGreaterThan(0);
  await tile.click();
  expect(await glow.evaluate((el) => el.getAnimations().length)).toBe(1);
  await page.screenshot({ path: "test-results/stage-two-click.png" });
  await expect
    .poll(() => glow.evaluate((el) => el.getAnimations().length))
    .toBe(0);
  await expect(glow).toHaveCSS("opacity", "0");
  await tile.press("Enter");
  expect(await glow.evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await tile.click();
  const reduced = await glow.evaluate((el) =>
    el.getAnimations()[0]?.effect?.getKeyframes(),
  );
  expect(reduced?.some((k) => "transform" in k)).toBe(false);
  await expect
    .poll(() => glow.evaluate((el) => el.getAnimations().length))
    .toBe(0);
  await panelAction(page, "Organizar");
  await tile.click();
  expect(await glow.evaluate((el) => el.getAnimations().length)).toBe(0);
  await expect(page.locator(".application-indicator")).toHaveCount(0); // Websites never get fake running dots.
});

test("combined CPU/GPU cards expose sensor details, hide obsolete widgets and keep monitor text visible", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Temperatura da CPU", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Temperatura da GPU", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Temperatura da CPU", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Temperatura da CPU" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Fechar janela", exact: true })
    .click();
  await panelAction(page, "Adicionar widget");
  await expect(
    page.locator(".widget-option").filter({ hasText: "Temp. CPU" }),
  ).toHaveCount(0);
  await expect(
    page.locator(".widget-option").filter({ hasText: "Temp. GPU" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Fechar janela", exact: true })
    .click();
  for (const width of [1280, 1672, 1920, 2560, 3840]) {
    await page.setViewportSize({ width, height: Math.round((width * 9) / 16) });
    await expect(page.locator(".monitor-status").first()).toBeVisible();
    const search = await page.locator(".search").boundingBox(),
      actions = await page.locator(".topbar-actions").boundingBox();
    expect(search!.x + search!.width).toBeLessThanOrEqual(actions!.x + 1);
    for (const kind of ["cpu", "gpu"]) {
      const card = page.locator(`.widget-${kind}`);
      expect(
        await card.evaluate((el) => el.scrollHeight - el.clientHeight),
      ).toBeLessThanOrEqual(2);
    }
  }
  await page.setViewportSize({ width: 1672, height: 941 });
  await page.screenshot({ path: "test-results/stage-two-dashboard.png" });
});

test("new application buttons recommend toggle while existing shortcuts preserve launch", async ({
  page,
}) => {
  await page.goto("/");
  await panelAction(page, "Adicionar botão");
  await expect(page.getByLabel("Comportamento do aplicativo")).toHaveAttribute(
    "data-value",
    "toggle",
  );
  await page
    .getByLabel("Destino", { exact: true })
    .fill("C:\\Windows\\notepad.exe");
  await page
    .getByLabel("Nome do botão", { exact: true })
    .fill("Editor de teste");
  await page.getByRole("button", { name: "Salvar botão", exact: true }).click();
  await page
    .getByRole("button", { name: "Editor de teste", exact: true })
    .click({ button: "right" });
  await page
    .getByRole("menuitem", { name: "Editar botão", exact: true })
    .click();
  // Legacy modes live in the collapsed "Compatibilidade e identificação" section.
  await page
    .locator("summary", { hasText: "Compatibilidade e identificação" })
    .click();
  await selectValue(page.getByLabel("Comportamento do aplicativo"), "activate");
  await page.getByRole("button", { name: "Salvar botão", exact: true }).click();
  await page.reload();
  const config = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("deck-studio-preview")!),
  );
  expect(config.schemaVersion).toBe(21);
  expect(
    config.profiles[0].pages[0].buttons.find(
      (b: { name: string }) => b.name === "Editor de teste",
    ).application.mode,
  ).toBe("activate");
});
