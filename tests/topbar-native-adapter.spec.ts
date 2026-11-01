import { test, expect } from "./fixtures";

test.describe("touch monitor shortcut", () => {
  test.use({ hasTouch: true, viewport: { width: 1280, height: 720 } });
  test("touch chooses a monitor and keyboard restores automatic selection", async ({
    page,
  }) => {
    await page.goto("/");
    const picker = page.getByRole("combobox", {
      name: "Monitor de abertura do Deck",
    });
    await picker.tap();
    await page
      .getByRole("option", { name: "Monitor 2 · 2560 × 1440", exact: true })
      .tap();
    await expect(picker).toContainText("Monitor 2");
    await picker.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await expect(picker).toHaveAttribute("data-value", "");
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("deck-studio-preview")!).monitor,
      ),
    ).toBeNull();
  });
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.isTauri = true;
    w.commands = [];
    w.failDisplay = false;
    let callback = 0;
    let status = {
      phase: "idle",
      currentVersion: "1.1.3",
      version: null as string | null,
      notes: "Atualização de teste",
      downloadedBytes: 0,
      totalBytes: null,
      error: "",
      canInstall: false,
    };
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
    w.__TAURI_INTERNALS__ = {
      metadata: {
        currentWindow: { label: "main" },
        currentWebview: { label: "main" },
      },
      transformCallback: () => ++callback,
      unregisterCallback: () => {},
      invoke: async (command: string, args: any = {}) => {
        w.commands.push({ command, args });
        if (command === "load_config")
          return {
            config: JSON.parse(localStorage.getItem("deck-studio-preview")!),
            warning: null,
            dataDir: "Test fixture",
          };
        if (command === "save_config") {
          localStorage.setItem(
            "deck-studio-preview",
            JSON.stringify(args.config),
          );
          return;
        }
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
            {
              id: "two",
              name: "Monitor 2",
              width: 2560,
              height: 1440,
              scale: 1,
              primary: false,
            },
          ];
        if (
          command === "set_display" &&
          w.failDisplay &&
          args.monitor === "one"
        )
          throw Error("Monitor indisponível");
        if (command === "display_state")
          return { visible: true, fullscreen: false };
        if (command === "quick_guide_state") return { hideOnStartup: true };
        if (command === "panel_visible") return true;
        if (
          command === "applications_snapshot" ||
          command === "application_windows" ||
          command === "bluetooth_snapshot"
        )
          return [];
        if (command === "check_targets") return {};
        if (command === "update_state") return status;
        if (command === "check_update") {
          localStorage.setItem(
            "fixture-check-count",
            String(
              Number(localStorage.getItem("fixture-check-count") || 0) + 1,
            ),
          );
          status = { ...status, phase: "available", version: "9.0.0" };
          return status;
        }
        if (command === "plugin:event|listen") return ++callback;
        if (command === "audio_snapshot")
          return { volume: 50, muted: false, micMuted: false };
        return null;
      },
    };
  });
});

test("startup checks once per day across restarts; notice revalidates without downloading", async ({
  page,
}) => {
  await page.goto("/");
  const notice = page.locator(".update-notice");
  await expect(notice).toBeVisible({ timeout: 8000 });
  expect(
    await page.evaluate(() => localStorage.getItem("fixture-check-count")),
  ).toBe("1");
  await page.reload();
  await expect(notice).toBeVisible();
  // Wait beyond the actual startup timer to prove the cache prevents a request.
  await page.waitForTimeout(2900);
  expect(
    await page.evaluate(() => localStorage.getItem("fixture-check-count")),
  ).toBe("1");
  await notice.click();
  await expect(
    page.getByRole("button", { name: "Baixar atualização", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("fixture-check-count")),
  ).toBe("2");
  expect(
    await page.evaluate(() =>
      (window as any).commands.some((x: any) =>
        ["download_update", "install_update"].includes(x.command),
      ),
    ),
  ).toBe(false);
});

test("monitor shortcut persists the same setting, restores on failure and blocks during organization", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const picker = page.getByRole("combobox", {
    name: "Monitor de abertura do Deck",
  });
  await expect(picker).toContainText("Monitor 1");
  await picker.click();
  const popup = page.getByRole("listbox", {
    name: "Monitor de abertura do Deck",
  });
  await expect(popup).toBeVisible();
  await page.screenshot({ path: "test-results/topbar-monitor-picker.png" });
  await page
    .getByRole("option", { name: "Monitor 2 · 2560 × 1440", exact: true })
    .click();
  await expect(picker).toContainText("Monitor 2");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("deck-studio-preview")!).monitor,
    ),
  ).toBe("two");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Monitor", exact: true }),
  ).toHaveAttribute("data-value", "two");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.reload();
  await expect(picker).toContainText("Monitor 2");
  await page.evaluate(() => {
    (window as any).failDisplay = true;
  });
  await picker.click();
  await page
    .getByRole("option", {
      name: "Monitor 1 · 1920 × 1080 · Principal",
      exact: true,
    })
    .click();
  await expect(page.getByRole("alert")).toContainText("Monitor indisponível");
  await expect(picker).toContainText("Monitor 2");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("deck-studio-preview")!).monitor,
    ),
  ).toBe("two");
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await expect(picker).toBeDisabled();
  expect(errors).toEqual([]);
});
