import { selectValue } from "./select-helper";
import { test, expect } from "./fixtures";
test("reference composition fits 12 shortcuts plus 7 widgets at monitor scale sizes", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const pg = c.profiles[0].pages[0];
    pg.buttons = Array.from({ length: 12 }, (_, i) => ({
      id: `button-${i}`,
      name: [
        "Photoshop",
        "Illustrator",
        "Premiere",
        "VS Code",
        "Trello",
        "Drive",
        "Navegador",
        "Música",
        "Documentos",
        "Downloads",
        "Terminal",
        "Projetos",
      ][i],
      kind: "url",
      target: "https://example.org",
      icon: [
        "palette",
        "palette",
        "video",
        "code",
        "work",
        "folder",
        "globe",
        "music",
        "folder",
        "folder",
        "terminal",
        "layers",
      ][i],
      color: ["#9cbef8", "#f2bd82", "#d7abf4", "#9cbef8", "#9cbef8", "#97d9b3"][
        i % 6
      ],
      image: null,
    }));
    pg.widgets = [
      "cpu",
      "gpu",
      "ram",
      "calendar",
      "media",
      "controls",
      "tasks",
    ].map((kind) => ({
      id: `widget-${kind}`,
      kind,
      placement: ["cpu", "gpu", "ram", "calendar"].includes(kind)
        ? "top"
        : "bottom",
      tasks:
        kind === "tasks"
          ? [{ id: "task-fixture", text: "Revisar projeto", done: false }]
          : [],
      source: null,
    }));
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  for (const [width, height] of [
    [2560, 1600],
    [1707, 1067],
    [1280, 800],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".deck-tile")).toHaveCount(12);
    await expect(page.locator(".widget-card")).toHaveCount(7);
    await expect
      .poll(() =>
        page
          .locator(".dashboard")
          .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
      )
      .toBe(true);
    const rects = await page.locator(".deck-tile").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: r.bottom };
      }),
    );
    expect(new Set(rects.map((r) => r.top)).size).toBe(2);
    expect(rects.filter((r) => r.top === rects[0].top).length).toBe(6);
    for (const card of await page.locator(".widget-card").all()) {
      const r = await card.boundingBox();
      expect(r!.y + r!.height).toBeLessThan(height - 15);
    }
    const mediaCard = (await page.locator(".widget-media").boundingBox())!;
    const playback = (await page.locator(".playback-controls").boundingBox())!;
    expect(playback.y + playback.height).toBeLessThanOrEqual(
      mediaCard.y + mediaCard.height - 4,
    );
    for (const tile of await page.locator(".deck-tile").all()) {
      const title = (await tile.locator("strong").boundingBox())!;
      const bounds = (await tile.boundingBox())!;
      expect(title.height).toBeGreaterThan(10);
      expect(title.y + title.height).toBeLessThan(bounds.y + bounds.height);
    }
    await page.screenshot({ path: `test-results/reference-12-${width}.png` });
  }
});
test("optional widgets, tasks, calendar, layout and lifecycle preferences persist", async ({
  page,
}) => {
  await page.goto("/");
  for (const name of [
    "CPU",
    "GPU",
    "RAM",
    "Relógio, calendário e clima",
    "Música",
    "Controles rápidos",
    "Tarefas",
  ]) {
    await page
      .getByRole("button", { name: "Adicionar widget", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await expect(page.locator(".widget-card")).toHaveCount(7);
  await page
    .getByRole("button", { name: "Opções de música", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: /Compatibilidade/ }),
  ).toBeChecked();
  await page.getByRole("checkbox", { name: /Compatibilidade/ }).uncheck();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Concluir", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Próxima música" }),
  ).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Nova tarefa" })
    .fill("Revisar projeto");
  await page
    .getByRole("button", { name: "Adicionar tarefa", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "Revisar projeto" }).check();
  await page.getByRole("button", { name: "Próximo mês", exact: true }).click();
  await expect(page.locator('[aria-current="date"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Mês anterior", exact: true }).click();
  await expect(page.locator('[aria-current="date"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const cpu = page.locator(".widget-cpu"),
    gpu = page.locator(".widget-gpu");
  const gpuX = (await gpu.boundingBox())!.x;
  await page
    .getByRole("button", { name: "Organizar CPU", exact: true })
    .dragTo(page.getByRole("button", { name: "Organizar GPU", exact: true }));
  await expect
    .poll(async () => Math.round((await cpu.boundingBox())!.x))
    .toBe(Math.round(gpuX));
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  await selectValue(
    page.getByRole("combobox", { name: "Ao fechar a janela" }),
    "tray",
  );
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await page.reload();
  await page
    .getByRole("button", { name: "Opções de música", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: /Compatibilidade/ }),
  ).not.toBeChecked();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Concluir", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Revisar projeto" }),
  ).toBeChecked();
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Ao fechar a janela" }),
  ).toHaveAttribute("data-value", "tray");
  await selectValue(
    page.getByRole("combobox", { name: "Ao fechar a janela" }),
    "ask",
  );
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page
    .getByRole("button", { name: "Organizar Tarefas", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "tarefas deste widget também serão excluídas",
  );
  await page
    .getByRole("button", { name: "Voltar ao painel", exact: true })
    .click();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  for (const width of [2560, 1280, 680, 480]) {
    await page.setViewportSize({ width, height: width === 2560 ? 1600 : 900 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await expect
      .poll(() =>
        page
          .locator(".dashboard")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      )
      .toBe(true);
    await page.screenshot({
      path: `test-results/widgets-${width}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "Bluetooth", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("aplicativo Windows");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
