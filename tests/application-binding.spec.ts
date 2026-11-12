import { test, expect } from "./fixtures";
import { selectValue } from "./select-helper";

test("a new executable shortcut saves without window identification or arguments", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Adicionar botão", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Adicionar botão" });
  await editor.getByLabel("Destino", { exact: true }).fill("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe");
  await editor.getByLabel("Nome do botão", { exact: true }).fill("Edge sem configuração");
  await editor.getByRole("button", { name: "Salvar botão", exact: true }).click();
  const readButton = () => page.evaluate(() => JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0].pages[0].buttons[0]);
  expect((await readButton()).application).toMatchObject({ mode: "activate", appId: null });
  expect((await readButton()).application.arguments).toBeFalsy();
  await page.reload();
  await page.getByRole("button", { name: "Edge sem configuração", exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Editar botão", exact: true }).click();
  const edit = page.getByRole("dialog", { name: "Editar botão" });
  await edit.getByText("Compatibilidade e identificação", { exact: true }).click();
  await selectValue(edit.getByLabel("Comportamento do aplicativo"), "toggle");
  await edit.getByRole("button", { name: "Salvar botão", exact: true }).click();
  await page.reload();
  expect((await readButton()).application.mode).toBe("toggle");
});

test("identifying a window preserves the imported launcher and its arguments", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as any;
    const config = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    if (!config.profiles[0].pages[0].buttons.length) {
      config.profiles[0].pages[0].buttons = [
        {
          id: "steam",
          name: "Steam",
          kind: "application",
          target: "C:\\Steam\\steam.exe",
          icon: "app",
          color: "#4285ff",
          image: null,
          application: {
            mode: "toggle",
            appId: null,
            arguments: "-some-original-argument",
            workingDirectory: "C:\\Steam",
          },
        },
      ];
      localStorage.setItem("deck-studio-preview", JSON.stringify(config));
    }
    w.isTauri = true;
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
    w.__TAURI_INTERNALS__ = {
      metadata: {
        currentWindow: { label: "main" },
        currentWebview: { label: "main" },
      },
      transformCallback: () => 1,
      unregisterCallback: () => {},
      invoke: async (command: string, args: any = {}) => {
        if (command === "load_config")
          return {
            config: JSON.parse(localStorage.getItem("deck-studio-preview")!),
            warning: null,
            dataDir: "fixture",
          };
        if (command === "save_config") {
          localStorage.setItem(
            "deck-studio-preview",
            JSON.stringify(args.config),
          );
          return;
        }
        if (command === "application_windows")
          return [
            {
              token: "fixture",
              title: "Steam",
              path: "C:\\Steam\\bin\\cef\\steamwebhelper.exe",
              appId: "Valve.Steam.Client",
              minimized: false,
            },
          ];
        if (command === "list_monitors")
          return [
            {
              id: "one",
              name: "Monitor 1",
              width: 1920,
              height: 1080,
              scale: 1,
              primary: true,
            },
          ];
        if (["applications_snapshot", "bluetooth_snapshot"].includes(command))
          return [];
        if (command === "check_targets") return {};
        if (command === "quick_guide_state") return { hideOnStartup: true };
        if (command === "panel_visible") return true;
        if (command === "display_state")
          return { visible: true, fullscreen: false };
        if (command === "plugin:event|listen") return 1;
        if (["update_state", "check_update"].includes(command))
          return {
            phase: "idle",
            currentVersion: "1.1.4",
            version: null,
            notes: "",
            error: "",
            canInstall: false,
          };
        return null;
      },
    };
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Steam", exact: true })
    .click({ button: "right" });
  await page
    .getByRole("menuitem", { name: "Editar botão", exact: true })
    .click();
  const editor = page.getByRole("dialog", { name: "Editar botão" });
  const advanced = editor.getByText("Compatibilidade e identificação", {
    exact: true,
  });
  if (await advanced.count()) await advanced.click();
  await editor
    .getByRole("button", { name: "Identificar por uma janela aberta" })
    .click();
  await selectValue(
    editor.getByRole("combobox", { name: "Janela do aplicativo", exact: true }),
    "fixture",
  );
  await expect(editor.getByLabel("Destino", { exact: true })).toHaveValue(
    "C:\\Steam\\steam.exe",
  );
  await editor.getByRole("button", { name: "Salvar botão" }).click();
  const saved = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0].buttons[0],
  );
  expect(saved.application).toMatchObject({
    arguments: "-some-original-argument",
    workingDirectory: "C:\\Steam",
    appId: "Valve.Steam.Client",
    windowPath: "C:\\Steam\\bin\\cef\\steamwebhelper.exe",
  });
  await page.reload();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
          .pages[0].buttons[0].target,
    ),
  ).toBe("C:\\Steam\\steam.exe");
});
