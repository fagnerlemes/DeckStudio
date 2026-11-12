import { test, expect } from "./fixtures";

test.setTimeout(90_000);
test("long favorite paths remain inside the options dialog without horizontal scrolling", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Notes.txt", exact: true }),
  ).toBeVisible();
  const path =
    "\\\\Server\\Dados\\Users\\Giovana Arquitetura e Publicidade\\" +
    "PastaExtremamenteLonga".repeat(15);
  await page.evaluate((path) => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    c.profiles[0].pages[0].widgets[0].folderFavorites = [path];
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  }, path);
  await page.reload();
  await page
    .getByRole("button", { name: "Opções de Arquivos", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Arquivos · Opções" });
  await expect(
    dialog.getByRole("button", { name: path, exact: true }),
  ).toBeVisible();
  for (const width of [1440, 900, 600]) {
    await page.setViewportSize({ width, height: 850 });
    const size = await dialog.evaluate((el) => ({
      client: el.clientWidth,
      scroll: el.scrollWidth,
    }));
    expect(size.scroll).toBeLessThanOrEqual(size.client + 1);
  }
  await dialog.screenshot({ path: "test-results/files-long-path-rev4.png" });
});
test("Games fits FPS and LAT at 3 by 3 after reopening", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Notes.txt", exact: true }),
  ).toBeEnabled();
  await page.evaluate(() => {
    const config = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const panel = config.profiles[0].pages[0];
    panel.widgets = [
      { ...panel.widgets[0], id: "games", kind: "games", source: null },
    ];
    panel.layout = { games: { x: 0, y: 0, w: 3, h: 3 } };
    localStorage.setItem("deck-studio-preview", JSON.stringify(config));
  });
  await page.reload();
  const widget = page.locator(".widget-games");
  await expect(widget.locator(".games-fps strong")).toHaveText("144");
  await expect(widget.locator(".games-latency strong")).toContainText("4,2");
  const bounds = (await widget.boundingBox())!;
  for (const selector of [".games-fps strong", ".games-latency", "header"]) {
    const box = (await widget.locator(selector).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(bounds.y);
    expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height);
    expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
  }
  await widget.screenshot({ path: "test-results/games-3x3-116.png" });
});
test("8 by 4 clock shows a large time, calendar and weather without seconds", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  const clock = page.locator(".widget-calendar");
  await expect(clock.locator(".weather-temperature")).toContainText("22");
  await expect(clock.locator(".calendar")).toBeVisible();
  await expect(clock.locator(".clock-seconds")).toHaveCount(0);
  const font = await clock
    .locator("time")
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(font).toBeGreaterThanOrEqual(56);
  for (const selector of [".clock-face", ".calendar", ".clock-weather"]) {
    expect(
      await clock
        .locator(selector)
        .evaluate(
          (el) =>
            el.scrollHeight <= el.clientHeight + 1 &&
            el.scrollWidth <= el.clientWidth + 1,
        ),
    ).toBe(true);
  }
  await page.screenshot({ path: "test-results/clock-8x4-116.png" });
});
test("weather options align search and space footer actions at desktop and narrow widths", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurar clima", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Relógio · Opções" });
  const input = dialog.getByLabel("Cidade", { exact: true });
  const search = dialog.getByRole("button", { name: "Buscar cidade" });
  const organize = dialog.getByRole("button", { name: "Organizar widget" });
  const done = dialog.getByRole("button", { name: "Concluir", exact: true });
  await input.fill("Santiago no Rio Grande do Sul");
  const [a, b, c, d] = await Promise.all([
    input.boundingBox(),
    search.boundingBox(),
    organize.boundingBox(),
    done.boundingBox(),
  ]);
  expect(Math.abs(a!.y + a!.height - b!.y - b!.height)).toBeLessThanOrEqual(2);
  expect(d!.x - (c!.x + c!.width)).toBeGreaterThanOrEqual(10);
  expect(b!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: "test-results/weather-options-desktop.png" });
  await page.setViewportSize({ width: 480, height: 640 });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await expect(done).toBeInViewport();
  await page.screenshot({ path: "test-results/weather-options-narrow.png" });
});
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
        if (command === "games_snapshot")
          return {
            phase: "running",
            error: "",
            automatic: true,
            foreground: 42,
            readings: [
              {
                pid: 42,
                name: "Fixture.exe",
                fps: 143.7,
                renderLatencyMs: 4.2,
              },
            ],
          };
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
        if (command === "folder_computer")
          return {
            path: "",
            parent: null,
            truncated: false,
            entries: [
              { name: "C:\\", path: "C:\\", directory: true, modifiedAt: null },
              { name: "D:\\", path: "D:\\", directory: true, modifiedAt: null },
            ],
          };
        if (command === "folder_list") {
          const dir = args.directory || "C:\\Root";
          if (dir.endsWith("Denied")) throw Error("Acesso negado");
          return {
            path: dir,
            parent: dir.includes("\\Child")
              ? "C:\\Root"
              : /^[CD]:\\$/.test(dir)
                ? null
                : "C:\\",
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
    .locator(".folder-header h2")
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
  await expect(file).toBeEnabled();
  await file.scrollIntoViewIfNeeded();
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
  await expect(file).toBeEnabled();
  await file.scrollIntoViewIfNeeded();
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
  await files.getByRole("button", { name: "Opções de Arquivos" }).click();
  await page
    .getByRole("button", { name: "Escolher pasta inicial", exact: true })
    .click();
  await expect(
    files.getByRole("tab", { name: "Downloads", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    files.locator(".folder-tab-pane:not([hidden]) .folder-address nav"),
  ).toContainText("Downloads");
  await files
    .getByRole("textbox", { name: "Filtrar arquivos desta pasta" })
    .fill("Child");
  await files.getByRole("tab", { name: "Child", exact: true }).click();
  await expect(
    files.getByRole("textbox", { name: "Filtrar arquivos desta pasta" }),
  ).toHaveValue("Notes");
  await expect(
    files.locator(".folder-tab-pane:not([hidden]) .folder-address nav"),
  ).toContainText("Child");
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
    .getByRole("button", { name: "Fechar aba Este Computador", exact: true })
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
    name: "Relógio, calendário e clima",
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
      .getByRole("button", { name: "Fechar aba Este Computador", exact: true })
      .tap();
    await expect(files.getByRole("tab")).toHaveCount(1);
    expect(await files.boundingBox()).toEqual(before);
  });
});

