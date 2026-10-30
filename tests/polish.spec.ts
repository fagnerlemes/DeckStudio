import { test, expect } from "./fixtures";

test("sidebar profile options, aligned search, compact music and two-column blur settings persist", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1707, height: 1067 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    c.schemaVersion = 5;
    delete c.appearance.blur;
    const p = c.profiles[0].pages[0];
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
    p.buttons = Array.from({ length: 12 }, (_, i) => ({
      id: `b${i}`,
      name: `Atalho ${i + 1}`,
      kind: "url",
      target: "https://example.org",
      icon: "globe",
      color: "#4285ff",
      image: null,
    }));
    p.layout = {
      media: { x: 0, y: 10, w: 8, h: 4 },
      controls: { x: 8, y: 10, w: 8, h: 4 },
      tasks: { x: 16, y: 10, w: 8, h: 4 },
    };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await expect(page.locator(".deck-tile")).toHaveCount(12);
  const tab = (await page
      .getByRole("tab", { name: "Principal" })
      .boundingBox())!,
    search = (await page.locator(".search").boundingBox())!;
  expect(Math.abs(search.x - tab.x)).toBeLessThan(1);
  expect(search.y + search.height).toBeLessThan(tab.y);
  await expect(
    page
      .locator(".topbar")
      .getByRole("button", { name: "Bluetooth", exact: true }),
  ).toHaveCount(0);
  await expect(
    page
      .locator(".quick-controls")
      .getByRole("button", { name: "Bluetooth", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Configurar tela", exact: true }),
  ).toHaveCount(0);
  await page
    .locator(".sidebar")
    .getByRole("button", { name: "Opções do perfil" })
    .click();
  await page.getByRole("menuitem", { name: "Renomear perfil" }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Criação");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.locator(".profile-row.selected")).toContainText("Criação");
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("deck-studio-preview")!),
  );
  expect(saved.schemaVersion).toBe(11);
  expect(saved.profiles[0].pages[0].layout.media).toEqual({
    x: 0,
    y: 10,
    w: 6,
    h: 3,
  });
  expect(saved.profiles[0].pages[0].layout.controls).toEqual({
    x: 8,
    y: 10,
    w: 8,
    h: 4,
  });
  await expect(page.locator(".dashboard-heading")).toHaveCount(0);
  const geometry = () =>
    page
      .locator(".canvas-item")
      .evaluateAll((els) => els.map((e) => e.getAttribute("style")));
  const before = await geometry();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  expect(await geometry()).toEqual(before);
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.screenshot({ path: "test-results/panel-042.png" });
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  const columns = await page
    .locator(".settings-body .settings-section:not([hidden])")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(Math.abs(columns[0].y - columns[1].y)).toBeLessThan(1);
  expect(columns[1].x).toBeGreaterThan(columns[0].x + columns[0].width);
  await expect(
    page.getByRole("slider", { name: "Desfoque do fundo" }),
  ).toHaveValue("32");
  await page.getByRole("slider", { name: "Desfoque do fundo" }).fill("0");
  await page.screenshot({ path: "test-results/settings-042.png" });
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await page.reload();
  const blur = () =>
    page
      .locator(".canvas-layout")
      .evaluate((e) => getComputedStyle(e, "::before").filter);
  await expect.poll(blur).toBe("blur(0px)");
  await page.screenshot({ path: "test-results/background-no-blur-042.png" });
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  await page.getByRole("slider", { name: "Desfoque do fundo" }).fill("60");
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await page.reload();
  await expect.poll(blur).toBe("blur(60px)");
  await page.setViewportSize({ width: 1707, height: 1067 });
  await page
    .getByRole("button", { name: "Ajustar espaços", exact: true })
    .click();
  await expect(
    page.getByRole("img", { name: "Prévia da distribuição dos quadros" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Aplicar distribuição" }).click();
  await page.reload();
  const packed = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0].layout,
  );
  expect(
    Math.max(
      ...Object.values(packed as Record<string, { y: number; h: number }>).map(
        (r) => r.y + r.h,
      ),
    ),
  ).toBeLessThanOrEqual(16);
  await expect(page.locator(".deck-tile")).toHaveCount(12);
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
    const controls = (await page.locator(".widget-controls").boundingBox())!;
    const volume = (await page
      .getByRole("slider", { name: "Volume do sistema" })
      .boundingBox())!;
    expect(volume.y + volume.height).toBeLessThan(controls.y + controls.height);
    const tasks = (await page.locator(".widget-tasks").boundingBox())!;
    const taskInput = (await page
      .getByRole("textbox", { name: "Nova tarefa" })
      .boundingBox())!;
    expect(taskInput.y + taskInput.height).toBeLessThan(tasks.y + tasks.height);
    await page.screenshot({
      path: `test-results/fitted-panel-042-${width}.png`,
    });
  }
  expect(
    await page
      .locator(".deck-tile strong")
      .first()
      .evaluate((e) => getComputedStyle(e).filter),
  ).toBe("none");
  await page.screenshot({ path: "test-results/background-max-blur-042.png" });
  await page.setViewportSize({ width: 800, height: 700 });
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  const narrow = await page
    .locator(".settings-body .settings-section:not([hidden])")
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(narrow[1].x).toBe(narrow[0].x);
  expect(narrow[1].y).toBeGreaterThan(narrow[0].y);
  await expect(
    page.getByRole("button", { name: "Aplicar configurações" }),
  ).toBeInViewport();
  await page.getByRole("slider", { name: "Desfoque do fundo" }).fill("12");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect.poll(blur).toBe("blur(60px)");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Rede Velocidade de download e upload em tempo real",
    })
    .click();
  await page
    .getByRole("button", { name: "Ajustar espaços", exact: true })
    .click();
  await page.getByRole("button", { name: "Aplicar distribuição" }).click();
  await expect(page.locator(".widget-card")).toHaveCount(9);
  await expect
    .poll(() =>
      page
        .locator(".canvas-viewport")
        .evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
    )
    .toBe(true);
  for (const kind of ["media", "controls", "tasks", "network"]) {
    const card = (await page.locator(`.widget-${kind}`).boundingBox())!;
    const viewport = (await page.locator(".canvas-viewport").boundingBox())!;
    expect(card.y).toBeGreaterThanOrEqual(viewport.y);
    expect(card.y + card.height).toBeLessThanOrEqual(
      viewport.y + viewport.height,
    );
    expect(card.width).toBeGreaterThan(150);
  }
  await page.screenshot({ path: "test-results/fitted-panel-network-042.png" });
});
