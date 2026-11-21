import { selectValue } from "./select-helper";
import { test, expect, type Page } from "@playwright/test";
import { settledCanvas } from "./layoutChecks";
const stored = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("deck-studio-preview")!));
async function seed(page: Page) {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!),
      pg = c.profiles[0].pages[0];
    pg.buttons = [{ ...pg.buttons[0], id: "button", name: "Meu atalho" }];
    pg.widgets = pg.widgets.filter((w: { kind: string }) =>
      ["network", "tasks"].includes(w.kind),
    );
    pg.widgets.forEach((w: { id: string; kind: string }) => (w.id = w.kind));
    pg.layout = {
      button: { x: 0, y: 0, w: 3, h: 3 },
      network: { x: 0, y: 4, w: 6, h: 3 },
      tasks: { x: 8, y: 4, w: 6, h: 3 },
    };
    pg.locked = [];
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
}
const organize = (p: Page) =>
  p.getByRole("button", { name: "Organizar", exact: true }).click();
const finish = (p: Page) =>
  p.getByRole("button", { name: "Concluir", exact: true }).click();
test("draft move undo redo cancel and conclude preserve geometry and do not write early", async ({
  page,
}) => {
  await seed(page);
  const before = await stored(page),
    tile = page.getByRole("button", { name: "Meu atalho", exact: true }),
    item = page.locator('[data-layout-id="button"]');
  const initial = await item.getAttribute("style");
  await organize(page);
  expect(await item.getAttribute("style")).toBe(initial);
  await tile.focus();
  await page.keyboard.press("Alt+ArrowRight");
  const moved = await item.getAttribute("style");
  expect(moved).not.toBe(initial);
  expect(await stored(page)).toEqual(before);
  await page.keyboard.press("Control+z");
  expect(await item.getAttribute("style")).toBe(initial);
  await page.keyboard.press("Control+Shift+z");
  expect(await item.getAttribute("style")).toBe(moved);
  await expect(
    page.getByRole("button", { name: "Programação 0", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Concluir", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Cancelar edição", exact: true })
    .click();
  expect(await item.getAttribute("style")).toBe(initial);
  expect(await stored(page)).toEqual(before);
  await organize(page);
  await tile.focus();
  await page.keyboard.press("Alt+ArrowRight");
  await finish(page);
  await page.reload();
  expect((await stored(page)).profiles[0].pages[0].layout.button.x).toBe(1);
});
test("save failure keeps draft and history; unrelated live tasks survive conclude", async ({
  page,
}) => {
  await seed(page);
  await organize(page);
  await page.getByRole("button", { name: "Meu atalho", exact: true }).focus();
  await page.keyboard.press("Alt+ArrowRight");
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    c.profiles[0].pages[0].widgets
      .find((w: { kind: string }) => w.kind === "tasks")
      .tasks.push({ id: "live", text: "Tarefa externa", done: false });
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
    (window as any).originalSet = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw Error("Gravação indisponível");
    };
  });
  await finish(page);
  await expect(
    page.getByText("Gravação indisponível", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Desfazer edição", exact: true }),
  ).toBeEnabled();
  expect((await stored(page)).profiles[0].pages[0].layout.button.x).toBe(0);
  await page.evaluate(() => {
    Storage.prototype.setItem = (window as any).originalSet;
  });
  await finish(page);
  await expect(page.getByText("Tarefa externa", { exact: true })).toBeVisible();
  expect((await stored(page)).profiles[0].pages[0].layout.button.x).toBe(1);
});
test("locks survive automatic fit and copy uses new ids, with duplicate widgets refused", async ({
  page,
}) => {
  await seed(page);
  await organize(page);
  const network = page.locator('[data-layout-id="network"]');
  const initial = await network.getAttribute("style");
  await page
    .getByRole("button", { name: "Organizar Rede", exact: true })
    .click();
  await page.getByLabel("Bloquear posição e tamanho").check();
  await page.getByRole("button", { name: "Voltar ao painel" }).click();
  await expect(network).toHaveAttribute("data-locked", "true");
  await expect(network.locator(".resize-edge")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Organizar Rede", exact: true })
    .focus();
  await page.keyboard.press("Alt+ArrowRight");
  expect(await network.getAttribute("style")).toBe(initial);
  await page.getByRole("button", { name: "Ações", exact: true }).click();
  await page
    .getByRole("button", { name: "Ajustar espaços", exact: true })
    .click();
  await page.getByRole("button", { name: "Aplicar distribuição" }).click();
  expect(await network.getAttribute("style")).toBe(initial);
  await page
    .getByRole("button", { name: "Desfazer edição", exact: true })
    .click();
  const destination = (await stored(page)).profiles[1].pages[0].id;
  async function copy() {
    await page
      .getByRole("button", { name: "Organizar Rede", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Copiar para outra página", exact: true })
      .click();
    await selectValue(page.getByLabel("Página de destino"), destination);
    await page
      .getByRole("button", { name: "Copiar elemento", exact: true })
      .click();
  }
  await copy();
  expect((await stored(page)).profiles[1].pages[0].widgets).toHaveLength(0);
  await copy();
  await expect(page.getByRole("alert")).toContainText("já existe");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await finish(page);
  const saved = await stored(page);
  expect(saved.profiles[0].pages[0].locked).toContain("network");
  const copied = saved.profiles[1].pages[0];
  expect(copied.widgets).toHaveLength(1);
  expect(copied.widgets[0].id).not.toBe("network");
  expect(copied.locked).toEqual([]);
});
test("a conflicting external edit keeps the draft and cancel loads the current saved panel", async ({
  page,
}) => {
  await seed(page);
  await organize(page);
  await page.getByRole("button", { name: "Meu atalho", exact: true }).focus();
  await page.keyboard.press("Alt+ArrowRight");
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    c.profiles[0].pages[0].layout.button.x = 2;
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await finish(page);
  await expect(
    page.getByText(/Uma informação editada também mudou/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Cancelar edição", exact: true })
    .click();
  expect(
    await page.locator('[data-layout-id="button"]').getAttribute("style"),
  ).toContain("left: 126px");
});
test("editing toolbar fits without changing the canvas at reference widths", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  for (const [width, height] of [
    [1280, 720],
    [1672, 941],
    [1920, 1080],
    [2560, 1600],
    [3840, 2160],
  ]) {
    await page.setViewportSize({ width, height });
    await settledCanvas(page);
    const canvas = page.locator(".deck-canvas");
    const before = await canvas.boundingBox();
    await organize(page);
    await settledCanvas(page);
    expect(await canvas.boundingBox()).toEqual(before);
    const actions = await page.locator(".heading-actions").boundingBox();
    expect(actions!.x + actions!.width).toBeLessThanOrEqual(width);
    await page
      .getByRole("button", { name: "Cancelar edição", exact: true })
      .click();
  }
});

test("a pointer gesture has one history entry; Escape and secondary pointers never commit extra moves", async ({
  page,
}) => {
  await seed(page);
  await organize(page);
  const tile = page.getByRole("button", { name: "Meu atalho", exact: true }),
    item = page.locator('[data-layout-id="button"]');
  const initial = await item.getAttribute("style");
  const r = (await tile.boundingBox())!,
    cell = await page
      .locator(".deck-canvas")
      .evaluate((el) => el.getBoundingClientRect().width / 24);
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + cell * 4, y, { steps: 10 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await item.getAttribute("style")).toBe(initial);
  await expect(
    page.getByRole("button", { name: "Desfazer edição", exact: true }),
  ).toBeDisabled();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + cell * 4, y, { steps: 10 });
  await tile.dispatchEvent("pointerdown", {
    pointerId: 999,
    pointerType: "touch",
    isPrimary: false,
    button: 0,
    clientX: x,
    clientY: y,
  });
  await tile.dispatchEvent("pointerup", {
    pointerId: 999,
    pointerType: "touch",
    isPrimary: false,
    button: 0,
    clientX: x,
    clientY: y,
  });
  await page.mouse.up();
  expect(await item.getAttribute("style")).not.toBe(initial);
  await page
    .getByRole("button", { name: "Desfazer edição", exact: true })
    .click();
  expect(await item.getAttribute("style")).toBe(initial);
  await expect(
    page.getByRole("button", { name: "Desfazer edição", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Refazer edição", exact: true }),
  ).toBeEnabled();
  expect((await stored(page)).profiles[0].pages[0].layout.button.x).toBe(0);
});

test("seleção de atalhos copia entre perfis em um único passo do rascunho", async ({
  page,
}) => {
  await page.goto("/");
  const tile = page.locator(".shortcut-item").first();
  await expect(tile).toBeVisible();
  const before = await stored(page);
  await page.getByText("Organizar Painel", { exact: true }).click();
  await organize(page);
  const checks = page.locator(".shortcut-select input");
  await expect(checks).toHaveCount(before.profiles[0].pages[0].buttons.length);
  await expect(page.locator(".widget-item .shortcut-select")).toHaveCount(0);
  await checks.first().check();
  await page.getByRole("button", { name: "Ações", exact: true }).click();
  await page.getByRole("button", { name: "Selecionar todos" }).click();
  await page.getByRole("button", { name: "Ações", exact: true }).click();
  await page
    .getByRole("button", { name: "Limpar seleção", exact: true })
    .click();
  await expect(checks.first()).not.toBeChecked();
  await checks.nth(0).check();
  await checks.nth(1).check();
  await page.getByRole("button", { name: "Ações", exact: true }).click();
  await page.getByRole("button", { name: /^Copiar .* para…$/ }).click();
  await selectValue(
    page.getByLabel("Página de destino"),
    before.profiles[1].pages[0].id,
  );
  await expect(
    page.getByRole("status").filter({ hasText: "2 de 2 atalhos" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Copiar 2 atalhos" }).click();
  await expect(checks.first()).not.toBeChecked();
  expect((await stored(page)).profiles[1]).toEqual(before.profiles[1]);
  await page.getByRole("button", { name: "Desfazer edição" }).click();
  await page.getByRole("button", { name: "Refazer edição" }).click();
  await finish(page);
  expect((await stored(page)).profiles[1].pages[0].buttons.length).toBe(
    before.profiles[1].pages[0].buttons.length + 2,
  );
});

test("cópia parcial informa a capacidade e mantém só os atalhos pendentes marcados", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  await page.evaluate(() => {
    const key = "deck-studio-preview";
    const config = JSON.parse(localStorage.getItem(key)!);
    const source = config.profiles[0].pages[0];
    const destination = config.profiles[1].pages[0];
    destination.widgets = ["left", "bottom"].map((id) => ({
      ...source.widgets[0],
      kind: "spacer",
      id,
    }));
    destination.layout = {
      left: { x: 0, y: 0, w: 21, h: 13 },
      bottom: { x: 21, y: 3, w: 3, h: 10 },
    };
    localStorage.setItem(key, JSON.stringify(config));
  });
  await page.reload();
  const before = await stored(page);
  await page.getByText("Organizar Painel", { exact: true }).click();
  await organize(page);
  await page.getByRole("button", { name: "Ações", exact: true }).click();
  await page.getByRole("button", { name: "Selecionar todos" }).click();
  const choose = async () => {
    await page.getByRole("button", { name: "Ações", exact: true }).click();
    await page.getByRole("button", { name: /^Copiar .* para…$/ }).click();
    await selectValue(
      page.getByLabel("Página de destino"),
      before.profiles[1].pages[0].id,
    );
  };
  await choose();
  await expect(
    page.getByRole("status").filter({ hasText: "1 de 6" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator(".shortcut-select input:checked")).toHaveCount(6);
  await choose();
  await page
    .getByRole("button", { name: "Copiar 1 atalho", exact: true })
    .click();
  await expect(page.locator(".shortcut-select input:checked")).toHaveCount(5);
  await choose();
  await expect(
    page.getByRole("button", { name: "Copiar 0 atalhos" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar edição" }).click();
  expect((await stored(page)).profiles[1]).toEqual(before.profiles[1]);
});

test("Organizar mantém a grade de 18 linhas e libera o centro do atalho compacto", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await seed(page);
  await page.evaluate(() => {
    const key = "deck-studio-preview";
    const config = JSON.parse(localStorage.getItem(key)!);
    config.sidebarCollapsed = true;
    const pg = config.profiles[0].pages[0];
    pg.gridRows = 18;
    pg.layout.button = { x: 0, y: 0, w: 1.5, h: 1.5 };
    localStorage.setItem(key, JSON.stringify(config));
  });
  await page.reload();
  const canvas = page.locator(".deck-canvas");
  const geometry = () =>
    canvas.evaluate((el) => [
      el.getAttribute("data-grid-columns"),
      el.getAttribute("data-grid-rows"),
      el.getBoundingClientRect().width,
      el.getBoundingClientRect().height,
    ]);
  for (const width of [1920, 1280, 1024, 640]) {
    await page.setViewportSize({ width, height: width === 1920 ? 1080 : 720 });
    await settledCanvas(page);
    const before = await geometry();
    await page.getByText("Organizar Painel", { exact: true }).click();
    await organize(page);
    await settledCanvas(page);
    expect(await geometry()).toEqual(before);
    await page.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Widget", exact: true }),
    ).toBeVisible();
    const toolbar = page.locator(".editing-toolbar");
    expect(await toolbar.evaluate(el=>el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const popup = await page.locator(".edit-menu-popup:popover-open").boundingBox();
    const trigger = await page.getByRole("button",{name:"Adicionar",exact:true}).boundingBox();
    expect(popup!.y).toBeGreaterThanOrEqual(trigger!.y + trigger!.height - 1);
    expect(popup!.x + popup!.width).toBeLessThanOrEqual(width);
    await page.keyboard.press("Escape");
    await expect(page.locator(".edit-menu-popup:popover-open")).toHaveCount(0);
    const item = page.locator('[data-layout-id="button"]');
    const hits = await item.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const selector = el.querySelector("input")!.getBoundingClientRect();
      const lock = el
        .querySelector(".layout-lock-toggle")!
        .getBoundingClientRect();
      const at = (x: number, y: number) => document.elementFromPoint(x, y);
      return {
        center: !!at(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        )?.closest(".deck-tile"),
        selector: !!at(
          selector.x + selector.width / 2,
          selector.y + selector.height / 2,
        )?.closest(".shortcut-select"),
        lock: !!at(lock.x + lock.width / 2, lock.y + lock.height / 2)?.closest(
          ".layout-lock-toggle",
        ),
        aligned:
          Math.abs(
            selector.y + selector.height / 2 - lock.y - lock.height / 2,
          ) < 2,
      };
    });
    expect(hits).toEqual({
      center: true,
      selector: true,
      lock: true,
      aligned: true,
    });
    await page.getByRole("button", { name: "Cancelar edição" }).click();
  }
});
