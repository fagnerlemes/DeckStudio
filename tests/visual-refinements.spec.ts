import { test, expect } from "@playwright/test";

test("settings categories keep identical frame, navigation and footer positions", async ({
  page,
}) => {
  await page.goto("/");
  for (const size of [
    { width: 1920, height: 1080 },
    { width: 1280, height: 720 },
    { width: 800, height: 700 },
  ]) {
    await page.setViewportSize(size);
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    const geometry = () =>
      page
        .locator(
          ".settings-dialog,.settings-nav,.settings-dialog .dialog-footer",
        )
        .evaluateAll((els) =>
          els.map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect();
            return { x, y, width, height };
          }),
        );
    const before = await geometry();
    for (const name of [
      "Fundo",
      "Tela e inicialização",
      "Backup e dados",
      "Atualizações",
      "Aparência",
    ]) {
      await page.getByRole("button", { name, exact: true }).click();
      expect(await geometry()).toEqual(before);
      await expect(
        page.getByRole("button", { name: "Aplicar configurações" }),
      ).toBeInViewport();
    }
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  }
});

test("cover scales with music card; progress, time and compact volume remain readable", async ({
  page,
}, info) => {
  await page.goto("/tests/fixtures/widget-states.html");
  const media = page
    .locator(".widget-item")
    .filter({ has: page.locator(".widget-media") });
  const cover = media.locator(".with-artwork");
  for (const [w, h] of [
    [348, 228],
    [348, 168],
    [528, 288],
    [168, 288],
  ]) {
    await media.evaluate(
      (el, [w, h]) => {
        Object.assign((el as HTMLElement).style, {
          width: w + "px",
          height: h + "px",
        });
      },
      [w, h],
    );
    await expect(cover).toBeVisible();
    const c = await cover.boundingBox();
    expect(Math.abs(c!.width - c!.height)).toBeLessThan(1);
    expect(c!.width).toBeGreaterThan(h === 168 ? 40 : w === 168 ? 58 : 100);
    expect(
      await media
        .locator(".widget-card")
        .evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeLessThanOrEqual(1);
    const area = await media.boundingBox(),
      controls = await media.locator(".playback-controls").boundingBox();
    expect(controls!.y + controls!.height).toBeLessThan(
      area!.y + area!.height - 5,
    );
    await expect(media.locator(".track-progress small").first()).toHaveCSS(
      "font-size",
      "13px",
    );
    await expect(media.locator("progress")).toHaveCSS(
      "height",
      h === 168 ? "6px" : "7px",
    );
    await media.screenshot({ path: info.outputPath(`music-${w}x${h}.png`) });
  }
  const controls = page
    .locator(".widget-item")
    .filter({ has: page.locator(".widget-controls") });
  await controls.evaluate((el) =>
    Object.assign((el as HTMLElement).style, {
      width: "168px",
      height: "168px",
    }),
  );
  const bounds = await controls.boundingBox(),
    volume = await controls
      .getByRole("slider", { name: "Volume do sistema" })
      .boundingBox();
  expect(volume!.y + volume!.height).toBeLessThan(
    bounds!.y + bounds!.height - 7,
  );
  expect(
    await controls
      .locator(".widget-card")
      .evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeLessThanOrEqual(1);
  await controls.screenshot({ path: info.outputPath("controls-3x3.png") });
});
