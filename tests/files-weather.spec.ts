import { test, expect } from "./fixtures";

test.setTimeout(90_000);
test.use({ hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    const config = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    if (!localStorage.getItem("files-weather-seeded")) {
      const base = {
        placement: "bottom",
        tasks: [],
        source: null,
        mediaMode: "native",
        browser: {
          homeUrl: "https://example.com",
          restoreLast: false,
          zoom: 1,
        },
      };
      config.profiles[0].pages[0].widgets = [
        { ...base, id: "files", kind: "folders", source: "C:\\Root" },
        {
          ...base,
          id: "clock",
          kind: "calendar",
          weatherLocation: {
            name: "Curitiba · Paraná · Brasil",
            latitude: -25.4,
            longitude: -49.3,
          },
        },
      ];
      config.profiles[0].pages[0].layout = {
        files: { x: 0, y: 0, w: 9, h: 5 },
        clock: { x: 9, y: 0, w: 8, h: 4 },
      };
      config.dockShortcut = "";
      localStorage.setItem("deck-studio-preview", JSON.stringify(config));
      localStorage.setItem("files-weather-seeded", "true");
    }
    w.isTauri = true;
    w.commands = [];
    w.pick = "D:\\Downloads";
    w.failSave = false;
    let callback = 0;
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
          if (w.failSave) throw Error("Falha simulada ao salvar");
          localStorage.setItem(
            "deck-studio-preview",
            JSON.stringify(args.config),
          );
          return;
        }
        if (command === "folder_choose") return w.pick;
        if (command === "folder_list") {
          const dir = args.directory || "C:\\Root";
          if (dir.endsWith("Denied")) throw Error("Acesso negado");
          return {
            path: dir,
            parent: dir.includes("\\Child") ? "C:\\Root" : "C:\\",
            truncated: false,
            entries: [
              {
                name: "Child",
                path: dir + "\\Child",
                directory: true,
                modifiedAt: 1793500000000,
              },
              {
                name: "Notes.txt",
                path: dir + "\\Notes.txt",
                directory: false,
                modifiedAt: 1793500000000,
              },
            ],
          };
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
          ];
        if (command === "quick_guide_state") return { hideOnStartup: true };
        if (command === "panel_visible") return true;
        if (command === "display_state")
          return { visible: true, fullscreen: false };
        if (
          [
            "applications_snapshot",
            "application_windows",
            "bluetooth_snapshot",
          ].includes(command)
        )
          return [];
        if (command === "check_targets") return {};
        if (["update_state", "check_update"].includes(command))
          return {
            phase: "idle",
            currentVersion: "1.1.4",
            version: null,
            notes: "",
            error: "",
            canInstall: false,
          };
        if (command === "plugin:event|listen") return ++callback;
        if (command === "audio_snapshot")
          return { volume: 50, muted: false, micMuted: false };
        return null;
      },
    };
  });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: { current: { temperature_2m: 22.4, weather_code: 2, is_day: 1 } },
    }),
  );
  await page.route("https://geocoding-api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: {
        results: [
          {
            name: "Curitiba",
            admin1: "Paraná",
            country: "Brasil",
            latitude: -25.4,
            longitude: -49.3,
          },
        ],
      },
    }),
  );
});

test("file menu isolates right click, keyboard and empty widget space from the canvas", async ({
  page,
}) => {
  await page.goto("/");
  const file = page.getByRole("button", { name: "Notes.txt", exact: true });
  await file.click({ button: "right" });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as any).commands.filter(
            (c: any) => c.command === "folder_context_menu",
          ).length,
      ),
    )
    .toBe(1);
  const command = await page.evaluate(() =>
    (window as any).commands.find(
      (c: any) => c.command === "folder_context_menu",
    ),
  );
  expect(command.args.target).toBe("C:\\Root\\Notes.txt");
  expect(command.args.x).toBeGreaterThan(0);
  expect(command.args.y).toBeGreaterThan(0);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(
    page.getByRole("dialog", { name: "Adicionar botão" }),
  ).toHaveCount(0);
  await file.focus();
  await file.press("Shift+F10");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as any).commands.filter(
            (c: any) => c.command === "folder_context_menu",
          ).length,
      ),
    )
    .toBe(2);
  await page
    .locator(".folder-entries")
    .click({ button: "right", position: { x: 1, y: 1 } });
  await expect(page.getByRole("menu")).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      (window as any).commands.filter((c: any) => c.command === "folder_open"),
    ),
  ).toHaveLength(0);
  await page
    .getByRole("button", { name: "Child", exact: true })
    .click({ button: "right" });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as any).commands.filter(
            (c: any) => c.command === "folder_context_menu",
          ).length,
      ),
    )
    .toBe(3);
});

