import { test, expect } from "./fixtures";

test("compact browser, network and 12 shortcuts persist without displacement", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1707, height: 1067 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    p.buttons = Array.from({ length: 12 }, (_, i) => ({
      id: `b${i}`,
      name: `Atalho ${i + 1}`,
      kind: "url",
      target: "https://example.org",
      icon: "globe",
      color: "#4285ff",
      image: null,
    }));
    p.widgets = [
      "cpu",
      "gpu",
      "ram",
      "calendar",
      "media",
      "controls",
      "tasks",
      "browser",
    ].map((kind) => ({
      id: kind,
      kind,
      placement: "bottom",
      tasks: [],
      source: null,
      mediaMode: "keys",
    }));
    p.layout = { browser: { x: 18, y: 4, w: 6, h: 6 } };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await expect(page.locator(".deck-tile")).toHaveCount(12);
  const geometry = () =>
    page
      .locator(".shortcut-item")
      .evaluateAll((els) => els.map((e) => e.getAttribute("style")));
  const before = await geometry();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page
    .getByRole("button", { name: "Organizar Navegador", exact: true })
    .click();
  await page.getByRole("button", { name: "Horizontal", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Aplicar tamanho" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Compacto", exact: true }).click();
  await page.getByRole("button", { name: "Aplicar tamanho" }).click();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  expect(await geometry()).toEqual(before);
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Rede Velocidade de download e upload em tempo real",
    })
    .click();
  await expect(
    page.getByRole("article", { name: "Rede", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".network-rates")).toContainText("Download");
  await expect(page.locator(".network-rates")).toContainText("Upload");
  await page.reload();
  expect(await geometry()).toEqual(before);
  for (const [width, height] of [
    [2560, 1600],
    [1707, 1067],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page
          .locator(".canvas-viewport")
          .evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
      )
      .toBe(true);
    await expect(page.locator(".deck-tile")).toHaveCount(12);
    const web = (await page.locator(".widget-browser").boundingBox())!;
    const controls = (await page.locator(".widget-controls").boundingBox())!;
    expect(Math.abs(web.height - controls.height)).toBeLessThan(1);
    const music = (await page.locator(".widget-media").boundingBox())!;
    const tile = (await page.locator(".deck-tile").first().boundingBox())!;
    expect(Math.abs(music.height - tile.height)).toBeLessThan(1);
    expect(music.width).toBeGreaterThan(tile.width * 2);
    const surface = (await page.locator(".browser-surface").boundingBox())!;
    expect(surface.y + surface.height).toBeLessThan(web.y + web.height);
    const network = (await page.locator(".widget-network").boundingBox())!;
    for (const value of await page.locator(".network-rates strong").all()) {
      const r = (await value.boundingBox())!;
      expect(r.y + r.height).toBeLessThan(network.y + network.height);
    }
  }
  await page.setViewportSize({ width: 1707, height: 1067 });
  expect(
    await page
      .locator(".album-placeholder")
      .evaluate((e) => [e.clientWidth, e.clientHeight]),
  ).toEqual([28, 28]);
  await page.screenshot({ path: "test-results/refinements-041.png" });
  await page.getByRole("button", { name: "Opções do navegador" }).click();
  await page.getByRole("button", { name: "Ajustar tamanho do quadro" }).click();
  await page.getByLabel("Preencher o quadro com a página").uncheck();
  await page.getByRole("button", { name: "Aplicar tamanho" }).click();
  const ratio = await page
    .locator(".browser-surface")
    .evaluate((e) => e.clientWidth / e.clientHeight);
  expect(Math.abs(ratio - 16 / 9)).toBeLessThan(0.03);
});

test("helper text clears wrapped image and backup buttons", async ({
  page,
}) => {
  await page.goto("/");
  for (const width of [1280, 800]) {
    await page.setViewportSize({ width, height: 900 });
    await page
      .getByRole("button", { name: "Adicionar botão", exact: true })
      .first()
      .click();
    const gap = await page
      .locator(".image-upload")
      .evaluate(
        (e) =>
          e.nextElementSibling!.getBoundingClientRect().top -
          e.getBoundingClientRect().bottom,
      );
    expect(gap).toBeGreaterThanOrEqual(10);
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Backup e dados", exact: true })
      .click();
    const backupGap = await page
      .locator(".backup-actions")
      .first()
      .evaluate(
        (e) =>
          e.nextElementSibling!.getBoundingClientRect().top -
          e.getBoundingClientRect().bottom,
      );
    expect(backupGap).toBeGreaterThanOrEqual(10);
    await page.keyboard.press("Escape");
  }
});
