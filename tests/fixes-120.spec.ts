import { test, expect } from "./fixtures";
import { selectValue } from "./select-helper";

test("tab sliders keep settings visible during the gesture", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  await page.getByText("Personalizar lingueta", { exact: true }).click();
  const slider = page.getByLabel("Tamanho da lingueta");
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.locator(".settings-dialog")).not.toHaveClass(
    /range-adjusting/,
  );
  await page.mouse.up();
  await expect(page.locator(".motion-tab-preview")).toBeVisible();
});

test("window motion settings persist and disabled effects skip snapshots", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  await page.getByLabel("Duração da animação (ms)").fill("650");
  await page.getByLabel("Animar ao restaurar/abrir", { exact: true }).uncheck();
  await selectValue(
    page.getByRole("combobox", { name: "Movimento da interface" }),
    "off",
  );
  await page
    .getByRole("button", { name: "Aplicar configurações", exact: true })
    .click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await expect(page.locator(".genie-layer")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Tela e inicialização", exact: true })
    .click();
  await expect(page.getByLabel("Duração da animação (ms)")).toHaveValue("650");
  await expect(
    page.getByLabel("Animar ao restaurar/abrir", { exact: true }),
  ).not.toBeChecked();
  await page.getByText("Personalizar lingueta", { exact: true }).click();
  await page.locator(".settings-body").evaluate((e) => (e.scrollTop = 0));
  await page
    .locator(".settings-dialog")
    .screenshot({ path: "test-results/system-120-fix.png" });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Genie produces a funnel and releases snapshot/focus after closing", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.getByRole("button", {
    name: "Configurações",
    exact: true,
  });
  await trigger.focus();
  await trigger.evaluate((b: HTMLButtonElement) => b.click());
  await expect(page.locator(".genie-layer")).toHaveCount(1);
  await page.evaluate(() => {
    document.querySelectorAll(".genie-strip").forEach((s) =>
      s.getAnimations().forEach((a) => {
        a.pause();
        a.currentTime = 225;
      }),
    );
  });
  await page.screenshot({ path: "test-results/genie-overlay-midpoint.png" });
  await expect(page.locator(".genie-layer")).toHaveCount(0, { timeout: 2000 });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator(".genie-layer")).toHaveCount(0, { timeout: 2000 });
});
