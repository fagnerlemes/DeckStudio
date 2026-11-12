import { test, expect } from "@playwright/test";
test.use({ hasTouch: true });
test("mouse selects once, opens twice; touch and keyboard open once; held touch only opens menu", async ({
  page,
}) => {
  await page.goto("/tests/fixtures/fix3.html");
  const file = page.getByRole("button", { name: "Arquivo.txt" }),
    events = page.locator("#events");
  await file.click();
  await expect(events).toContainText('"opens":0');
  await expect(events).toContainText('"selected":true');
  await file.dblclick();
  await expect(events).toContainText('"opens":1');
  await file.tap();
  await expect(events).toContainText('"opens":2');
  await file.focus();
  await page.keyboard.press("Enter");
  await expect(events).toContainText('"opens":3');
  await file.click({ button: "right" });
  await expect(events).toContainText('"menus":1');
  const cdp = await page.context().newCDPSession(page),
    rect = (await file.boundingBox())!;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: rect.x + 30, y: rect.y + 10 }],
  });
  await page.waitForTimeout(2100);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(events).toContainText('"menus":2');
  await expect(events).toContainText('"opens":3');
});
test("native drag gesture does not open a selected file", async ({ page }) => {
  await page.goto("/tests/fixtures/fix3.html");
  const file = page.getByRole("button", { name: "Arquivo.txt" });
  const r = (await file.boundingBox())!;
  await page.mouse.move(r.x + 10, r.y + 10);
  await page.mouse.down();
  await page.mouse.move(r.x + 40, r.y + 10);
  await page.mouse.up();
  await expect(page.locator("#events")).toContainText('"drags":1');
  await expect(page.locator("#events")).toContainText('"opens":0');
});
test("storage reveals more independent drives as width or height grows and selection persists", async ({
  page,
}) => {
  await page.goto("/tests/fixtures/fix3.html");
  const units = page.locator(".storage-unit");
  await expect(units).toHaveCount(1);
  await expect(units.first()).toContainText("D:\\");
  await page.locator("#storage").evaluate((e) => (e.style.width = "720px"));
  await expect(units).toHaveCount(3);
  await page.locator("#storage").evaluate((e) => {
    e.style.width = "250px";
    e.style.height = "530px";
  });
  await expect(units).toHaveCount(3);
  for (const item of await units.all()) {
    await expect
      .poll(() =>
        item.evaluate(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 &&
            e.scrollHeight <= e.clientHeight + 1,
        ),
      )
      .toBe(true);
  }
  await page.screenshot({ path: "test-results/storage-fix3.png" });
  await page.getByRole("checkbox", { name: "E:\\ USB", exact: true }).uncheck();
  await expect(units).toHaveCount(2);
  await expect(page.locator("#saved")).toContainText(
    '"drives":["D:\\\\","C:\\\\"]',
  );
  await page.getByRole("checkbox", { name: /Automático/ }).check();
  await expect(units).toHaveCount(1);
  await expect(units).toContainText("C:\\");
});
test("legacy full effects cannot animate dialogs; removed settings and classic cards are absent", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    c.lifecycle.motion = {
      level: "full",
      speed: 100,
      tabSize: 100,
      tabPosition: 50,
      tabOpacity: 95,
      durationMs: 2000,
      animateRestore: true,
      overlays: true,
    };
    c.collapseAnimation = true;
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  const settings = page.getByRole("button", {
    name: "Configurações",
    exact: true,
  });
  await settings.click();
  expect(
    await page
      .locator("dialog")
      .evaluate((e) => getComputedStyle(e).animationName),
  ).toBe("none");
  await expect(page.locator(".genie-layer")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  await expect(
    page.getByText("Animar ao recolher e restaurar o Deck"),
  ).toHaveCount(0);
  await expect(page.getByLabel("Duração da animação (ms)")).toHaveCount(0);
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  await expect(page.locator(".compact-background-models")).toHaveCount(0);
  await expect(
    page.getByText("Imagem de fundo", { exact: true }),
  ).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(settings).toBeFocused();
});
