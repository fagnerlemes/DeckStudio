import { selectValue } from "./select-helper";
import { test, expect } from "./fixtures";
import { settledCanvas } from "./layoutChecks";
import { panelAction } from "./panel-tools";
test("browser preferences and navigation remain editable while 12 shortcuts fit", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-08-15T12:00:00-03:00") });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Design", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    p.buttons = Array.from({ length: 12 }, (_, i) => ({
      id: `b${i}`,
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
      color: ["#9cbef8", "#f2bd82", "#d7abf4"][i % 3],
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
      placement: ["cpu", "gpu", "ram", "calendar"].includes(kind)
        ? "top"
        : "bottom",
      tasks: [],
      source: null,
      mediaMode: "keys",
    }));
    p.layout = { browser: { x: 18, y: 4, w: 6, h: 6 } };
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
    await settledCanvas(page);
    await expect(page.locator(".deck-tile")).toHaveCount(12);
    await expect
      .poll(() =>
        page
          .locator(".dashboard")
          .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
      )
      .toBe(true);
    const surface = (await page.locator(".browser-surface").boundingBox())!;
    expect(surface.height).toBeGreaterThan(105);
    expect(surface.width).toBeGreaterThan(190);
    expect(Math.abs(surface.width / surface.height - 16 / 9)).toBeLessThan(
      0.02,
    );
    expect(surface.y + surface.height).toBeLessThan(height - 15);
    for (const tile of await page.locator(".deck-tile").all()) {
      const t = (await tile.boundingBox())!,
        name = (await tile.locator("strong").boundingBox())!;
      expect(name.height).toBeGreaterThan(10);
      expect(name.y + name.height).toBeLessThan(t.y + t.height);
      expect(Math.abs(t.width / t.height - 1)).toBeLessThan(0.02);
      const icon = (await tile.locator(".tile-icon").boundingBox())!;
      expect(Math.abs(icon.width - icon.height)).toBeLessThan(1);
    }
    const clock = (await page.locator(".clock-face").boundingBox())!,
      calendar = (await page.locator(".calendar").boundingBox())!;
    expect(calendar.x - clock.x - clock.width).toBeLessThan(30);
    const today = (await page.locator('[aria-current="date"]').boundingBox())!;
    expect(today.height).toBeGreaterThanOrEqual(12);
    expect(Math.abs(today.width - today.height)).toBeLessThan(1);
    const calendarCard = (await page
      .locator(".widget-calendar")
      .boundingBox())!;
    const lastDay = (await page
      .locator(".calendar-days span")
      .last()
      .boundingBox())!;
    expect(lastDay.y + lastDay.height).toBeLessThan(
      calendarCard.y + calendarCard.height - 5,
    );
    await expect(
      page.getByRole("textbox", { name: "Nova tarefa" }),
    ).toBeVisible();
    await expect(
      page.getByRole("slider", { name: "Volume do sistema" }),
    ).toBeVisible();
    const before = await page.locator(".shortcut-item, .widget-item").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height];
      }),
    );
    await panelAction(page, "Organizar");
    expect(
      await page.locator(".shortcut-item, .widget-item").evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return [r.x, r.y, r.width, r.height];
        }),
      ),
    ).toEqual(before);
    await page.getByRole("button", { name: "Concluir", exact: true }).click();
    await expect
      .poll(() =>
        page
          .locator(".canvas-viewport")
          .evaluate(
            (el) =>
              el.scrollHeight <= el.clientHeight + 1 &&
              el.scrollWidth <= el.clientWidth + 1,
          ),
      )
      .toBe(true);
    await page.screenshot({ path: `test-results/browser-glass-${width}.png` });
  }
  await expect(
    page.getByRole("textbox", { name: "Nova tarefa" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Opções do navegador", exact: true })
    .click();
  await page
    .getByLabel("Página inicial do navegador")
    .fill("example.org/start");
  await page
    .getByRole("checkbox", { name: "Restaurar a última página visitada" })
    .check();
  await selectValue(page.getByLabel("Zoom do navegador"), "1");
  await page.getByRole("button", { name: "Salvar navegador" }).click();
  await page.reload();
  await page
    .getByRole("button", { name: "Opções do navegador", exact: true })
    .click();
  await expect(page.getByLabel("Página inicial do navegador")).toHaveValue(
    "https://example.org/start",
  );
  await expect(
    page.getByRole("checkbox", { name: "Restaurar a última página visitada" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByLabel("Endereço do navegador").fill("javascript:alert(1)");
  await page
    .getByRole("button", { name: "Ir para endereço", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("HTTP");
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: /^Navegador/ }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 600, height: 900 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: "test-results/browser-glass-600.png",
    fullPage: true,
  });
});
