import { test, expect, type Page } from "@playwright/test";
import { settledCanvas } from "./layoutChecks";
const stored = (page: Page) =>
  page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    return {
      ...c,
      appearance:
        c.profiles.find((p: any) => p.id === c.activeProfileId).appearance ||
        c.appearance,
    };
  });
const range = async (page: Page, label: string, value: string) => {
  const input = page.getByRole("slider", { name: label, exact: true });
  await input.fill(value);
  await input.dispatchEvent("change");
};

test.describe("accessible appearance controls", () => {
  test.use({ hasTouch: true });
  test("touch, keyboard and reduced transparency retain an editable theme", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .tap();
    await page.getByRole("button", { name: /Neon Glass/ }).tap();
    await expect(page.locator(".desktop-root")).toHaveAttribute(
      "data-theme",
      "neon",
    );
    const opacity = page.getByRole("slider", {
      name: "Opacidade do vidro",
      exact: true,
    });
    await opacity.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(opacity).toHaveValue("37");
    await page
      .getByRole("button", { name: "Aplicar configurações", exact: true })
      .tap();
    expect((await stored(page)).appearance.surface.opacity).toBe(37);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    await expect(page.locator(".deck-tile").first()).toHaveCSS(
      "backdrop-filter",
      "blur(0px) saturate(1.35)",
    );
    await expect(page.locator(".widget-cpu")).toHaveCSS(
      "background-color",
      "rgba(5, 13, 28, 0.94)",
    );
    expect((await stored(page)).appearance.surface.opacity).toBe(37);
    await cdp.send("Emulation.setEmulatedMedia", { features: [] });
    await expect(page.locator(".widget-cpu")).toHaveCSS(
      "backdrop-filter",
      "blur(22px) saturate(1.35)",
    );
    await cdp.detach();
  });
});
test("wallpaper upload is previewed, saved and included in local configuration", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  await page
    .getByLabel("Escolher imagem de fundo")
    .setInputFiles("public/landscapes/day.png");
  await expect(page.getByAltText("Fundo escolhido")).toBeVisible();
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  const image = (await stored(page)).appearance.backgroundImage;
  expect(image).toMatch(/^data:image\/webp;base64,/);
  await page.reload();
  await expect(page.locator(".ambient-wallpaper")).toHaveCSS(
    "background-image",
    `url("${image}")`,
  );
});

