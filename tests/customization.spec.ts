import { selectValue } from "./select-helper";
import { test, expect } from "./fixtures";
test("free position persists, presets save and clock follows day/night without geometry changes", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-26T10:00:00") });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Adicionar botão", exact: true })
    .first()
    .click();
  await selectValue(page.getByLabel("Tipo de ação"), "url");
  await page.getByLabel("Endereço do site").fill("https://example.org");
  await page.getByLabel("Nome do botão").fill("Um atalho com nome comprido");
  await page.getByRole("button", { name: "Salvar botão" }).click();
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Relógio, calendário e clima/ })
    .click();
  await expect(page.locator(".clock-face")).toHaveClass(/day/);
  const clockBox = await page.locator(".clock-face").boundingBox();
  await page.clock.setFixedTime(new Date("2026-10-26T22:00:00"));
  await page.clock.runFor(10000);
  await expect(page.locator(".clock-face")).toHaveClass(/night/);
  expect(await page.locator(".clock-face").boundingBox()).toEqual(clockBox);
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const tile = page.locator(".deck-tile"),
    r = (await tile.boundingBox())!,
    frame = (await page.locator(".canvas-frame").boundingBox())!;
  const cell = frame.width / 24;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    r.x + r.width / 2 + cell * 8,
    r.y + r.height / 2 + cell * 3,
    { steps: 12 },
  );
  await page.mouse.up();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
            .pages[0].layout,
      ),
    )
    .toMatchObject({
      [(await tile.locator("..").getAttribute("data-layout-id")) as string]: {
        x: 8,
        y: 7,
        w: 3,
        h: 3,
      },
    });
  const moved = await tile.boundingBox();
  await page.reload();
  await expect
    .poll(async () => Math.round((await tile.boundingBox())!.x))
    .toBe(Math.round(moved!.x));
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  await expect(page.locator(".theme-preset")).toHaveCount(11);
  await page
    .getByRole("button", { name: "Aurora violeta", exact: true })
    .click();
  await page.getByRole("slider", { name: "Intensidade das luzes" }).fill("95");
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await page.reload();
  await expect
    .poll(() =>
      page
        .locator(".desktop-root")
        .evaluate((el) => getComputedStyle(el).getPropertyValue("--ambient")),
    )
    .toBe("#8b36ed");
  await page.screenshot({ path: "test-results/free-layout-purple-night.png" });
});
