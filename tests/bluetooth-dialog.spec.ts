import { test, expect } from "@playwright/test";

test.setTimeout(60_000);

test.beforeEach(async ({ page }) => {
  // Exercise the desktop UI without changing the real Bluetooth adapter.
  await page.addInitScript(() => {
    const w = window as any;
    w.isTauri = true;
    w.bluetoothCalls = [];
    w.__TAURI_INTERNALS__ = {
      invoke: async (command: string, args: any) => {
        w.bluetoothCalls.push({ command, args });
        if (w.bluetoothFail) throw Error("O Windows recusou a alteração.");
        if (command === "bluetooth_set")
          w.setDeviceFixture({
            radios: [{ name: args.name, state: args.enabled ? "on" : "off" }],
          });
      },
    };
  });
  await page.goto("/tests/fixtures/widget-states.html", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByRole("button", { name: "Bluetooth", exact: true }),
  ).toBeVisible();
  await page.addStyleTag({ url: "/src/refinements-102.css" });
  await page.evaluate(() => {
    document.querySelector(".desktop-root")!.classList.add("canvas-layout");
  });
});

test("Bluetooth dialog keeps horizontal glass actions at every controls size", async ({
  page,
}, info) => {
  for (const [w, h, width, height] of [
    [6, 4, 1280, 720],
    [3, 3, 800, 600],
    [6, 3, 1280, 720],
    [3, 3, 380, 700],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      ([w, h]) => (window as any).setWidgetSize("controls", w, h),
      [w, h],
    );
    await page.getByRole("button", { name: "Bluetooth", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Bluetooth", exact: true });
    const open = dialog.getByRole("button", { name: "Abrir no Windows" });
    const done = dialog.getByRole("button", { name: "Concluir" });
    for (const button of [
      open,
      done,
      dialog.getByRole("button", { name: "Desligar", exact: true }),
    ]) {
      await expect(button).toHaveCSS("flex-direction", "row");
      const rect = (await button.boundingBox())!;
      expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeLessThanOrEqual(48);
      expect(rect.width).toBeGreaterThanOrEqual(96);
    }
    await expect(open.locator("svg")).toHaveCSS("width", "16px");
    await expect(open.locator("svg")).toHaveCSS("height", "16px");
    await expect(done).not.toHaveCSS(
      "background-image",
      await open.evaluate((el) => getComputedStyle(el).backgroundImage),
    );
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    await done.focus();
    await expect(done).toBeFocused();
    await dialog.screenshot({
      path: info.outputPath(`bluetooth-${w}x${h}-${width}.png`),
    });
    await page.keyboard.press("Enter");
    await expect(dialog).toHaveCount(0);
  }
});

test("Bluetooth actions, unavailable state and errors stay usable by touch", async ({
  page,
}) => {
  // A Playwright touch context exercises the same dialog without real radio changes.
  await page.getByRole("button", { name: "Bluetooth", exact: true }).tap();
  const dialog = page.getByRole("dialog", { name: "Bluetooth", exact: true });
  await dialog.getByRole("button", { name: "Desligar", exact: true }).tap();
  await expect(dialog.getByText("Desligado", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Ligar", exact: true }).tap();
  await expect(dialog.getByText("Ligado", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Abrir no Windows" }).tap();
  expect(await page.evaluate(() => (window as any).bluetoothCalls)).toEqual([
    { command: "bluetooth_set", args: { name: "Teste", enabled: false } },
    { command: "bluetooth_set", args: { name: "Teste", enabled: true } },
    { command: "open_system_settings", args: { section: "bluetooth" } },
  ]);
  await page.evaluate(() => ((window as any).bluetoothFail = true));
  await dialog.getByRole("button", { name: "Desligar", exact: true }).tap();
  await expect(dialog.getByRole("alert")).toContainText("O Windows recusou");
  await expect(dialog.getByRole("button", { name: "Concluir" })).toBeEnabled();
  await page.evaluate(() =>
    (window as any).setDeviceFixture({
      radios: [
        {
          name: "Adaptador Bluetooth com um nome comprido para conferir a quebra de texto",
          state: "disabled",
        },
      ],
    }),
  );
  await expect(
    dialog.getByRole("button", { name: "Ligar", exact: true }),
  ).toBeDisabled();
  expect(
    await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await dialog.getByRole("button", { name: "Concluir" }).tap();
  await expect(dialog).toHaveCount(0);
});

test.use({ hasTouch: true });
