import { test, expect } from "@playwright/test";
test.use({ storageState: { cookies: [], origins: [] } });
test("guide remains readable at minimum window size with touch navigation", async ({ browser }) => {
  const context = await browser.newContext({viewport: {width: 480, height: 500}, hasTouch: true, storageState: {cookies: [], origins: []}});
  const page = await context.newPage();
  try {
    await page.goto("http://127.0.0.1:1420");
    const modal = page.getByRole("dialog", {name: "Guia rápido do Deck Studio", exact: true});
    await expect(modal.getByRole("heading", {name: "Bem-vindo ao Deck Studio."})).toBeVisible();
    expect(await modal.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const next = modal.getByRole("button", {name: "Próximo", exact: true});
    await next.tap();
    await expect(modal.locator(".step")).toHaveText("2 / 7");
    await page.screenshot({path: "test-results/guide-fix2/minimum-touch.png"});
    await modal.getByRole("button", {name: "Fechar guia"}).tap();
    await expect(modal).toHaveCount(0);
  } finally { await context.close(); }
});
const guide = (page: any) =>
  page.getByRole("dialog", { name: "Guia rápido do Deck Studio", exact: true });

test("approved carousel, closes directly, and reopens from Settings without discarding a draft", async ({
  page,
}) => {
  await page.goto("/");
  await expect(guide(page)).toBeVisible();
  await expect(
    guide(page).getByRole("heading", { name: "Bem-vindo ao Deck Studio." }),
  ).toBeVisible();
  const config = await page.evaluate(() =>
    localStorage.getItem("deck-studio-preview"),
  );
  for (let i = 1; i <= 7; i++) {
    await expect(guide(page).locator(".step")).toHaveText(`${i} / 7`);
    await page.screenshot({ path: `test-results/guide-fix2/slide-${i}.png` });
    if (i < 7)
      await guide(page)
        .getByRole("button", { name: "Próximo", exact: true })
        .click();
  }
  await guide(page).getByRole("button", { name: "Começar a usar" }).click();
  await expect(guide(page)).toHaveCount(0);
  await expect(page.getByText("Prévia encerrada.")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  const settings = page.getByRole("dialog", {
    name: "Configurações",
    exact: true,
  });
  await settings.getByRole("button", { name: "Fundo", exact: true }).click();
  await settings
    .getByRole("button", { name: "Guia rápido", exact: true })
    .click();
  await expect(guide(page)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(guide(page).locator(".step")).toHaveText("2 / 7");
  await page.keyboard.press("ArrowLeft");
  await expect(guide(page).locator(".step")).toHaveText("1 / 7");
  await page.keyboard.press("Escape");
  await expect(guide(page)).toHaveCount(0);
  await expect(settings).toBeVisible();
  await expect(
    settings.getByRole("button", { name: "Fundo", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await settings.getByRole("button", { name: "Cancelar", exact: true }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("deck-studio-preview")),
  ).toBe(config);
  await page.reload();
  await expect(guide(page)).toBeVisible();
});

test("hide preference survives early close and reload; manual reopening preserves it", async ({
  page,
}) => {
  await page.goto("/");
  const checkbox = guide(page).getByRole("checkbox", {
    name: "Não mostrar novamente ao abrir",
  });
  await checkbox.check();
  await expect(checkbox).toBeChecked();
  await guide(page).getByRole("button", { name: "Fechar guia" }).click();
  await page.reload();
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await expect(guide(page)).toHaveCount(0);
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Guia rápido", exact: true }).click();
  await expect(checkbox).toBeChecked();
  await checkbox.uncheck();
  await expect(checkbox).not.toBeChecked();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(guide(page)).toBeVisible();
});

test("guide fits a 1000px window with touch-sized navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 650 });
  await page.goto("/");
  await expect(guide(page)).toBeVisible();
  const box = (await guide(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.width).toBeLessThanOrEqual(901);
  expect(
    await guide(page).evaluate(
      (el: Element) => getComputedStyle(el, "::backdrop").backdropFilter,
    ),
  ).toBe("blur(10px)");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1000);
  expect(box.y + box.height).toBeLessThanOrEqual(650);
  const next = (await guide(page)
    .getByRole("button", { name: "Próximo", exact: true })
    .boundingBox())!;
  expect(next.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: "test-results/guide-fix2/small.png" });
});

test("Games compacts existing layouts without moving neighbours and options stay off the card", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("deck-studio-hide-guide", "true"),
  );
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page.getByRole("button", { name: /Jogos FPS e latência/ }).click();
  await page.evaluate(() => {
    const config = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = config.profiles.find((p: any) => p.id === config.activeProfileId)
      .pages[0];
    const game = p.widgets.find((w: any) => w.kind === "games");
    p.layout[game.id] = { x: 0, y: 20, w: 8, h: 6 };
    localStorage.setItem("deck-studio-preview", JSON.stringify(config));
  });
  await page.reload();
  const card = page.getByRole("article", { name: "Jogos", exact: true });
  await expect(card).toBeVisible();
  await expect(card.getByRole("combobox")).toHaveCount(0);
  await expect(
    card.getByText("Monitoramento desativado", { exact: true }),
  ).toHaveCount(0);
  await expect(card.locator(".games-fps strong")).toHaveText("—");
  await card
    .getByRole("button", { name: "Opções de Jogos", exact: true })
    .click();
  const options = page.getByRole("dialog", { name: "Jogos · Monitoramento" });
  await expect(
    options.getByText("Monitoramento desativado", { exact: true }),
  ).toBeVisible();
  await expect(
    options.getByRole("button", { name: "Iniciar monitoramento" }),
  ).toBeDisabled();
  await options.getByRole("button", { name: "Organizar widget" }).click();
  await expect(options).toHaveCount(0);
  await page.screenshot({ path: "test-results/guide-fix2/games.png" });
});