test("touch hold waits two seconds, ignores browser menu and never opens on release", async ({
  page,
}) => {
  await page.goto("/");
  const file = page.getByRole("button", { name: "Notes.txt", exact: true });
  await expect(file).toBeVisible();
  await page.clock.install();
  const cdp = await page.context().newCDPSession(page);
  const box = (await file.boundingBox())!;
  const touch = { x: box.x + 35, y: box.y + box.height / 2, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [touch],
  });
  await page.clock.fastForward(1900);
  await file.dispatchEvent("contextmenu", {
    pointerType: "touch",
    clientX: touch.x,
    clientY: touch.y,
  });
  expect(
    await page.evaluate(() =>
      (window as any).commands.filter(
        (c: any) => c.command === "folder_context_menu",
      ),
    ),
  ).toHaveLength(0);
  await page.clock.fastForward(100);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as any).commands.filter(
            (c: any) => c.command === "folder_context_menu",
          ).length,
      ),
    )
    .toBe(1);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.clock.fastForward(300);
  expect(
    await page.evaluate(() =>
      (window as any).commands.filter((c: any) => c.command === "folder_open"),
    ),
  ).toHaveLength(0);
  await expect(page.getByRole("menu")).toHaveCount(0);
  // A deliberate subsequent short tap still opens the file normally.
  await file.tap();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as any).commands.filter(
            (c: any) => c.command === "folder_open",
          ).length,
      ),
    )
    .toBe(1);
});

test("touch scroll, cancellation, second finger and tab change cancel file hold", async ({
  page,
}) => {
  await page.goto("/");
  const file = page.getByRole("button", { name: "Notes.txt", exact: true });
  await expect(file).toBeVisible();
  await page.clock.install();
  const cdp = await page.context().newCDPSession(page);
  const box = (await file.boundingBox())!;
  const touch = { x: box.x + 35, y: box.y + box.height / 2, id: 1 };
  for (const action of ["move", "cancel", "multitouch", "tab"]) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [touch],
    });
    await page.clock.fastForward(600);
    if (action === "move")
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ ...touch, y: touch.y - 25 }],
      });
    if (action === "cancel")
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchCancel",
        touchPoints: [],
      });
    if (action === "multitouch")
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [touch, { ...touch, x: touch.x + 40, id: 2 }],
      });
    if (action === "tab")
      await page
        .getByRole("button", { name: "Nova aba de Arquivos" })
        .evaluate((button: HTMLButtonElement) => button.click());
    await page.clock.fastForward(2200);
    if (action !== "cancel")
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    await page.clock.fastForward(200);
  }
  expect(
    await page.evaluate(() =>
      (window as any).commands.filter((c: any) =>
        ["folder_context_menu", "folder_open"].includes(c.command),
      ),
    ),
  ).toHaveLength(0);
  await expect(
    page.getByRole("dialog", { name: "Adicionar botão" }),
  ).toHaveCount(0);
});

