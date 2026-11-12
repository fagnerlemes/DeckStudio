import { test, expect } from "./fixtures";
import { selectValue } from "./select-helper";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.syncCalls = [];
    w.syncFixture = JSON.parse(
      localStorage.getItem("sync-fixture") || "null",
    ) || {
      folder: null,
      environment: "casa",
      enabled: false,
      message: "Sincronização desativada.",
      conflicts: [],
    };
    w.isTauri = true;
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    w.__TAURI_INTERNALS__ = {
      metadata: {
        currentWindow: { label: "main" },
        currentWebview: { label: "main" },
      },
      transformCallback: () => 1,
      unregisterCallback() {},
      invoke: async (command: string, args: any = {}) => {
        if (command === "load_config")
          return {
            config: JSON.parse(localStorage.getItem("deck-studio-preview")!),
            warning: null,
            dataDir: "isolated-fixture",
          };
        if (command === "save_config") {
          localStorage.setItem(
            "deck-studio-preview",
            JSON.stringify(args.config),
          );
          return;
        }
        if (command === "sync_folder_choose") return "G:\\Meu Drive\\Meu Deck";
        if (command === "sync_panel") {
          w.syncCalls.push(args);
          if (w.syncDelay)
            await new Promise((resolve) => setTimeout(resolve, w.syncDelay));
          const s = w.syncFixture;
          if (args.action === "connect") {
            s.folder = args.folder;
            s.environment = args.environment;
            s.enabled = true;
            s.message = "Pasta conectada.";
          }
          if (args.action === "environment") s.environment = args.environment;
          if (args.action === "pause") s.enabled = false;
          if (args.action === "resume") s.enabled = true;
          if (args.action === "disconnect") {
            s.enabled = false;
            s.folder = null;
          }
          if (args.action === "resolve") s.conflicts = [];
          localStorage.setItem("sync-fixture", JSON.stringify(s));
          let config = null;
          if (args.action === "tick" && w.remoteConfig) {
            config = w.remoteConfig;
            localStorage.setItem("deck-studio-preview", JSON.stringify(config));
            w.remoteConfig = null;
            w.syncPending = false;
          }
          return { status: { ...s }, pending: !!w.syncPending, config };
        }
        if (command === "list_monitors")
          return [
            {
              id: "fixture",
              name: "Monitor",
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
            currentVersion: "1.1.8",
            version: null,
            notes: "",
            error: "",
            canInstall: false,
          };
        return null;
      },
    };
  });
});

async function openSync(page: import("@playwright/test").Page) {
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Backup e dados", exact: true })
    .click();
  return page.getByRole("region", { name: "Sincronização", exact: true });
}

test("folder choice, confirmation, environment, pause and reconnect persist", async ({
  page,
}) => {
  await page.goto("/");
  const region = await openSync(page);
  await selectValue(region.getByLabel("Ambiente deste computador"), "trabalho");
  await region.getByRole("button", { name: "Escolher pasta" }).click();
  await region.getByRole("button", { name: "Enviar este painel" }).click();
  expect(
    await page.evaluate(() =>
      (window as any).syncCalls.filter((x: any) => x.action === "connect"),
    ),
  ).toHaveLength(0);
  await page
    .getByRole("dialog", { name: "Confirmar sincronização" })
    .getByRole("button", { name: "Confirmar", exact: true })
    .click();
  await expect(
    region.getByRole("button", { name: "Pausar", exact: true }),
  ).toBeEnabled();
  await page.screenshot({ path: "test-results/sync-settings-118-rev4.png" });
  await region.getByRole("button", { name: "Pausar", exact: true }).click();
  await expect(
    region.getByRole("button", { name: "Retomar", exact: true }),
  ).toBeVisible();
  await page.reload();
  const reopened = await openSync(page);
  await expect(reopened.getByLabel("Ambiente deste computador")).toContainText(
    "Trabalho",
  );
  await reopened.getByRole("button", { name: "Retomar", exact: true }).click();
  await reopened
    .getByRole("button", { name: "Desconectar", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Confirmar sincronização" })
    .getByRole("button", { name: "Confirmar", exact: true })
    .click();
  await expect(reopened.getByText("Nenhuma pasta selecionada")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Configurações" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Configurações", exact: true }),
  ).toBeFocused();
});

test("conflict choices require confirmation and settings never poll over an open draft", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    Object.assign((window as any).syncFixture, {
      folder: "G:\\Drive",
      enabled: true,
      conflicts: [{ id: "remote1", environment: "casa" }],
      message: "Há alterações diferentes.",
    });
  });
  const region = await openSync(page);
  await region.getByRole("button", { name: "Usar Casa · opção 1" }).click();
  expect(
    await page.evaluate(() =>
      (window as any).syncCalls.filter((x: any) => x.action === "resolve"),
    ),
  ).toHaveLength(0);
  await page
    .getByRole("dialog", { name: "Confirmar sincronização" })
    .getByRole("button", { name: "Confirmar", exact: true })
    .click();
  await expect(
    region.getByRole("group", { name: "Resolver conflito" }),
  ).toHaveCount(0);
  const before = await page.evaluate(
    () =>
      (window as any).syncCalls.filter((x: any) => x.action === "status")
        .length,
  );
  await page.waitForTimeout(5500);
  expect(
    await page.evaluate(
      () =>
        (window as any).syncCalls.filter((x: any) => x.action === "status")
          .length,
    ),
  ).toBe(before);
  await page.keyboard.press("Escape");
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as any).syncCalls.filter((x: any) => x.action === "status")
              .length,
        ),
      { timeout: 9000 },
    )
    .toBeGreaterThan(before);
});

