import { test, expect } from "./fixtures";
import { selectValue } from "./select-helper";

test("shader presets render, custom errors preserve the previous effect, cancel and save work", async ({
  page,
}) => {
  await page.goto("/");
  const open = async () => {
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    await page.getByRole("button", { name: "Fundo", exact: true }).click();
  };
  await open();
  for (const name of ["Aurora", "Ondas líquidas", "Iridescente", "Névoa"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const canvas = page.locator(".shader-live-preview canvas");
    await expect(canvas).toBeVisible();
    expect(
      await canvas.evaluate((c) => {
        const gl = (c as HTMLCanvasElement).getContext("webgl")!;
        return gl && !gl.isContextLost() && gl.getError() === 0;
      }),
    ).toBe(true);
  }
  await page.getByText("Shader GLSL personalizado", { exact: true }).click();
  await page
    .getByLabel("Código GLSL")
    .fill("vec3 deckColor(vec2 uv,float time){ invalid; }");
  await page.getByRole("button", { name: "Testar shader no painel" }).click();
  await expect(page.locator(".shader-settings [role=alert]")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Névoa", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Carregar exemplo", exact: true })
    .click();
  await page.getByRole("button", { name: "Testar shader no painel" }).click();
  await expect(page.locator(".shader-settings [role=alert]")).toHaveCount(0);
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.locator(".shader-background")).toHaveCount(0);
  await open();
  await page.getByRole("button", { name: "Iridescente", exact: true }).click();
  await page
    .locator(".settings-dialog")
    .screenshot({ path: "test-results/shaders-120.png" });
  await page
    .getByRole("button", { name: "Aplicar configurações", exact: true })
    .click();
  await page.reload();
  await expect(page.locator(".shader-background")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("deck-studio-preview")!).profiles[0]
          .appearance.shader.preset,
    ),
  ).toBe("iridescent");
});

test("motion controls save locally and Escape cancels draft", async ({
  page,
}) => {
  await page.goto("/");
  const open = async () => {
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Tela e inicialização", exact: true })
      .click();
  };
  await open();
  await selectValue(
    page.getByRole("combobox", { name: "Movimento da interface" }),
    "full",
  );
  await page.getByText("Personalizar lingueta", { exact: true }).click();
  await page.getByLabel("Tamanho da lingueta").fill("130");
  await page
    .getByRole("button", { name: "Aplicar configurações", exact: true })
    .click();
  await page.reload();
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-motion",
    "full",
  );
  await open();
  await selectValue(
    page.getByRole("combobox", { name: "Movimento da interface" }),
    "off",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-motion",
    "full",
  );
});

test("backup and image groups have compact, separated controls", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Backup e dados", exact: true })
    .click();
  const sections = await page
    .locator(".backup-settings,.sync-settings")
    .evaluateAll((els) =>
      els.map((el) => ({
        bottom: el.getBoundingClientRect().bottom,
        top: el.getBoundingClientRect().top,
        border: getComputedStyle(el).borderBottomWidth,
      })),
    );
  expect(sections[0].border).toBe("0px");
  expect(sections[1].top - sections[0].bottom).toBeLessThan(32);
  await page
    .locator(".settings-dialog")
    .screenshot({ path: "test-results/backup-120.png" });
  await page.getByRole("button", { name: "Fundo", exact: true }).click();
  const group = page.locator(".background-image-settings");
  expect(await group.evaluate((el) => getComputedStyle(el).rowGap)).toBe(
    "14px",
  );
});
