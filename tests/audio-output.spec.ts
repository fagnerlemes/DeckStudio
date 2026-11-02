import { test, expect } from "@playwright/test";
test.use({ hasTouch: true });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.isTauri = true;
    w.audioCalls = [];
    w.outputs = [
      { id: "speakers", name: "Caixas de som (Realtek)", isDefault: true },
      {
        id: "headphones",
        name: "Fones Bluetooth com nome longo para verificar a apresentação",
        isDefault: false,
      },
    ];
    w.__TAURI_INTERNALS__ = {
      invoke: async (command: string, args: any) => {
        w.audioCalls.push({ command, args });
        if (command === "audio_outputs") {
          if (w.readError) throw Error("Falha ao ler dispositivos");
          return w.outputs;
        }
        if (command === "audio_output_set") {
          if (w.waitSwitch)
            await new Promise((resolve) => (w.finishSwitch = resolve));
          if (w.switchError)
            throw Error("O dispositivo foi desconectado. Atualize a lista.");
          w.outputs = w.outputs.map((output: any) => ({
            ...output,
            isDefault: output.id === args.id,
          }));
          return w.outputs;
        }
      },
    };
  });
  await page.goto("/tests/fixtures/widget-states.html", {
    waitUntil: "domcontentloaded",
  });
  await page.addStyleTag({ url: "/src/refinements-102.css" });
  await page.evaluate(() =>
    document.querySelector(".desktop-root")!.classList.add("canvas-layout"),
  );
});

test("audio button selects a confirmed output with mouse and touch without muting", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Saída de áudio", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Saída de áudio" });
  await expect(
    dialog.getByRole("button", { name: "Caixas de som (Realtek) em uso" }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: /^Usar Fones/ }).tap();
  await expect(
    dialog.getByRole("button", { name: /Fones.*em uso/ }),
  ).toBeDisabled();
  await dialog
    .getByRole("button", { name: "Usar Caixas de som (Realtek)" })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Caixas de som (Realtek) em uso" }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "Concluir" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Silenciar áudio|Ativar áudio/ }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      (window as any).audioCalls
        .filter((c: any) => c.command === "audio_output_set")
        .map((c: any) => c.args.id),
    ),
  ).toEqual(["headphones", "speakers"]);
  expect(
    await page.evaluate(() =>
      (window as any).audioCalls.some((c: any) => c.args?.action === "mute"),
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Silenciar microfone" }).tap();
  expect(
    await page.evaluate(() =>
      (window as any).audioCalls.some(
        (c: any) =>
          c.command === "audio_control" && c.args.action === "microphone",
      ),
    ),
  ).toBe(true);
  const volume = page.getByRole("slider", { name: "Volume do sistema" });
  await volume.focus();
  await volume.press("ArrowRight");
  expect(
    await page.evaluate(() =>
      (window as any).audioCalls.some(
        (c: any) => c.command === "audio_control" && c.args.action === "volume",
      ),
    ),
  ).toBe(true);
});

test("device removal, missing output and failure retain confirmed selection and release controls", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Saída de áudio", exact: true }).tap();
  const dialog = page.getByRole("dialog", { name: "Saída de áudio" });
  await page.evaluate(() => {
    (window as any).waitSwitch = true;
    (window as any).switchError = true;
  });
  await dialog.getByRole("button", { name: /^Usar Fones/ }).click();
  await expect(dialog.getByRole("button", { name: "Concluir" })).toBeDisabled();
  await expect(dialog.getByText("Alterando…")).toBeVisible();
  await page.evaluate(() => (window as any).finishSwitch());
  await expect(dialog.getByRole("alert")).toContainText("desconectado");
  await expect(
    dialog.getByRole("button", { name: "Caixas de som (Realtek) em uso" }),
  ).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Concluir" })).toBeEnabled();
  await page.evaluate(() => {
    (window as any).outputs = [];
  });
  await dialog.getByRole("button", { name: "Atualizar", exact: true }).click();
  await expect(dialog.getByText(/Nenhuma saída/)).toBeVisible();
  await page.evaluate(() => {
    (window as any).readError = true;
  });
  await dialog.getByRole("button", { name: "Atualizar", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Falha ao ler");
  await dialog.getByRole("button", { name: "Abrir no Windows" }).click();
  expect(
    await page.evaluate(() =>
      (window as any).audioCalls.some(
        (c: any) =>
          c.command === "open_system_settings" && c.args.section === "sound",
      ),
    ),
  ).toBe(true);
  await dialog.getByRole("button", { name: "Concluir" }).click();
});

test("audio selector keeps touch-sized glass buttons even inside a compact widget", async ({
  page,
}, info) => {
  for (const width of [1280, 380]) {
    await page.setViewportSize({ width, height: 720 });
    await page.evaluate(() => (window as any).setWidgetSize("controls", 3, 3));
    await page
      .getByRole("button", { name: "Saída de áudio", exact: true })
      .tap();
    const dialog = page.getByRole("dialog", { name: "Saída de áudio" });
    await expect(
      dialog.getByRole("button", { name: /^Usar Fones/ }),
    ).toBeVisible();
    for (const button of await dialog
      .locator(".radio-row > button, .dialog-footer > button")
      .all()) {
      await expect(button).toHaveCSS("flex-direction", "row");
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    await dialog.screenshot({ path: info.outputPath(`audio-${width}.png`) });
    await dialog.getByRole("button", { name: "Concluir" }).tap();
  }
});
