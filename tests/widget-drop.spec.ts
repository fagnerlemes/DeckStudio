import { test, expect } from "@playwright/test";

test("drag compacts tasks, previews exact bounds, supports cancel/undo and persists", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".profile-row.selected")).toBeVisible();
  await page.evaluate(async () => {
    const modelPath = "/src/model.ts";
    const { newWidget } = await import(modelPath);
    const config = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = config.profiles[0].pages[0];
    p.buttons = [];
    p.widgets = ["tasks", "cpu", "gpu", "ram"].map((kind) => ({
      ...newWidget(kind),
      id: kind,
    }));
    p.layout = {
      tasks: { x: 9, y: 4, w: 8, h: 4 },
      cpu: { x: 0, y: 0, w: 6, h: 13 },
      gpu: { x: 9, y: 0, w: 15, h: 4 },
      ram: { x: 6, y: 4, w: 3, h: 9 },
    };
    p.locked = [];
    localStorage.setItem("deck-studio-preview", JSON.stringify(config));
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const task = page.getByRole("button", {
    name: "Organizar Tarefas",
    exact: true,
  });
  const original = (await task.boundingBox())!;
  const canvas = (await page.locator(".deck-canvas").boundingBox())!;
  const unit = canvas.width / 24;
  const start = async () => {
    await page.mouse.move(
      original.x + original.width / 2,
      original.y + original.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(canvas.x + 7.5 * unit, canvas.y + 1.5 * unit, {
      steps: 8,
    });
  };
  await start();
  const preview = page.locator(".drop-preview");
  await expect(preview).toHaveText("Soltar · 3 × 4");
  const expected = (await preview.boundingBox())!;
  expect(expected.width).toBeLessThan(original.width / 2);
  await page.screenshot({ path: "test-results/widget-fit-preview.png" });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(preview).toHaveCount(0);
  await expect
    .poll(async () => (await task.boundingBox())!.width)
    .toBe(original.width);
  await start();
  await page.mouse.up();
  await expect
    .poll(async () => (await task.boundingBox())!.width)
    .toBe(expected.width);
  await expect
    .poll(async () => (await task.boundingBox())!.width)
    .toBeLessThan(original.width / 2);
  await page
    .getByRole("button", { name: "Desfazer edição", exact: true })
    .click();
  await expect
    .poll(async () => (await task.boundingBox())!.width)
    .toBe(original.width);
  await start();
  await page.mouse.up();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".widget-tasks")).toBeVisible();
  const saved = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0],
  );
  expect(saved.layout.tasks).toEqual({ x: 6, y: 0, w: 3, h: 4 });
  expect(saved.layout.cpu).toEqual({ x: 0, y: 0, w: 6, h: 13 });
  await page.screenshot({ path: "test-results/widget-fit-saved.png" });
});
