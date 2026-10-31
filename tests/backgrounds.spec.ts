import { test, expect } from "@playwright/test";

async function openBackground(page: import("@playwright/test").Page) {
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
}
test("classic palettes remain, new colors preview, cancel and persist independently", async ({
  page,
}) => {
  await page.goto("/");
  await openBackground(page);
  await expect(page.locator(".theme-presets button")).toHaveCount(7);
  await page
    .getByRole("button", { name: "Aurora difusa", exact: true })
    .click();
  await page.getByRole("button", { name: "Rosa boreal", exact: true }).click();
  await page
    .getByLabel("Cor secundária do fundo", { exact: true })
    .fill("#3424cc");
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-background",
    "aurora",
  );
  await expect(page.locator(".ambient-art")).toHaveCSS(
    "--art-secondary",
    "#3424cc",
  );
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-background",
    "classic",
  );
  await openBackground(page);
  await page.getByRole("button", { name: "Ondas suaves", exact: true }).click();
  await page.getByLabel("Cor de luz do fundo", { exact: true }).fill("#fc729b");
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await page.reload();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-background",
    "flow",
  );
  await expect(page.locator(".ambient-art")).toHaveCSS(
    "--art-highlight",
    "#fc729b",
  );
});
test("custom CSS accepts gradients, stays scoped and rejects invalid properties", async ({
  page,
}) => {
  await page.goto("/");
  await openBackground(page);
  await page.getByText("CSS personalizado", { exact: true }).click();
  const field = page.getByRole("textbox", {
    name: "CSS do fundo",
    exact: true,
  });
  const apply = page.getByRole("button", { name: "Aplicar configurações" });
  for (const bad of [
    "color: red;",
    "background: potato;",
    "background: url(https://example.com/x.png)",
    "body { background: red; } button { display:none }",
  ]) {
    await field.fill(bad);
    await expect(apply).toBeDisabled();
    await expect(field).toHaveAttribute("aria-invalid", "true");
  }
  for (const css of [
    "linear-gradient(90deg, #ff0050, #1020aa)",
    "background: radial-gradient(circle at 20% 70%, #e32676, #201252);",
    ".fundo { background: conic-gradient(from 30deg, #6d35cb, #da2768, #6d35cb); background-size: 120% 120%; }",
  ]) {
    await field.fill(css);
    await expect(apply).toBeEnabled();
    await expect(page.locator(".desktop-root")).toHaveAttribute(
      "data-background",
      "custom",
    );
    await expect(page.locator(".ambient-art")).not.toHaveCSS(
      "background-image",
      "none",
    );
  }
  await apply.click();
  await page.reload();
  await expect(page.locator(".ambient-art")).toHaveCSS(
    "background-size",
    "120% 120%",
  );
  await openBackground(page);
  await expect(field).toHaveValue(/conic-gradient/);
  await page.getByRole("button", { name: "Limpar CSS" }).click();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-background",
    "classic",
  );
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-background",
    "custom",
  );
});
test("background previews remain usable at desktop sizes", async ({ page }) => {
  await page.goto("/");
  for (const width of [1440, 1920]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 1080 });
    await openBackground(page);
    await page
      .getByRole("button", { name: "Aurora difusa", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Rosa boreal", exact: true })
      .click();
    await page
      .getByRole("slider", { name: "Desfoque do fundo", exact: true })
      .fill("14");
    await page
      .getByRole("dialog")
      .screenshot({ path: `test-results/background-settings-${width}.png` });
    await page.getByRole("button", { name: "Aplicar configurações" }).click();
    await page.screenshot({
      path: `test-results/background-aurora-${width}.png`,
    });
  }
  for (const [name, id] of [
    ["Ondas suaves", "flow"],
    ["Encontro de luzes", "halo"],
  ]) {
    await openBackground(page);
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("button", { name: "Aplicar configurações" }).click();
    await page.screenshot({ path: `test-results/background-${id}-1920.png` });
  }
});
