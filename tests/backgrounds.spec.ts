import { test, expect } from "@playwright/test";

async function backgroundPixels(page: import("@playwright/test").Page) {
  const shot = await page.screenshot({
    style:
      ".canvas-layout > :not(.ambient-art), .dialog-backdrop { visibility: hidden !important; }",
  });
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 90;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0, 160, 90);
    return Array.from(ctx.getImageData(0, 0, 160, 90).data);
  }, shot.toString("base64"));
}
function changedPixels(a: number[], b: number[]) {
  let changed = 0;
  for (let i = 0; i < a.length; i += 4)
    if (Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c]))) > 8)
      changed++;
  return changed / (a.length / 4);
}

test("CSS backgrounds visibly respond to blur, intensity and every color", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  for (const name of ["Aurora difusa", "Ondas suaves", "Encontro de luzes"]) {
    await openBackground(page);
    await page.getByRole("button", { name, exact: true }).click();
    await page
      .getByRole("button", { name: "Rosa boreal", exact: true })
      .click();
    await page
      .getByRole("slider", { name: "Desfoque do fundo", exact: true })
      .fill("0");
    await page
      .getByRole("slider", { name: "Intensidade das luzes", exact: true })
      .fill("100");
    await page.getByRole("button", { name: "Aplicar configurações" }).click();
    const sharp = await backgroundPixels(page);
    await openBackground(page);
    await page
      .getByRole("slider", { name: "Desfoque do fundo", exact: true })
      .fill("60");
    await page.getByRole("button", { name: "Aplicar configurações" }).click();
    expect(
      changedPixels(sharp, await backgroundPixels(page)),
      `${name}: visible blur`,
    ).toBeGreaterThan(0.06);
    await openBackground(page);
    await page
      .getByRole("slider", { name: "Intensidade das luzes", exact: true })
      .fill("0");
    await page.getByRole("button", { name: "Aplicar configurações" }).click();
    const dark = await backgroundPixels(page);
    expect(changedPixels(sharp, dark), `${name}: intensity`).toBeGreaterThan(
      0.25,
    );
    await expect(page.locator(".ambient-art")).toHaveCSS("opacity", "1");
    for (const label of [
      "Cor do fundo",
      "Cor secundária do fundo",
      "Cor de luz do fundo",
    ]) {
      await openBackground(page);
      await page
        .getByRole("slider", { name: "Intensidade das luzes", exact: true })
        .fill("100");
      await page
        .getByRole("slider", { name: "Desfoque do fundo", exact: true })
        .fill("0");
      await page.getByLabel(label, { exact: true }).fill("#00ff88");
      await page.getByRole("button", { name: "Aplicar configurações" }).click();
      expect(
        changedPixels(sharp, await backgroundPixels(page)),
        `${name}: ${label}`,
      ).toBeGreaterThan(0.02);
      await openBackground(page);
      await page
        .getByRole("button", { name: "Rosa boreal", exact: true })
        .click();
      await page.getByRole("button", { name: "Aplicar configurações" }).click();
    }
  }
});

test("choosing a CSS model replaces a covering wallpaper and cancel restores it", async ({
  page,
}) => {
  await page.goto("/");
  await openBackground(page);
  await page
    .locator('.background-image-settings input[type="file"]')
    .setInputFiles("public/landscapes/day.png");
  await expect(page.getByAltText("Fundo escolhido")).toBeVisible();
  await page.getByRole("button", { name: "Aplicar configurações" }).click();
  await openBackground(page);
  await page.getByRole("button", { name: "Ondas suaves", exact: true }).click();
  await expect(page.getByAltText("Fundo escolhido")).toHaveCount(0);
  await expect(page.locator(".ambient-wallpaper")).toHaveCSS(
    "background-image",
    "none",
  );
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator(".ambient-wallpaper")).not.toHaveCSS(
    "background-image",
    "none",
  );
});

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
  await field.fill(
    "background: linear-gradient(90deg, var(--art-primary), var(--art-secondary), var(--art-highlight));",
  );
  await page
    .getByLabel("Cor secundária do fundo", { exact: true })
    .fill("#123456");
  await expect(page.locator(".ambient-art")).toHaveCSS(
    "background-image",
    /rgb\(18, 52, 86\)/,
  );
  await field.fill(
    "background: conic-gradient(from 30deg, #6d35cb, #da2768, #6d35cb); background-size: 120% 120%;",
  );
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
