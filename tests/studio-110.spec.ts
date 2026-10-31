import { selectValue } from "./select-helper";
import { test, expect } from "@playwright/test";
import { settledCanvas } from "./layoutChecks";

const stored = (page: import("@playwright/test").Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
        .pages[0],
  );
const fit = async (
  page: import("@playwright/test").Page,
  mode = "reference",
) => {
  await page
    .getByRole("button", { name: "Ajustar espaços", exact: true })
    .click();
  await selectValue(page.getByLabel("Composição do painel"), mode);
  await page.getByRole("button", { name: "Aplicar distribuição" }).click();
};

test("automatic layout has persistent-session undo, preserves later task edits and handles save failure", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  // Reproduce the old screenshot: widgets below a completely unused shortcut row.
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem("deck-studio-preview")!);
    const p = c.profiles[0].pages[0];
    for (const r of Object.values(p.layout) as { y: number }[])
      if (r.y >= 7) r.y += 3;
    localStorage.setItem("deck-studio-preview", JSON.stringify(c));
  });
  await page.reload();
  const before = await stored(page);
  await page
    .getByRole("button", { name: "Ajustar espaços", exact: true })
    .click();
  await expect(
    page.getByRole("img", { name: "Prévia da distribuição dos quadros" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  expect(await stored(page)).toEqual(before);
  await fit(page);
  const after = await stored(page);
  expect(after.layout).not.toEqual(before.layout);
  await fit(page);
  expect((await stored(page)).layout).toEqual(after.layout);
  await expect(
    page.getByText("O painel já está nessa distribuição"),
  ).toBeVisible();
  expect(
    Math.max(
      ...Object.values(
        after.layout as Record<string, { y: number; h: number }>,
      ).map((r) => r.y + r.h),
    ),
  ).toBe(14);
  await page.getByLabel("Nova tarefa").fill("Manter esta tarefa ao desfazer");
  await page.getByLabel("Nova tarefa").press("Enter");
  await page
    .getByRole("button", { name: "Programação 0", exact: true })
    .click();
  await page.getByRole("button", { name: "Design 6", exact: true }).click();
  // A failed write must retain both the current layout and the undo opportunity.
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error("Falha simulada de gravação");
    };
  });
  await page
    .getByRole("button", { name: "Desfazer ajuste", exact: true })
    .click();
  expect((await stored(page)).layout).toEqual(after.layout);
  await expect(
    page.getByRole("button", { name: "Desfazer ajuste", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    delete (Storage.prototype as Partial<Storage>).setItem;
  });
  // Restore the original function from a clean same-origin iframe, without reloading React's undo state.
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    document.body.append(frame);
    Storage.prototype.setItem = (
      frame.contentWindow as Window & typeof globalThis
    ).Storage.prototype.setItem;
    frame.remove();
  });
  await page
    .getByRole("button", { name: "Desfazer ajuste", exact: true })
    .click();
  expect((await stored(page)).layout).toEqual(before.layout);
  await expect(
    page.getByText("Manter esta tarefa ao desfazer", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Desfazer ajuste", exact: true }),
  ).toHaveCount(0);
  await page.reload();
  expect((await stored(page)).layout).toEqual(before.layout);
  await expect(
    page.getByText("Manter esta tarefa ao desfazer", { exact: true }),
  ).toBeVisible();
});

test("reference layouts stay aligned at 16:9 with 6/12 shortcuts and a merged legacy temperature card", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".widget-card")).toHaveCount(10);
  const original = await page.evaluate(() =>
    localStorage.getItem("deck-studio-preview")!,
  );
  for (const scenario of ["six", "twelve", "gpu"]) {
    await page.evaluate(
      ({ original, scenario }) => {
        const c = JSON.parse(original),
          p = c.profiles[0].pages[0];
        if (scenario === "twelve")
          p.buttons.push(
            ...p.buttons.map((b: { id: string }) => ({
              ...b,
              id: b.id + "-copy",
            })),
          );
        if (scenario === "gpu")
          p.widgets.push({
            ...p.widgets[0],
            id: "gpu-temperature",
            kind: "gputemp",
          });
        localStorage.setItem("deck-studio-preview", JSON.stringify(c));
      },
      { original, scenario },
    );
    await page.reload();
    await fit(page);
    await expect(page.locator(".toast")).toHaveCount(0);
    for (const [width, height] of [
      [1280, 720],
      [1672, 941],
      [1920, 1080],
      [2560, 1600],
      [3840, 2160],
    ]) {
      await page.setViewportSize({ width, height });
      await settledCanvas(page);
      await expect
        .poll(() =>
          page
            .locator(".canvas-viewport")
            .evaluate(
              (e) =>
                e.scrollHeight <= e.clientHeight + 1 &&
                e.scrollWidth <= e.clientWidth + 1,
            ),
        )
        .toBe(true);
      const geometry = () =>
        page
          .locator(".canvas-item")
          .evaluateAll((els) =>
            els.map((e) => e.getBoundingClientRect().toJSON()),
          );
      const normal = await geometry();
      normal.forEach((r, i) => {
        expect(r.bottom).toBeLessThan(height);
        normal
          .slice(i + 1)
          .forEach((other) =>
            expect(
              r.x < other.right &&
                r.right > other.x &&
                r.y < other.bottom &&
                r.bottom > other.y,
            ).toBe(false),
          );
      });
      await page
        .getByRole("button", { name: "Organizar", exact: true })
        .click();
      expect(await geometry()).toEqual(normal);
      await page.getByRole("button", { name: "Concluir", exact: true }).click();
      for (const tile of await page.locator(".deck-tile").all()) {
        const r = (await tile.boundingBox())!;
        expect(Math.abs(r.width - r.height)).toBeLessThan(1);
      }
      await page.screenshot({
        path: `test-results/studio-110-${scenario}-${width}.png`,
      });
    }
  }
});