test("shortcut and widget pixels respond to the background while text stays opaque", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  await page.addStyleTag({
    content:
      ".canvas-layout::before,.ambient-ribbons,.ambient-wallpaper { display:none !important; } .canvas-layout { background:var(--proof-bg) !important; }",
  });
  for (const selector of [".deck-tile", ".widget-cpu"]) {
    const samples = [];
    for (const bg of ["#ff0000", "#0000ff"]) {
      await page
        .locator(".canvas-layout")
        .evaluate(
          (el, bg) => (el as HTMLElement).style.setProperty("--proof-bg", bg),
          bg,
        );
      const screenshot = await page.locator(selector).first().screenshot();
      samples.push(
        await page.evaluate(async (b64) => {
          const image = new Image();
          image.src = `data:image/png;base64,${b64}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(image, 0, 0);
          return [
            ...ctx.getImageData(
              Math.round(image.width * 0.12),
              Math.round(image.height * 0.63),
              1,
              1,
            ).data,
          ];
        }, screenshot.toString("base64")),
      );
    }
    expect(samples[0][0] - samples[1][0]).toBeGreaterThan(50);
    expect(samples[1][2] - samples[0][2]).toBeGreaterThan(50);
  }
  await expect(page.locator(".deck-tile strong").first()).toHaveCSS(
    "opacity",
    "1",
  );
});
test("themes preview without saving, cancel rolls back, global and local values persist", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  const before = await stored(page);
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: /Dark Minimal/ }).click();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-theme",
    "minimal",
  );
  expect((await stored(page)).appearance).toEqual(before.appearance);
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-theme",
    "liquid",
  );
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: /Neon Glass/ }).click();
  await range(page, "Opacidade do vidro", "22");
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await page.reload();
  expect((await stored(page)).appearance).toMatchObject({
    theme: "neon",
    surface: { opacity: 22 },
  });
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await page.getByRole("button", { name: "Instagram", exact: true }).click();
  await page.getByText("Personalizar vidro e bordas", { exact: true }).click();
  await range(page, "Opacidade do vidro", "60");
  await range(page, "Arredondamento", "30");
  await page.getByRole("button", { name: "Salvar botão", exact: true }).click();
  expect(
    (await stored(page)).profiles[0].pages[0].buttons[0].surface,
  ).toBeUndefined();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.reload();
  expect((await stored(page)).profiles[0].pages[0].buttons[0].surface).toEqual({
    opacity: 60,
    radius: 30,
  });
  await expect(
    page.getByRole("button", { name: "Instagram", exact: true }),
  ).toHaveCSS("border-radius", "30px");
  expect((await stored(page)).profiles[0].pages[0].layout).toEqual(
    before.profiles[0].pages[0].layout,
  );
});

test("widget custom appearance inherits, saves and resets without changing geometry", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  const layout = (await stored(page)).profiles[0].pages[0].layout;
  await page
    .getByRole("button", { name: "Opções de CPU", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Personalizar aparência", exact: true })
    .click();
  for (const [width, height] of [
    [1440, 900],
    [1024, 576],
    [800, 500],
    [640, 512],
    [640, 360],
  ]) {
    await page.setViewportSize({ width, height });
    const dialog = page.locator(".surface-dialog");
    expect(
      await dialog.evaluate((el) =>
        [el, el.querySelector(".widget-material-body")!].every(
          (box) => box.scrollHeight <= box.clientHeight + 1,
        ),
      ),
    ).toBe(true);
  }
  await range(page, "Desfoque do vidro", "0");
  await page.getByLabel("Cor do widget", { exact: true }).fill("#ff5566");
  await page
    .getByRole("button", { name: "Aplicar aparência", exact: true })
    .click();
  await expect(
    page.getByRole("article", { name: "CPU", exact: true }),
  ).toHaveCSS("backdrop-filter", "blur(0px) saturate(1.35)");
  await page.reload();
  const cpu = (await stored(page)).profiles[0].pages[0].widgets.find(
    (w: { kind: string }) => w.kind === "cpu",
  );
  expect(cpu.surface).toEqual({ blur: 0, color: "#ff5566" });
  await page
    .getByRole("button", { name: "Opções de CPU", exact: true })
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
  await expect(
    page.getByRole("article", { name: "CPU", exact: true }),
  ).toHaveCSS("backdrop-filter", "blur(18px) saturate(1.35)");
  expect((await stored(page)).profiles[0].pages[0].layout).toEqual(layout);
});

test("themes preserve fit at target resolutions and produce visual references", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  for (const theme of ["liquid", "minimal", "neon"]) {
    await page.evaluate((theme) => {
      const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
      c.appearance.theme = theme;
      localStorage.setItem("deck-studio-preview", JSON.stringify(c));
    }, theme);
    await page.reload();
    for (const [width, height] of [
      [1280, 720],
      [1920, 1080],
      [2560, 1600],
      [3840, 2160],
    ]) {
      await page.setViewportSize({ width, height });
      await settledCanvas(page);
      const bounds = await page.locator(".canvas-viewport").evaluate((el) => ({
        w: el.clientWidth,
        h: el.clientHeight,
        sw: el.scrollWidth,
        sh: el.scrollHeight,
      }));
      expect(bounds.sw).toBeLessThanOrEqual(bounds.w + 1);
      expect(bounds.sh).toBeLessThanOrEqual(bounds.h + 1);
      const layout = await page.locator(".canvas-item").evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        }),
      );
      await page
        .getByRole("button", { name: "Organizar", exact: true })
        .click();
      await settledCanvas(page);
      expect(
        await page.locator(".canvas-item").evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, h: r.height };
          }),
        ),
      ).toEqual(layout);
      await page
        .getByRole("button", { name: "Cancelar edição", exact: true })
        .click();
      if (width === 1920)
        await page.screenshot({ path: info.outputPath(`${theme}-1920.png`) });
    }
  }
});
