import { test, expect } from "./fixtures";

async function seed(page: import("@playwright/test").Page, compact = false) {
  await page.goto("/");
  await page.evaluate((compact) => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!),
      p = c.profiles[0].pages[0];
    p.buttons = [
      {
        id: "a",
        name: "DownloadPilot",
        kind: "url",
        target: "https://example.org",
        icon: "download",
        color: "#5599ff",
        image: null,
      },
    ];
    p.layout = {
      a: { x: 0, y: 0, w: compact ? 1.5 : 3, h: compact ? 1.5 : 3 },
    };
    p.gridRows = 15;
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  }, compact);
  await page.reload();
}

test("widget background and heading enter Organizar after two seconds while inputs remain interactive", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!),
      p = c.profiles[0].pages[0];
    p.widgets = [
      {
        id: "tasks",
        kind: "tasks",
        placement: "bottom",
        tasks: [],
        source: null,
        mediaMode: "native",
        browser: { homeUrl: "https://google.com", restoreLast: false, zoom: 1 },
      },
    ];
    p.layout = { tasks: { x: 0, y: 0, w: 7, h: 5 } };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  const widget = page.locator('[data-layout-id="tasks"]');
  const cdp = await page.context().newCDPSession(page);
  const touch = async (locator: import("@playwright/test").Locator) => {
    const b = (await locator.boundingBox())!;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }],
    });
  };
  await touch(widget.locator("input"));
  await page.waitForTimeout(2150);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  for (const selector of ["h2", ".task-empty"]) {
    const target =
      selector === "h2"
        ? widget.locator("h2")
        : widget.getByText("Um lugar para lembrar do que importa.", {
            exact: true,
          });
    await touch(target);
    await expect(widget.locator(".organize-hold-indicator")).toBeVisible();
    await page.waitForTimeout(1400);
    await expect(
      page.getByRole("button", { name: "Organizar", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Concluir", exact: true }),
    ).toBeVisible({ timeout: 1000 });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await page
      .getByRole("button", { name: "Cancelar edição", exact: true })
      .click();
  }
});

test("compact shortcut is icon only and fills its button", async ({ page }) => {
  await seed(page, true);
  const tile = page.getByRole("button", { name: "DownloadPilot", exact: true });
  await expect(tile).toBeVisible();
  await expect(tile.locator("strong")).toBeHidden();
  const button = await tile.boundingBox(),
    icon = await tile.locator(".tile-icon svg").boundingBox();
  expect(icon!.width / button!.width).toBeGreaterThan(0.7);
  expect(
    Math.abs(icon!.x + icon!.width / 2 - button!.x - button!.width / 2),
  ).toBeLessThan(2);
  expect(
    Math.abs(icon!.y + icon!.height / 2 - button!.y - button!.height / 2),
  ).toBeLessThan(2);
  await tile.screenshot({ path: "test-results/compact-118-revision2.png" });
});

test("shortcut can be resized manually in free space and undone", async ({
  page,
}) => {
  await seed(page);
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const item = page.locator('[data-layout-id="a"]');
  const handle = item.locator('[data-edge="se"]');
  await expect(handle).toBeVisible();
  const b = await handle.boundingBox(),
    c = await page.locator(".deck-canvas").boundingBox();
  const cell =
    c!.width /
    Number(
      await page.locator(".deck-canvas").getAttribute("data-grid-columns"),
    );
  await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    b!.x + b!.width / 2 - cell * 1.5,
    b!.y + b!.height / 2 - cell * 1.5,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect(item).toHaveAttribute("data-compact", "true");
  await page.keyboard.press("Control+z");
  await expect(item).not.toHaveAttribute("data-compact", "true");
});

