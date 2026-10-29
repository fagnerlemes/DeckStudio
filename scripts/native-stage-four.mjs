import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const directory = path.join(
  root,
  "test-results",
  `stage-four-native-${Date.now()}`,
);
const data = path.join(directory, "data"),
  backupPath = path.join(directory, "panel.deckstudio.json");
await fs.mkdir(data, { recursive: true });
const report = {
  passed: false,
  version: "1.1.0-alpha.4",
  checks: [],
  directory,
};
let child, browser, page;
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
const load = async () => (await invoke("load_config")).config;
const click = (name) =>
  page.getByRole("button", { name, exact: true }).evaluate((el) => el.click());
const range = async (name, value) => {
  await page.getByRole("slider", { name, exact: true }).fill(String(value));
};
async function capture(name) {
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const png = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(
    path.join(directory, name),
    Buffer.from(png.data, "base64"),
  );
  await cdp.detach();
}
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      DECK_STUDIO_TEST_BACKUP_PATH: backupPath,
      WEBVIEW2_USER_DATA_FOLDER: path.join(directory, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9455",
    },
  });
  for (let i = 0; i < 80; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9455", {
        timeout: 700,
      });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  if (!browser) throw Error("Native preview unavailable");
  await expect
    .poll(() => {
      page = browser
        .contexts()[0]
        .pages()
        .find((p) => p.url().includes("tauri.localhost"));
      return !!page;
    })
    .toBe(true);
  page.setDefaultTimeout(15000);
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  expect(path.resolve((await invoke("load_config")).dataDir)).toBe(data);
  report.viewport = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
    scale: devicePixelRatio,
  }));
  const initial = await load();
  expect(initial.schemaVersion).toBe(10);
  await click("Configurações");
  await page
    .getByRole("button", { name: /Dark Minimal/ })
    .evaluate((el) => el.click());
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-theme",
    "minimal",
  );
  expect((await load()).appearance).toEqual(initial.appearance);
  await click("Cancelar");
  await expect(page.locator(".desktop-root")).toHaveAttribute(
    "data-theme",
    "liquid",
  );
  report.checks.push(
    "Theme preview changes the rendered Windows interface without persisting; cancel restores Liquid Glass.",
  );

  await click("Configurações");
  await range("Opacidade do vidro", 26);
  await range("Desfoque do vidro", 12);
  await page
    .getByLabel("Escolher imagem de fundo")
    .setInputFiles(path.join(root, "public/landscapes/day.png"));
  await expect(page.getByAltText("Fundo escolhido")).toBeVisible();
  await capture("settings.png");
  await click("Aplicar configurações");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const saved = await load();
  expect(saved.appearance.surface).toMatchObject({ opacity: 26, blur: 12 });
  expect(saved.appearance.backgroundImage).toMatch(/^data:image\/webp;base64,/);
  await click("Opções de CPU");
  await click("Personalizar aparência");
  await range("Desfoque do vidro", 0);
  await range("Opacidade do vidro", 40);
  await page.getByLabel("Cor do widget", { exact: true }).fill("#ff9955");
  await click("Aplicar aparência");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const personalized = await load();
  expect(
    personalized.profiles[0].pages[0].widgets.find((w) => w.kind === "cpu")
      .surface,
  ).toEqual({ blur: 0, opacity: 40, color: "#ff9955" });
  expect(personalized.profiles[0].pages[0].layout).toEqual(
    initial.profiles[0].pages[0].layout,
  );
  expect(await invoke("export_backup")).toBe(backupPath);
  const backup = await invoke("read_backup");
  expect(backup.config.appearance).toEqual(personalized.appearance);
  expect(backup.config.profiles).toEqual(personalized.profiles);
  await invoke("save_config", {
    config: { ...personalized, appearance: initial.appearance },
  });
  await invoke("restore_backup", { backup });
  await page.reload();
  await expect(
    page.getByRole("article", { name: "CPU", exact: true }),
  ).toHaveCSS("backdrop-filter", "blur(0px) saturate(1.35)");
  expect((await load()).appearance.backgroundImage).toBe(
    saved.appearance.backgroundImage,
  );
  report.checks.push(
    "Global/local material and wallpaper pass real native validation, save/reload and export/read/restore backup; layout stays identical.",
  );

  // Clear test overrides and wallpaper only in the isolated data, then capture the three real themes.
  for (const theme of ["liquid", "minimal", "neon"]) {
    const config = {
      ...initial,
      appearance: {
        ...initial.appearance,
        theme,
        surface: {},
        backgroundImage: null,
      },
    };
    await invoke("save_config", { config });
    await page.reload();
    await expect(page.locator(".desktop-root")).toHaveAttribute(
      "data-theme",
      theme,
    );
    // Let the first native sampling cycle and local landscape images finish.
    // These screenshots document appearance, not a separate sensor validation.
    await page.waitForTimeout(5500);
    await capture(`${theme}.png`);
  }
  report.checks.push(
    "Captured three real WebView2 themes using the same layout. No official installation or user data changed.",
  );
  report.passed = true;
} catch (error) {
  report.error = String(error);
  if (page) await capture("failure.png").catch(() => {});
  throw error;
} finally {
  await fs.writeFile(
    path.join(directory, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  await browser?.close();
  if (child && child.exitCode === null) child.kill();
}
