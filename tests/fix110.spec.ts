import { test, expect } from "@playwright/test";

test("rail shows only icons, changes profiles, opens settings and overlays without moving the canvas", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  const wide = await page.locator(".canvas-viewport").boundingBox();
  await page
    .getByRole("button", { name: "Recolher painel lateral", exact: true })
    .click();
  const rail = page.getByRole("navigation", {
    name: "Acesso rápido aos perfis",
  });
  await expect(rail).toBeVisible();
  expect(
    (await page.locator(".canvas-viewport").boundingBox())!.width,
  ).toBeGreaterThan(wide!.width + 150);
  await expect(
    rail.getByRole("button", { name: "Games", exact: true }),
  ).toHaveText("");
  await rail.getByRole("button", { name: "Games", exact: true }).click();
  await expect(
    rail.getByRole("button", { name: "Games", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await rail.getByRole("button", { name: "Design", exact: true }).click();
  const before = await page.locator(".canvas-viewport").boundingBox();
  await rail.getByRole("button", { name: "Abrir painel lateral" }).click();
  expect(await page.locator(".canvas-viewport").boundingBox()).toEqual(before);
  await page
    .getByRole("button", { name: "Opções do perfil", exact: true })
    .click();
  const item = page.getByRole("menuitem", {
    name: "Duplicar perfil",
    exact: true,
  });
  await item.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.keyboard.press("Escape");
  await rail
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Configurações" }),
  ).toBeVisible();
});

test("profile ordering preserves all contents and survives reload", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Games 0", exact: true }).click();
  const before = await page.evaluate(
    () => JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles,
  );
  await page
    .getByRole("button", { name: "Opções do perfil", exact: true })
    .click();
  await page
    .getByRole("menuitem", { name: "Mover para cima", exact: true })
    .click();
  await page.reload();
  const after = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("deck-studio-preview")!),
  );
  expect(after.profiles.map((p: any) => p.name)).toEqual([
    "Design",
    "Games",
    "Programação",
  ]);
  expect(after.activeProfileId).toBe(before[2].id);
  for (const profile of before)
    expect(after.profiles.find((p: any) => p.id === profile.id)).toEqual(
      profile,
    );
});

test("reserved space uses its own material, persists and can restore inheritance", async ({
  page,
}) => {
  await page.goto("/");
  // Appearance regression starts with a saved widget. Placement/overflow has
  // separate coverage in widget-placement.spec.ts.
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await page.evaluate(async () => {
    const path = "/src/model.ts";
    const { newWidget } = await import(path);
    const config = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const target = config.profiles[0].pages[0];
    target.buttons = [];
    target.widgets = [{ ...newWidget("spacer"), id: "appearance-spacer" }];
    target.layout = { "appearance-spacer": { x: 0, y: 0, w: 4, h: 4 } };
    localStorage.setItem("deck-studio-preview", JSON.stringify(config));
  });
  await page.reload();
  const widget = page.locator(".widget-spacer");
  await widget
    .getByRole("button", { name: "Opções de Espaço reservado", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Personalizar aparência", exact: true })
    .click();
  for (const [name, value] of [
    ["Opacidade do vidro", "95"],
    ["Desfoque do vidro", "30"],
    ["Arredondamento", "36"],
    ["Sombras", "100"],
  ])
    await page.getByRole("slider", { name, exact: true }).fill(value);
  await page.getByLabel("Cor do widget", { exact: true }).fill("#ff3366");
  await page
    .getByRole("button", { name: "Aplicar aparência", exact: true })
    .click();
  await page.reload();
  const styles = await widget.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      background: s.backgroundImage,
      blur: s.backdropFilter,
      shadow: s.boxShadow,
      radius: s.borderRadius,
      opacity: s.getPropertyValue("--surface-opacity"),
    };
  });
  expect(styles.blur).toContain("blur(30px)");
  expect(styles.shadow).not.toBe("none");
  expect(styles.background).not.toBe("none");
  expect(styles.radius).toBe("36px");
  expect(styles.opacity).toBe("0.95");
  await widget
    .getByRole("button", { name: "Opções de Espaço reservado", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Personalizar aparência", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Usar aparência do tema", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Aplicar aparência", exact: true })
    .click();
  expect(
    await widget.evaluate((el) =>
      (el as HTMLElement).style.getPropertyValue("--surface-opacity"),
    ),
  ).toBe("");
});

test("shortcut captures a combination, cancels edits and can be disabled", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  const field = page.getByLabel("Atalho para recolher e restaurar o Deck", {
    exact: true,
  });
  await expect(field).toHaveValue("Ctrl + Alt + D");
  await field.focus();
  await page.keyboard.press("Control+Alt+Shift+G");
  await expect(field).toHaveValue("Ctrl + Alt + Shift + G");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("deck-studio-preview")!).dockShortcut,
    ),
  ).toBe("Ctrl+Alt+D");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Desativar atalho", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Aplicar configurações", exact: true })
    .click();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("deck-studio-preview")!).dockShortcut,
    ),
  ).toBe("");
});

test("clock shows seconds when its face has room; network ping hides at compact size", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!),
      p = c.profiles[0].pages[0];
    p.buttons = [];
    p.widgets = p.widgets.filter((w: any) =>
      ["network", "calendar"].includes(w.kind),
    );
    p.layout = Object.fromEntries(
      p.widgets.map((w: any) => [
        w.id,
        w.kind === "calendar"
          ? { x: 0, y: 0, w: 8, h: 4 }
          : { x: 8, y: 0, w: 6, h: 4 },
      ]),
    );
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await expect(page.locator(".clock-seconds")).toBeVisible();
  await expect(page.locator(".network-ping")).toBeVisible();
  const seconds = await page.locator(".clock-seconds").textContent();
  await expect
    .poll(() => page.locator(".clock-seconds").textContent())
    .not.toBe(seconds);
  await page
    .locator(".widget-calendar")
    .screenshot({ path: testInfo.outputPath("clock-seconds.png") });
  expect(
    await page
      .locator(".clock-face time")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!),
      p = c.profiles[0].pages[0];
    for (const w of p.widgets)
      p.layout[w.id] =
        w.kind === "calendar"
          ? { x: 0, y: 0, w: 4, h: 4 }
          : { x: 4, y: 0, w: 3, h: 3 };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await expect(page.locator(".widget-network")).toBeVisible();
  await expect(page.locator(".clock-seconds")).toHaveCount(0);
  await expect(page.locator(".network-ping")).toHaveCount(0);
});
