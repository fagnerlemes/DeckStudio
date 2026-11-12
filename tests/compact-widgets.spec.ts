import { selectValue } from "./select-helper";

test("network side charts and cover-only mini player use the compact space", async ({
  page,
}) => {
  await page.goto("/tests/fixtures/widget-states.html");
  await page.evaluate(() => {
    (window as any).setWidgetSize("network", 4, 4);
    (window as any).setWidgetSize("media", 3, 3);
  });
  const net = page.locator(".widget-network"),
    media = page.locator(".widget-media");
  await expect(
    net.getByRole("img", { name: "Histórico de download" }),
  ).toBeVisible();
  for (const row of await net.locator(".network-rates > div").all()) {
    const chart = (await row.locator(".sparkline").boundingBox())!,
      value = (await row.locator("strong").boundingBox())!;
    expect(chart.x).toBeGreaterThan(value.x + value.width);
  }
  const cover = media.getByAltText("Capa de Faixa de teste");
  await expect(cover).toBeVisible();
  const m = (await media.boundingBox())!,
    c = (await cover.boundingBox())!;
  expect(c.width).toBeGreaterThan(m.width * 0.9);
  expect(c.height).toBeGreaterThan(m.height * 0.9);
  for (const b of await media.locator(".playback-controls button").all()) {
    const r = (await b.boundingBox())!;
    expect(r.y + r.height).toBeLessThan(m.y + m.height - 3);
  }
  await media.getByRole("button", { name: "Próxima música" }).click();
  expect(await page.evaluate(() => (window as any).mediaCommand)).toEqual({
    source: "spotify.exe",
    action: "next",
  });
  await net.screenshot({ path: "test-results/fix5-network.png" });
  await media.screenshot({ path: "test-results/fix5-media.png" });
  await page.evaluate(() => (window as any).setWidgetSize("network", 3, 3));
  await expect(
    net.getByRole("img", { name: "Histórico de download" }),
  ).toBeHidden();
});
import { test, expect } from "@playwright/test";
import { settledCanvas } from "./layoutChecks";

test("clock shrinks to 4x4, calendar returns at 9x4, network reaches 3x3 and persists", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    p.buttons = [];
    p.widgets = p.widgets.filter((w: { kind: string }) =>
      ["calendar", "network"].includes(w.kind),
    );
    p.widgets.forEach((w: { id: string; kind: string }) => (w.id = w.kind));
    p.layout = {
      calendar: { x: 0, y: 0, w: 9, h: 4 },
      network: { x: 12, y: 0, w: 6, h: 4 },
    };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await settledCanvas(page);
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const clock = page.locator('[data-layout-id="calendar"]');
  await page
    .getByRole("button", {
      name: "Organizar Relógio, calendário e clima",
      exact: true,
    })
    .focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Alt+Shift+ArrowLeft");
  await expect(clock).toHaveAttribute("data-grid-width", "4");
  await expect(clock.locator(".calendar")).toBeHidden();
  await expect(clock.locator("time")).toBeVisible();
  await page.keyboard.press("Alt+Shift+ArrowLeft");
  await expect(clock).toHaveAttribute("data-grid-width", "4");
  for (let i = 0; i < 5; i++) await page.keyboard.press("Alt+Shift+ArrowRight");
  await expect(clock.locator(".calendar")).toBeVisible();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Alt+Shift+ArrowLeft");
  await page
    .getByRole("button", { name: "Organizar Rede", exact: true })
    .focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Alt+Shift+ArrowLeft");
  await page.keyboard.press("Alt+Shift+ArrowUp");
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  const net = page.locator('[data-layout-id="network"]');
  await expect(clock).toHaveAttribute("data-grid-width", "4");
  await expect(net).toHaveAttribute("data-grid-width", "3");
  await expect(net).toHaveAttribute("data-grid-height", "3");
  await expect(net.locator(".sparkline").first()).toBeHidden();
  for (const item of [clock, net])
    expect(
      await item
        .locator(".widget-card")
        .evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeLessThanOrEqual(1);
  await page.screenshot({ path: info.outputPath("compact.png") });
});