test("touch controls fit a small window with no horizontal clipping", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 650 });
  await page.goto("/");
  const region = await openSync(page);
  await region.getByRole("button", { name: "Escolher pasta" }).click();
  const dialog = page.getByRole("dialog", { name: "Configurações" });
  const bounds = (await dialog.boundingBox())!;
  for (const button of await region.getByRole("button").all()) {
    const box = await button.boundingBox();
    if (!box) continue;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(bounds.x);
    expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
  }
});

test("unsaved appearance is protected before receiving another panel", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  await page.getByRole("slider", { name: "Intensidade das luzes" }).fill("40");
  await page
    .getByRole("button", { name: "Backup e dados", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Escolher pasta" }),
  ).toBeDisabled();
  await expect(page.getByText(/Seu rascunho está preservado/)).toBeVisible();
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  const region = await openSync(page);
  await expect(
    region.getByRole("button", { name: "Escolher pasta" }),
  ).toBeEnabled();
});

test("confirmation is centered above a scrolled backup page and Escape restores focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 650 });
  await page.goto("/");
  const region = await openSync(page);
  await expect(
    page.getByRole("button", { name: "Sincronização", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Exportar backup", exact: true }),
  ).toBeVisible();
  await region.getByRole("button", { name: "Escolher pasta" }).click();
  const trigger = region.getByRole("button", { name: "Enviar este painel" });
  await trigger.click();
  const confirm = page.getByRole("dialog", { name: "Confirmar sincronização" });
  await expect(
    confirm.getByRole("button", { name: "Cancelar", exact: true }),
  ).toBeFocused();
  const box = (await confirm.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(650);
  expect(Math.abs(box.y + box.height / 2 - 325)).toBeLessThan(20);
  await page.screenshot({ path: "test-results/sync-confirm-118-rev4.png" });
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(
    page.getByRole("dialog", { name: "Configurações" }),
  ).toBeVisible();
  await expect(trigger).toBeFocused();
});

for (const enabled of [false, true]) {
  test(`background sync leaves toolbar, clock and files visually stable (enabled=${enabled})`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ enabled }) => {
        const w = window as any;
        w.syncDelay = 300;
        w.syncFixture.enabled = enabled;
        const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
        c.profiles[0].pages[0].widgets = [
          { id: "clock", kind: "calendar", placement: "bottom", tasks: [] },
          {
            id: "files",
            kind: "folders",
            source: "C:\\Root",
            placement: "bottom",
            tasks: [],
          },
        ];
        c.profiles[0].pages[0].layout = {
          clock: { x: 0, y: 0, w: 8, h: 4 },
          files: { x: 8, y: 0, w: 9, h: 6 },
        };
        localStorage.setItem("deck-studio-preview", JSON.stringify(c));
        const original = w.__TAURI_INTERNALS__.invoke;
        w.__TAURI_INTERNALS__.invoke = (cmd: string, args: any) =>
          cmd === "folder_list"
            ? Promise.resolve({
                path: "C:\\Root",
                parent: "C:\\",
                entries: [
                  {
                    name: "Example.txt",
                    path: "C:\\Root\\Example.txt",
                    directory: false,
                    modifiedAt: null,
                  },
                ],
                truncated: false,
              })
            : original(cmd, args);
      },
      { enabled },
    );
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Example.txt", exact: true }),
    ).toBeEnabled();
    await page.evaluate(() => {
      const w = window as any;
      w.visualChanges = [];
      w.observedNodes = [
        ...document.querySelectorAll<HTMLButtonElement>("button"),
      ].filter(
        (b) =>
          !b.disabled &&
          (b.textContent === "Organizar" ||
            b.closest('[data-layout-id="clock"], [data-layout-id="files"]')),
      );
      new MutationObserver((records) => {
        for (const r of records)
          if (w.observedNodes.includes(r.target))
            w.visualChanges.push({
              disabled: (r.target as HTMLButtonElement).disabled,
              opacity: getComputedStyle(r.target as Element).opacity,
            });
      }).observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled"],
      });
    });
    await page.waitForTimeout(11000);
    const result = await page.evaluate(() => ({
      calls: (window as any).syncCalls,
      changes: (window as any).visualChanges,
      connected: (window as any).observedNodes.every(
        (n: Element) => n.isConnected,
      ),
    }));
    expect(result.calls.length).toBeGreaterThanOrEqual(2);
    expect(result.changes).toEqual([]);
    expect(result.connected).toBe(true);
    expect(result.calls.filter((c: any) => c.action === "tick")).toEqual([]);
  });
}

test("a delayed check does not apply a remote panel over a new editing session", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const w = window as any;
    w.syncDelay = 1200;
    w.syncPending = true;
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).syncCalls.length), {
      timeout: 8000,
    })
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Concluir", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(1600);
  expect(
    await page.evaluate(() =>
      (window as any).syncCalls.filter((c: any) => c.action === "tick"),
    ),
  ).toEqual([]);
});

test("a real pending update is applied once and subsequent checks are passive", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const w = window as any;
    w.syncDelay = 150;
    w.syncPending = true;
    w.remoteConfig = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    w.remoteConfig.profiles[0].pages[0].name = "Recebido do trabalho";
  });
  await expect(
    page.getByRole("tab", { name: "Recebido do trabalho", exact: true }),
  ).toBeVisible({ timeout: 9000 });
  await page.waitForTimeout(5600);
  expect(
    await page.evaluate(
      () =>
        (window as any).syncCalls.filter((c: any) => c.action === "tick")
          .length,
    ),
  ).toBe(1);
});