test("free navigation, address, breadcrumbs, drive root, failed path and Explorer icon", async ({
  page,
}) => {
  await page.goto("/");
  const files = page.getByRole("article", { name: "Arquivos", exact: true });
  await expect(
    files.getByRole("button", { name: "Notes.txt", exact: true }),
  ).toBeEnabled();
  const address = async (value: string) => {
    await files.getByRole("button", { name: "Editar endereço" }).click();
    const input = files.getByRole("textbox", { name: "Endereço da pasta" });
    await input.fill(value);
    await input.press("Enter");
  };
  await address("D:\\Work");
  await expect(
    files.getByRole("tab", { name: "Work", exact: true }),
  ).toBeVisible();
  await files
    .getByRole("button", { name: "Voltar pasta", exact: true })
    .click();
  await expect(
    files.getByRole("tab", { name: "Root", exact: true }),
  ).toBeVisible();
  await files
    .getByRole("button", { name: "Avançar pasta", exact: true })
    .click();
  await expect(
    files.getByRole("tab", { name: "Work", exact: true }),
  ).toBeVisible();
  await address("D:\\Denied");
  await expect(files.getByRole("alert")).toContainText("Acesso negado");
  await files
    .getByRole("textbox", { name: "Endereço da pasta" })
    .press("Escape");
  await expect(
    files.getByRole("tab", { name: "Work", exact: true }),
  ).toBeVisible();
  await address("D:\\");
  await files.getByRole("button", { name: "Subir um nível" }).click();
  await expect(
    files.getByRole("tab", { name: "Este Computador", exact: true }),
  ).toBeVisible();
  await files.getByRole("button", { name: "C:\\", exact: true }).click();
  await expect(
    files.getByRole("tab", { name: "C:", exact: true }),
  ).toBeVisible();
  await files.getByRole("button", { name: "Notes.txt", exact: true }).focus();
  await files
    .getByRole("button", { name: "Mostrar seleção no Explorador", exact: true })
    .click();
  expect(
    await page.evaluate(
      () =>
        (window as any).commands
          .filter((c: any) => c.command === "folder_explorer")
          .at(-1).args.select,
    ),
  ).toBe(true);
  await files
    .getByRole("button", { name: "Recolher controles de Arquivos" })
    .click();
  await expect(
    files.getByRole("textbox", { name: "Filtrar arquivos desta pasta" }),
  ).toBeVisible();
});
test("outward mouse drag sends a Windows file and suppresses click", async ({
  page,
}) => {
  await page.goto("/");
  const file = page.getByRole("button", { name: "Notes.txt", exact: true });
  await expect(file).toBeEnabled();
  await file.scrollIntoViewIfNeeded();
  const box = (await file.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x - 70, box.y - 30);
  await page.mouse.up();
  const calls = await page.evaluate(() => (window as any).commands);
  expect(calls.filter((c: any) => c.command === "folder_drag")).toHaveLength(1);
  expect(calls.filter((c: any) => c.command === "folder_open")).toHaveLength(0);
});