test("three file tabs preserve separate navigation/search, close, limit, and restart", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const files = page.getByRole("article", { name: "Arquivos", exact: true });
  await expect(
    files.getByRole("tab", { name: "Root", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await files.getByRole("button", { name: "Child", exact: true }).click();
  await files
    .getByRole("textbox", { name: "Filtrar arquivos desta pasta" })
    .fill("Notes");
  await files.getByRole("button", { name: "Nova aba de Arquivos" }).click();
  await files
    .getByRole("button", { name: "Escolher pasta", exact: true })
    .click();
  await expect(
    files.getByRole("tab", { name: "Downloads", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    files.locator(".folder-tab-pane:not([hidden]) .folder-path"),
  ).toHaveText("D:\\Downloads");
  await files
    .getByRole("textbox", { name: "Filtrar arquivos desta pasta" })
    .fill("Child");
  await files.getByRole("tab", { name: "Root", exact: true }).click();
  await expect(
    files.getByRole("textbox", { name: "Filtrar arquivos desta pasta" }),
  ).toHaveValue("Notes");
  await expect(
    files.locator(".folder-tab-pane:not([hidden]) .folder-path"),
  ).toHaveText("C:\\Root\\Child");
  await files.getByRole("button", { name: "Voltar pasta" }).click();
  await expect(
    files.getByRole("textbox", { name: "Filtrar arquivos desta pasta" }),
  ).toHaveValue("");
  await files.getByRole("button", { name: "Nova aba de Arquivos" }).click();
  await expect(files.getByRole("tab")).toHaveCount(3);
  await expect(
    files.getByRole("button", { name: "Nova aba de Arquivos" }),
  ).toBeDisabled();
  await files
    .getByRole("button", { name: "Fechar aba Nova aba", exact: true })
    .click();
  await expect(
    files.getByRole("tab", { name: "Downloads", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    files.getByRole("textbox", { name: "Filtrar arquivos desta pasta" }),
  ).toHaveValue("Child");
  await page.reload();
  await expect(files.getByRole("tab")).toHaveCount(2);
  await expect(
    files.getByRole("tab", { name: "Downloads", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await files
    .getByRole("button", { name: "Recolher controles de Arquivos" })
    .click();
  await expect(
    files.getByRole("textbox", { name: "Filtrar arquivos desta pasta" }),
  ).toBeVisible();
  await expect(
    files.getByRole("tab", { name: "Root", exact: true }),
  ).toBeVisible();
  await files.getByRole("tab", { name: "Downloads", exact: true }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(
    files.getByRole("tab", { name: "Root", exact: true }),
  ).toBeFocused();
  await files.screenshot({ path: "test-results/files-tabs-collapsed.png" });
  expect(errors).toEqual([]);
});

test("weather at exact threshold, city selection, persistence and no requests in small clock", async ({
  page,
}) => {
  let reads = 0;
  await page.route("https://api.open-meteo.com/**", (route) => {
    reads++;
    return route.fulfill({
      json: { current: { temperature_2m: 22.4, weather_code: 2, is_day: 1 } },
    });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const clock = page.getByRole("article", {
    name: "Relógio e calendário",
    exact: true,
  });
  await expect(clock.locator(".clock-weather")).toContainText("22°C");
  await expect(clock.locator(".clock-weather")).toContainText("Curitiba");
  const rects = await clock.evaluate((el) => {
    const a = el.getBoundingClientRect(),
      b = el.querySelector(".clock-weather")!.getBoundingClientRect();
    return {
      a: { bottom: a.bottom, right: a.right },
      b: { bottom: b.bottom, right: b.right },
    };
  });
  expect(rects.b.bottom).toBeLessThanOrEqual(rects.a.bottom);
  expect(rects.b.right).toBeLessThanOrEqual(rects.a.right);
  await clock.screenshot({ path: "test-results/clock-weather-8x4.png" });
  await clock.getByRole("button", { name: "Opções de Relógio" }).click();
  const options = page.getByRole("dialog", { name: "Relógio · Opções" });
  await options.getByRole("button", { name: "Remover cidade" }).click();
  await expect(
    clock.getByRole("button", { name: "Configurar clima" }),
  ).toContainText("Escolher cidade");
  await clock.getByRole("button", { name: "Configurar clima" }).click();
  await options.getByLabel("Cidade", { exact: true }).fill("Curitiba");
  await options.getByRole("button", { name: "Buscar cidade" }).click();
  await options
    .getByRole("button", { name: "Curitiba · Paraná · Brasil", exact: true })
    .click();
  await expect(clock.locator(".clock-weather")).toContainText("22°C");
  expect(reads).toBe(1);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    c.profiles[0].pages[0].layout.clock.w = 7;
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await expect(clock.locator(".clock-face time")).toBeVisible();
  await expect(clock.locator(".clock-weather")).toHaveCount(0);
  expect(reads).toBe(1);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    c.profiles[0].pages[0].layout.clock = { x: 9, y: 0, w: 10, h: 4 };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await expect(clock.locator(".clock-weather")).toContainText("22°C");
  await expect(clock.locator(".calendar")).toBeVisible();
  await clock.screenshot({ path: "test-results/clock-weather-calendar.png" });
});

test("offline weather does not break clock and failed save does not create an extra tab", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) => route.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".clock-weather")).toContainText("Indisponível");
  await expect(page.locator(".clock-face time")).toBeVisible();
  await page.evaluate(() => {
    (window as any).failSave = true;
  });
  await page.getByRole("button", { name: "Nova aba de Arquivos" }).click();
  await expect(
    page
      .getByRole("article", { name: "Arquivos", exact: true })
      .getByRole("tab"),
  ).toHaveCount(1);
  await expect(page.getByText("Falha simulada ao salvar")).toBeVisible();
});

test.describe("touch file tabs", () => {
  test.use({ hasTouch: true, viewport: { width: 1280, height: 720 } });
  test("touch switches and closes tabs without changing the widget layout", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const files = page.getByRole("article", { name: "Arquivos", exact: true });
    const before = await files.boundingBox();
    await files.getByRole("button", { name: "Nova aba de Arquivos" }).tap();
    await files.getByRole("tab", { name: "Root", exact: true }).tap();
    await expect(
      files.getByRole("tab", { name: "Root", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    await files
      .getByRole("button", { name: "Fechar aba Nova aba", exact: true })
      .tap();
    await expect(files.getByRole("tab")).toHaveCount(1);
    expect(await files.boundingBox()).toEqual(before);
  });
});
