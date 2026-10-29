// Browser evidence only; uses a fresh profile, never installed app data.
import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
const dir = "test-results/glass-050";
await fs.mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
const report = { passed: false, viewports: [], checks: [] };
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  });
  await page.clock.install({ time: new Date("2026-10-27T21:50:00-03:00") });
  await page.goto("http://127.0.0.1:1420");
  await expect(page.locator(".widget-card")).toHaveCount(9);
  await page.screenshot({ path: `${dir}/${process.argv[2] || "panel"}.png` });
  if (process.argv[2] === "before") process.exitCode = 0;
  else {
    const geometry = () =>
      page
        .locator(".canvas-item")
        .evaluateAll((els) => els.map((e) => e.getAttribute("style")));
    const positions = await geometry();
    for (const [width, height] of [
      [1280, 720],
      [1600, 900],
      [1920, 1080],
      [2560, 1440],
      [3840, 2160],
    ]) {
      await page.setViewportSize({ width, height });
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
      expect(await geometry()).toEqual(positions);
      for (const el of await page.locator(".deck-tile, .widget-card").all()) {
        const r = await el.boundingBox();
        expect(r.y + r.height).toBeLessThan(height);
      }
      await page.screenshot({ path: `${dir}/panel-${width}.png` });
      report.viewports.push({ width, height, scroll: false });
    }
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.getByRole("button", { name: "Organizar", exact: true }).click();
    expect(await geometry()).toEqual(positions);
    await page.getByRole("button", { name: "Concluir", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Nova tarefa" })
      .fill("Conferir novo vidro");
    await page.getByRole("textbox", { name: "Nova tarefa" }).press("Enter");
    await expect(
      page.getByText("Conferir novo vidro", { exact: true }),
    ).toBeVisible();
    await page.locator(".task-row input").first().check();
    await page.getByRole("button", { name: "Próximo mês" }).click();
    await expect(page.locator(".calendar-month")).toContainText("novembro");
    await page.getByRole("button", { name: "Mês anterior" }).click();
    await page
      .getByRole("button", { name: "Opções de música", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Opções do navegador", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    report.checks.push(
      "Glass decorations preserve calendar, task, music and browser interaction; Organizar does not change geometry.",
    );
    await page.locator(".deck-tile").first().click({ button: "right" });
    await page
      .getByRole("menuitem", { name: "Editar botão", exact: true })
      .click();
    await expect(page.locator(".preview-tile")).toBeVisible();
    await page
      .locator(".preview-tile")
      .screenshot({ path: `${dir}/button.png` });
    await page.screenshot({ path: `${dir}/editor.png` });
    await page.keyboard.press("Escape");
    for (const theme of [
      "Azul elétrico",
      "Aurora violeta",
      "Oceano",
      "Esmeralda",
      "Rosa boreal",
      "Âmbar",
      "Grafite",
    ]) {
      await page
        .getByRole("button", { name: "Configurações", exact: true })
        .click();
      await page.getByRole("button", { name: theme, exact: true }).click();
      await page.getByRole("button", { name: "Aplicar configurações" }).click();
      await page.screenshot({ path: `${dir}/theme-${theme}.png` });
    }
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Azul elétrico", exact: true })
      .click();
    await page.screenshot({ path: `${dir}/settings.png` });
    await page.getByRole("slider", { name: "Desfoque do fundo" }).fill("0");
    await page.getByRole("slider", { name: "Intensidade das luzes" }).fill("0");
    await page.getByRole("button", { name: "Aplicar configurações" }).click();
    await page.reload();
    expect(
      await page
        .locator(".canvas-layout")
        .evaluate((e) => getComputedStyle(e, "::before").opacity),
    ).toBe("0");
    expect(
      await page
        .locator(".canvas-layout")
        .evaluate((e) => getComputedStyle(e, "::before").filter),
    ).toBe("blur(0px)");
    await page.screenshot({ path: `${dir}/lights-off.png` });
    await page
      .getByRole("button", { name: "Configurações", exact: true })
      .click();
    await page.getByRole("slider", { name: "Desfoque do fundo" }).fill("60");
    await page
      .getByRole("slider", { name: "Intensidade das luzes" })
      .fill("100");
    await page.getByRole("button", { name: "Aplicar configurações" }).click();
    await page.reload();
    expect(
      await page
        .locator(".canvas-layout")
        .evaluate((e) => getComputedStyle(e, "::before").filter),
    ).toBe("blur(60px)");
    await page.screenshot({ path: `${dir}/maximum-light-blur.png` });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const tile = page.locator(".deck-tile").first();
    await tile.focus();
    expect(await tile.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe(
      "solid",
    );
    await tile.hover();
    await page.mouse.down();
    expect(await tile.evaluate((e) => getComputedStyle(e).transform)).toBe(
      "none",
    );
    await page.mouse.move(1, 1);
    await page.mouse.up();
    report.checks.push(
      "Seven themes, persisted light/blur extremes, shared editor preview, keyboard focus and reduced motion verified.",
    );
    await page.reload();
    const surface = page.locator('.widget-cpu');
    await surface.locator(':scope > *').evaluateAll(els=>els.forEach(el=>el.style.visibility='hidden'));
    for(const [name,color] of [['red','#ff0000'],['blue','#0000ff']]) {
      await page.locator('.deck-canvas').evaluate((el,color)=>el.style.background=color,color);
      await surface.screenshot({path:dir+'/transparency-'+name+'.png'});
    }
    report.checks.push('Two isolated backdrop colors captured through the same unchanged glass surface for pixel comparison.');
    report.passed = true;
  }
} finally {
  await browser.close();
  await fs.writeFile(`${dir}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
