import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  dir = path.join(root, "test-results", `native-games-${Date.now()}`),
  data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
let child,
  fixture,
  browser,
  page,
  isolated = false;
const report = { dir, passed: false, readings: [] };
const invoke = (cmd, args = {}) =>
  page.evaluate(
    ({ cmd, args }) => window.__TAURI_INTERNALS__.invoke(cmd, args),
    { cmd, args },
  );
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9492",
    },
  });
  for (let i = 0; i < 100; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9492", {
        timeout: 500,
      });
      page = browser
        .contexts()[0]
        .pages()
        .find(
          (p) =>
            p.url().includes("localhost") && !p.url().includes("return-tab"),
        );
      if (page) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!page) throw Error("Missing isolated window");
  await expect(page.locator(".deck-canvas")).toBeVisible({ timeout: 20000 });
  expect(path.resolve((await invoke("load_config")).dataDir)).toBe(data);
  isolated = true;
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page.getByRole("button", { name: /Jogos FPS e latência/ }).click();
  await page
    .getByRole("button", { name: "Ativar monitoramento", exact: true })
    .click();
  await expect
    .poll(
      async () => {
        const s = await invoke("games_snapshot");
        if (s.phase === "error") throw Error(s.error);
        return s.phase;
      },
      { timeout: 90000 },
    )
    .toBe("running");
  fixture = spawn(path.join(root, "test-results/DeckGameFixture.exe"), [], {
    windowsHide: false,
    stdio: "ignore",
  });
  await expect
    .poll(
      async () => {
        const s = await invoke("games_snapshot");
        report.readings.push(s);
        return s.readings.some(
          (r) => /DeckGameFixture/i.test(r.name) && r.fps > 1,
        );
      },
      { timeout: 20000 },
    )
    .toBe(true);
  const s = await invoke("games_snapshot");
  report.sample = s.readings.find((r) => /DeckGameFixture/i.test(r.name));
  const selector = page.getByRole("combobox", { name: "Jogo monitorado" });
  await selector.click();
  await page.getByRole("option", { name: report.sample.name, exact: true }).click();
  await expect(page.locator(".games-current")).toHaveText(report.sample.name);
  await expect(page.locator(".games-values strong").first()).toHaveText(/^\d+$/);
  await expect(page.locator(".games-values strong").nth(1)).toHaveText(/^\d+\.\d ms$/);
  expect((await invoke("load_config")).config.profiles.flatMap(p=>p.pages).flatMap(p=>p.widgets).find(w=>w.kind==="games").source).toBe(report.sample.name);
  await page.screenshot({ path: path.join(dir, "games.png") });
  await invoke("games_stop");
  await expect
    .poll(async () => (await invoke("games_snapshot")).phase)
    .toBe("stopped");
  expect((await invoke("games_snapshot")).readings).toHaveLength(0);
  report.passed = true;
} catch (e) {
  report.error = String(e.stack || e);
  report.fixtureExit = fixture?.exitCode;
  report.diagnostics = await invoke("games_diagnostics").catch(String);
  process.exitCode = 1;
} finally {
  if (isolated) {
    await invoke("games_stop").catch(() => {});
    await invoke("close_panel", { behavior: "exit" }).catch(() => {});
  }
  await browser?.close().catch(() => {});
  if (isolated && child?.exitCode === null) child.kill();
  if (fixture?.exitCode === null) fixture.kill();
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