test("storage click, native-state colors, connection badges and Spotify cover", async ({
  page,
}, info) => {
  await page.goto("/tests/fixtures/widget-states.html");
  const controls = page.locator(".widget-controls");
  for (const [label, color] of [
    ["Saída de áudio", "rgb(102, 211, 164)"],
    ["Silenciar microfone", "rgb(236, 130, 146)"],
    ["Bluetooth", "rgb(114, 175, 245)"],
  ])
    await expect(
      controls.getByRole("button", { name: label, exact: true }).locator("svg"),
    ).toHaveCSS("color", color);
  for (const [w, h] of [
    [6, 4],
    [5, 4],
    [3, 3],
    [6, 3],
    [9, 3],
  ]) {
    await page.evaluate(
      ([w, h]) => (window as any).setWidgetSize("controls", w, h),
      [w, h],
    );
    const card = (await controls.boundingBox())!;
    const volume = (await controls.getByRole("slider").boundingBox())!;
    const row = (await controls.locator(".quick-controls").boundingBox())!;
    expect(row.y + row.height).toBeLessThan(volume.y);
    expect(volume.y + volume.height).toBeLessThan(card.y + card.height - 4);
    for (const button of await controls
      .locator(".quick-controls button")
      .all()) {
      const b = (await button.boundingBox())!;
      const icon = (await button.locator("svg").boundingBox())!;
      expect(
        Math.abs(icon.x + icon.width / 2 - b.x - b.width / 2),
      ).toBeLessThan(1);
      expect(icon.y).toBeGreaterThan(b.y + 2);
      expect(icon.y + icon.height).toBeLessThan(b.y + b.height - 2);
      if (await button.locator("span").isVisible()) {
        const label = (await button.locator("span").boundingBox())!;
        expect(label.y).toBeGreaterThan(icon.y + icon.height);
        expect(label.y + label.height).toBeLessThan(b.y + b.height - 2);
      }
    }
    await controls.screenshot({
      path: `test-results/controls-layout-${w}x${h}.png`,
    });
  }
  await page.evaluate(() => (window as any).setWidgetSize("controls", 6, 4));
  const storage = page.locator(".widget-storage");
  const body = await storage.locator(".storage-value").boundingBox();
  // The full-card button receives clicks over the non-interactive text.
  await page.mouse.click(body!.x + body!.width / 2, body!.y + body!.height / 2);
  expect(await page.evaluate(() => (window as any).computerOpens)).toBe(1);
  await expect(page.getByLabel("Unidade de armazenamento")).toHaveCount(0);
  await page.getByRole("button", { name: "Opções de Armazenamento" }).click();
  expect(await page.evaluate(() => (window as any).computerOpens)).toBe(1);
  await page
    .getByRole("button", { name: "Abrir Este Computador" })
    .press("Enter");
  expect(await page.evaluate(() => (window as any).computerOpens)).toBe(2);
  await page.evaluate(() => (window as any).setFixtureEditing(true));
  await expect(
    page.getByRole("button", { name: "Abrir Este Computador" }),
  ).toBeDisabled();
  await page.evaluate(() => (window as any).setFixtureEditing(false));
  await page.evaluate(() =>
    (window as any).setDeviceFixture({
      audio: { volume: 0.3, muted: true, micMuted: true },
      radios: [{ name: "Teste", state: "off" }],
    }),
  );
  for (const label of ["Saída de áudio", "Ativar microfone", "Bluetooth"])
    await expect(
      page.getByRole("button", { name: label, exact: true }).locator("svg"),
    ).toHaveCSS("color", "rgb(170, 180, 194)");
  await controls.screenshot({ path: "test-results/controls-layout-off.png" });
  await page.evaluate(() =>
    (window as any).setDeviceFixture({
      errors: {
        audio: "Leitura indisponível",
        bluetooth: "Leitura indisponível",
      },
    }),
  );
  await expect(
    page.locator('.quick-controls button[data-state="off"]'),
  ).toHaveCount(0);
  await page.evaluate(() => (window as any).setDeviceFixture({ errors: {} }));
  await expect(page.getByLabel("Conexão: Cabo", { exact: true })).toBeVisible();
  for (const [connection, label] of [
    ["wifi", "Wi‑Fi"],
    ["mixed", "Wi‑Fi + cabo"],
    ["disconnected", "Desconectado"],
  ]) {
    await page.evaluate(
      (connection) =>
        (window as any).setDeviceFixture({
          metrics: {
            connection,
            downloadBps: 12345678,
            uploadBps: 98765432,
            sampledAt: Date.now(),
          },
        }),
      connection,
    );
    await expect(
      page.getByLabel(`Conexão: ${label}`, { exact: true }),
    ).toBeVisible();
  }
  const net = page.locator(".widget-network");
  expect(
    await net.evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeLessThanOrEqual(1);
  const cover = page.getByAltText("Capa de Faixa de teste");
  await expect(cover).toBeVisible();
  await expect
    .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Opções de música" }).click();
  await selectValue(page.getByLabel("Aplicativo de música"), "prefer:spotify");
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.getByRole("button", { name: "Próxima música" }).click();
  expect(await page.evaluate(() => (window as any).mediaCommand)).toEqual({
    source: "spotify.exe",
    action: "next",
  });
  await page.screenshot({ path: info.outputPath("states.png") });
});

test("settings sidebar, isolated range drag and upload alignment", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await expect(
    page.getByRole("navigation", { name: "Categorias de configurações" }),
  ).toBeVisible();
  await expect(
    page.getByRole("slider", { name: "Desfoque do fundo", exact: true }),
  ).toBeHidden();
  const slider = page.getByRole("slider", {
    name: "Opacidade do vidro",
    exact: true,
  });
  const r = await slider.boundingBox();
  await page.mouse.move(r!.x + r!.width * 0.3, r!.y + r!.height / 2);
  await page.mouse.down();
  await expect(
    page.getByRole("heading", { name: "Configurações", exact: true }),
  ).toBeHidden();
  await expect(slider).toBeVisible();
  const before = await slider.boundingBox();
  await page.mouse.move(r!.x + r!.width * 0.6, r!.y + r!.height / 2);
  expect(await slider.boundingBox()).toEqual(before);
  await page.screenshot({ path: info.outputPath("range-preview.png") });
  await page.mouse.up();
  await expect(
    page.getByRole("heading", { name: "Configurações", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("settings.png") });
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  await expect(
    page.getByRole("slider", { name: "Desfoque do fundo", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page
    .getByRole("button", { name: "Adicionar botão", exact: true })
    .first()
    .click();
  const label = page.locator(".image-upload .upload-label");
  // Flex items blockify inline-flex; alignment is checked below.
  await expect(label).toHaveCSS("display", "flex");
  await expect(label).toHaveCSS("gap", "8px");
  const labelBox = await label.boundingBox(),
    searchBox = await page
      .getByRole("button", { name: "Buscar ícones", exact: true })
      .boundingBox();
  expect(
    Math.abs(
      labelBox!.y + labelBox!.height / 2 - searchBox!.y - searchBox!.height / 2,
    ),
  ).toBeLessThan(1);
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  for (const size of [
    { width: 1280, height: 720 },
    { width: 800, height: 700 },
  ]) {
    await page.setViewportSize(size);
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    await expect(
      page.getByRole("button", { name: "Aplicar configurações" }),
    ).toBeInViewport();
    await page.getByRole("button", { name: "Fundo", exact: true }).click();
    await expect(
      page.getByRole("slider", { name: "Desfoque do fundo", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`settings-${size.width}.png`),
    });
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  }
});
