import { test, expect } from "@playwright/test";
import { selectValue } from "./select-helper";
test.use({ hasTouch: true });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.isTauri = true;
    w.calls = [];
    w.fail = false;
    w.__TAURI_INTERNALS__ = {
      invoke: async (command: string, args: any) => {
        w.calls.push({ command, args });
        if (command === "audio_outputs")
          return [
            {
              id: "one",
              name: "Fones de ouvido (G522 LIGHTSPEED - Wireless Mode)",
              isDefault: true,
            },
            { id: "two", name: "Fones", isDefault: false },
          ];
        if (command === "audio_mixer")
          return args.deviceId === "one"
            ? [
                {
                  name: "Navegador",
                  key: "browser",
                  icon: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j3ioAAAAASUVORK5CYII=",
                  sessions: ["a", "b"],
                  volume: 0.4,
                  muted: false,
                },
              ]
            : [];
        if (command === "audio_mixer_set" && w.fail)
          throw Error("Sessão encerrada");
      },
    };
  });
  await page.goto("/tests/fixtures/widget-states.html");
  await page.addStyleTag({ url: "/src/refinements-102.css" });
  await page.addStyleTag({ url: "/src/fixes-120.css" });
  await page.addStyleTag({ url: "/src/fixes-120-3.css" });
  await page.evaluate(() => (window as any).setWidgetSize("controls", 4, 3));
});
test("compact header opens mixer, scoped sessions update once and Escape restores focus", async ({
  page,
}) => {
  const trigger = page.getByRole("button", {
    name: "Central de controles",
    exact: true,
  });
  await expect(trigger).toBeVisible();
  await trigger.tap();
  const dialog = page.getByRole("dialog", {
    name: "Central de controles",
    exact: true,
  });
  await expect(dialog.getByText("Navegador", { exact: true })).toBeVisible();
  const slider = dialog.getByRole("slider", { name: "Volume de Navegador" });
  await slider.focus();
  await slider.press("ArrowRight");
  expect(
    await page.evaluate(() =>
      (window as any).calls
        .filter((c: any) => c.command === "audio_mixer_set")
        .map((c: any) => c.args),
    ),
  ).toEqual([
    { deviceId: "one", sessionIds: ["a", "b"], volume: 0.41, muted: null },
  ]);
  await dialog.screenshot({ path: "test-results/mixer-120.png" });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
test("changing inspected device never changes default or volume; mutation errors remain visible", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Central de controles", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Central de controles",
    exact: true,
  });
  await expect(dialog.getByText("Navegador", { exact: true })).toBeVisible();
  await page.evaluate(() => ((window as any).fail = true));
  await dialog.getByRole("button", { name: "Silenciar Navegador" }).tap();
  await expect(dialog.getByRole("alert")).toContainText("Sessão encerrada");
  await page.waitForTimeout(2700);
  await expect(dialog.getByRole("alert")).toContainText("Sessão encerrada");
  await selectValue(
    dialog.getByRole("combobox", { name: "Dispositivo" }),
    "two",
  );
  await expect(dialog.getByText(/Nenhum aplicativo com sessão/)).toBeVisible();
  expect(
    await page.evaluate(() =>
      (window as any).calls.filter((c: any) =>
        ["audio_output_set", "audio_control"].includes(c.command),
      ),
    ),
  ).toEqual([]);
});

test("long device names and mixer controls stay inside their cards", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Central de controles", exact: true })
    .click();
  await expect(page.locator(".mixer-avatar img")).toHaveCount(1);
  await expect(page.locator(".genie-layer")).toHaveCount(0);
  for (const width of [1440, 1100, 800, 540]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page
      .locator(".control-center .center-section")
      .evaluateAll((cards) =>
        cards.flatMap((card) => {
          const r = card.getBoundingClientRect();
          return [
            ...card.querySelectorAll(
              "input[type=range],button[role=combobox],output",
            ),
          ]
            .filter((el) => {
              const b = el.getBoundingClientRect();
              return b.right > r.right - 8 || b.left < r.left + 8;
            })
            .map((el) => el.outerHTML);
        }),
      );
    expect(overflow).toEqual([]);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .locator(".control-center")
    .screenshot({ path: "test-results/mixer-fix2.png" });
});