for (const viewport of [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 3840, height: 2160 },
])
  test(`canvas fits without false scrollbars at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await seed(page);
    const saved = await page.evaluate(() =>
      localStorage.getItem("deck-studio-preview"),
    );
    for (const collapsed of [false, true]) {
      if (collapsed)
        await page
          .getByRole("button", { name: "Recolher painel lateral", exact: true })
          .click();
      await expect
        .poll(() =>
          page.locator(".canvas-viewport").evaluate((el) => ({
            overflowX: el.scrollWidth - el.clientWidth,
            overflowY: el.scrollHeight - el.clientHeight,
          })),
        )
        .toEqual({ overflowX: 0, overflowY: 0 });
      await expect
        .poll(() =>
          page
            .locator(".canvas-viewport")
            .evaluate((el) =>
              Math.abs(
                el.clientWidth -
                  el.querySelector(".canvas-frame")!.getBoundingClientRect()
                    .width,
              ),
            ),
        )
        .toBeLessThan(2);
      const v = await page.locator(".canvas-viewport").boundingBox(),
        c = await page.locator(".canvas-frame").boundingBox();
      expect(c!.x - v!.x).toBeLessThan(2);
      expect(v!.width - c!.width).toBeLessThan(2);
      const grid = await page.locator(".deck-canvas").boundingBox();
      const cols = Number(
        await page.locator(".deck-canvas").getAttribute("data-grid-columns"),
      );
      expect(v!.width - grid!.width).toBeLessThan(grid!.width / cols / 2 + 1);
    }
    // View changes must not rewrite the user's page geometry.
    const before = JSON.parse(saved!).profiles[0].pages[0];
    expect(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
            .pages[0].layout,
      ),
    ).toEqual(before.layout);
  });

test("new side columns accept an independent compact shortcut and persist", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await seed(page, true);
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const grid = page.locator(".deck-canvas");
  await expect
    .poll(async () => Number(await grid.getAttribute("data-grid-columns")))
    .toBeGreaterThanOrEqual(25.5);
  const box = (await grid.boundingBox())!,
    cols = Number(await grid.getAttribute("data-grid-columns")),
    cell = box.width / cols;
  const item = page.locator('[data-layout-id="a"]'),
    origin = (await item.boundingBox())!;
  await page.mouse.move(
    origin.x + origin.width / 2,
    origin.y + origin.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(box.x + 24.75 * cell, box.y + 0.75 * cell, {
    steps: 8,
  });
  await page.mouse.up();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.reload();
  const rect = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0].layout.a,
  );
  expect(rect).toEqual({ x: 24, y: 0, w: 1.5, h: 1.5 });
  await expect(item).toBeInViewport();
});

test("filled panel fits with sidebar collapsed and after resize", async ({
  page,
}) => {
  await seed(page);
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!),
      p = c.profiles[0].pages[0];
    p.buttons = Array.from({ length: 50 }, (_, i) => ({
      ...p.buttons[0],
      id: `b${i}`,
      name: `Botão ${i}`,
    }));
    p.layout = Object.fromEntries(
      p.buttons.map((b: { id: string }, i: number) => [
        b.id,
        { x: (i % 10) * 3, y: Math.floor(i / 10) * 3, w: 3, h: 3 },
      ]),
    );
    c.sidebarCollapsed = true;
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  for (const size of [
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
    { width: 3840, height: 2160 },
    { width: 1000, height: 650 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() =>
        page
          .locator(".canvas-viewport")
          .evaluate((el) => el.scrollHeight - el.clientHeight),
      )
      .toBe(0);
    await expect(page.locator('[data-layout-id="b49"]')).toBeInViewport();
  }
});

test("touch hold activates Organizar after 2 seconds without opening the shortcut", async ({
  page,
}) => {
  await seed(page, true);
  const tile = page.getByRole("button", { name: "DownloadPilot", exact: true }),
    box = (await tile.boundingBox())!;
  const cdp = await page.context().newCDPSession(page),
    point = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await expect(page.locator(".organize-hold-indicator")).toBeVisible();
  await page.waitForTimeout(1400);
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Concluir", exact: true }),
  ).toBeVisible({ timeout: 1000 });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(
    page.getByRole("heading", { name: "Editar botão", exact: true }),
  ).toHaveCount(0);
  expect(page.context().pages()).toHaveLength(1);
  await expect(
    page.getByText("Abra o aplicativo Windows para executar ações.", {
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(tile.locator("strong")).toBeHidden();
});

test("a short touch still opens the shortcut and does not leave a hold timer", async ({
  page,
}) => {
  await seed(page, true);
  const box = (await page
    .getByRole("button", { name: "DownloadPilot", exact: true })
    .boundingBox())!;
  const cdp = await page.context().newCDPSession(page),
    point = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(
    page.getByText("Abra o aplicativo Windows para executar ações.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.waitForTimeout(2600);
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
});

test("touch movement and a second finger cancel the hold", async ({ page }) => {
  await seed(page);
  const box = (await page.locator('[data-layout-id="a"]').boundingBox())!;
  const cdp = await page.context().newCDPSession(page),
    point = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ ...point, x: point.x + 22 }],
  });
  await expect(page.locator(".organize-hold-indicator")).toHaveCount(0);
  await page.waitForTimeout(2600);
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [point, { ...point, x: point.x + 30, id: 2 }],
  });
  await expect(page.locator(".organize-hold-indicator")).toHaveCount(0);
  await page.waitForTimeout(2600);
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
});
