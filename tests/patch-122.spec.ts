import { test, expect } from "./fixtures";
test("organize tools are outside the menu only during editing and placeholders disappear", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Ajustar espaços", exact: true }),
  ).toHaveCount(0);
  await page.locator(".panel-tools summary").click();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  await expect(
    page
      .locator(".organize-tools")
      .getByRole("button", { name: "Ajustar espaços", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator(".organize-tools")
      .getByRole("button", { name: "Desfazer edição" }),
  ).toBeVisible();
  await expect(page.locator(".add-tile")).toHaveCount(0);
  await page
    .locator(".edit-session-actions")
    .getByRole("button", { name: "Cancelar edição" })
    .click();
  await expect(page.locator(".organize-tools")).toHaveCount(0);
});
test("storage remains single through 9x4 then shows two without shrinking its contents", async ({
  page,
}) => {
  await page.goto("/");
  for (const [w, h, count] of [
    [4, 4, 1],
    [9, 4, 1],
    [10, 4, 2],
    [9, 5, 2],
  ]) {
    await page.evaluate(
      ({ w, h }) => {
        const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
        const p = c.profiles[0].pages[0];
        p.widgets = [
          {
            id: "storage",
            kind: "storage",
            placement: "bottom",
            drives: ["C:\\", "D:\\", "E:\\"],
          },
        ];
        p.layout = { storage: { x: 0, y: 0, w, h } };
        localStorage.setItem("deck-studio-preview", JSON.stringify(c));
      },
      { w, h },
    );
    await page.reload();
    await expect(page.locator(".storage-unit")).toHaveCount(count);
  }
  await page.screenshot({ path: "test-results/storage-122.png" });
});

test("folder hold reveals actions without opening and context menu remains accessible", async ({
  page,
}) => {
  await page.goto("/tests/fixtures/fix3.html");
  const file = page.getByRole("button", { name: "Arquivo.txt", exact: true });
  await file.click();
  await expect(page.locator("#events")).toContainText('"opens":0');
  await file.dblclick();
  await expect(page.locator("#events")).toContainText('"opens":1');
  const cdp = await page.context().newCDPSession(page),
    r = (await file.boundingBox())!;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: r.x + 10, y: r.y + 10 }],
  });
  await page.waitForTimeout(750);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator("#events")).toContainText('"opens":1');
  await page
    .getByRole("button", { name: "Mais opções de Arquivo.txt" })
    .click();
  await expect(page.locator("#events")).toContainText('"menus":1');
});
test("storage carousel rotates a single drive and keeps content within the small card", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/tests/fixtures/fix3.html");
  await page.locator("#storage").evaluate((e) => (e.style.height = "220px"));
  await expect(page.locator(".storage-unit")).toHaveCount(1);
  await expect(page.locator(".storage-unit")).toContainText("D:\\");
  await page.clock.fastForward(10000);
  await expect(page.locator(".storage-unit")).toContainText("C:\\");
  expect(
    await page
      .locator(".storage-summary")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  ).toBe(true);
  await page.screenshot({ path: "test-results/storage-122-small.png" });
});
test("widget half-cell move persists and group exchange shows destinations before release", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    p.buttons = [];
    p.widgets = [
      { id: "large", kind: "spacer", placement: "bottom" },
      { id: "one", kind: "cpu", placement: "bottom" },
      { id: "two", kind: "ram", placement: "bottom" },
    ];
    p.layout = {
      large: { x: 0, y: 0, w: 6, h: 4 },
      one: { x: 8, y: 0, w: 3, h: 3 },
      two: { x: 11, y: 0, w: 3, h: 3 },
    };
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  await page.locator(".panel-tools summary").click();
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const canvas = page.locator(".deck-canvas"),
    item = page.locator('[data-layout-id="large"]');
  const scale = await canvas.evaluate((e) =>
      parseFloat(e.style.getPropertyValue("--canvas-scale")),
    ),
    b = (await item.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    b.x + b.width / 2 + 8 * 60 * scale,
    b.y + b.height / 2,
    { steps: 15 },
  );
  await expect(page.locator(".exchange-preview")).toHaveCount(2);
  await page.mouse.up();
  await page
    .locator(".edit-session-actions")
    .getByRole("button", { name: "Concluir", exact: true })
    .click();
  const layout = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0].layout,
  );
  expect(layout.large.x).toBe(8);
  expect(layout.one.x).toBeLessThan(6);
  expect(layout.two.x).toBeLessThan(6);
});
