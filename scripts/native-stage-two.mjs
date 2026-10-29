import { chromium, expect } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd(),
  dir = path.join(root, "test-results", `stage-two-native-${Date.now()}`),
  data = path.join(dir, "data");
await fs.mkdir(data, { recursive: true });
const helper = path.join(dir, "AppWindows.exe");
execFileSync(
  path.join(
    process.env.WINDIR || "C:\\Windows",
    "Microsoft.NET",
    "Framework64",
    "v4.0.30319",
    "csc.exe",
  ),
  [
    "/nologo",
    "/target:winexe",
    `/out:${helper}`,
    "/r:System.Windows.Forms.dll",
    "/r:System.Drawing.dll",
    path.join(root, "tests", "fixtures", "AppWindows.cs"),
  ],
  { windowsHide: true, stdio: "pipe" },
);
const report = { passed: false, checks: [], directory: dir };
let child, browser, page;
const invoke = (command, args = {}) =>
  page.evaluate(
    ({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args),
    { command, args },
  );
const command = async (value) => {
  const ack = helper.replace(/\.exe$/, ".ack");
  await fs.writeFile(ack, "");
  await fs.writeFile(helper.replace(/\.exe$/, ".command"), value);
  await expect
    .poll(() => fs.readFile(ack, "utf8").catch(() => ""), { timeout: 5000 })
    .toBe(value);
};
const owned = async () =>
  (await invoke("application_windows")).filter(
    (w) => w.path.toLowerCase() === helper.toLowerCase(),
  );
const state = async () => (await invoke("applications_snapshot"))[0]?.state;
const execute = (windowToken) =>
  invoke("execute_action", {
    buttonId: "test-app",
    windowToken: windowToken ?? null,
  });
const setMode = async (mode, appId = null) => {
  const config = (await invoke("load_config")).config;
  config.profiles[1].pages[0].buttons[0].application = { mode, appId };
  await invoke("save_config", { config });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Aplicativo de teste", exact: true }),
  ).toBeVisible();
};
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9452",
    },
  });
  for (let n = 0; n < 70; n++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9452", {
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
  await expect(page.locator(".widget-card")).toHaveCount(10, {
    timeout: 20000,
  });
  await expect(page.locator(".monitor-status")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Temperatura da CPU", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Temperatura da GPU", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.locator(".widget-cpu .metric-value").innerText(), {
      timeout: 15000,
    })
    .toMatch(/\d/);
  const loaded = await invoke("load_config");
  expect(path.resolve(loaded.dataDir)).toBe(data);
  await expect
    .poll(async () => (await invoke("hardware_snapshot")).sampledAt, {
      timeout: 30000,
    })
    .toBeGreaterThan(0);
  const hardware = await invoke("hardware_snapshot");
  report.temperatures = {
    cpu: hardware.cpuTemperature,
    gpu: hardware.gpuTemperature,
  };
  if (hardware.gpuTemperature) {
    await expect(
      page.getByRole("button", { name: "Temperatura da GPU", exact: true }),
    ).toHaveText(/\d+\s*°C/, { timeout: 15000 });
  }
  if (hardware.drives.length)
    await expect(page.locator(".storage-summary")).toBeVisible({
      timeout: 15000,
    });
  await page.getByRole("button", { name: "Organizar", exact: true }).click();
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const image = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(
    path.join(dir, "dashboard.png"),
    Buffer.from(image.data, "base64"),
  );
  report.checks.push(
    "Combined CPU/GPU temperature rows and configured monitor visible in native Windows preview; unavailable readings explicit.",
  );
  const config = loaded.config;
  config.activeProfileId = config.profiles[1].id;
  config.profiles[1].pages[0].buttons = [
    {
      id: "test-app",
      name: "Aplicativo de teste",
      kind: "application",
      target: helper,
      icon: "app",
      color: "#4285ff",
      image: null,
      application: { mode: "toggle", appId: null },
    },
  ];
  await invoke("save_config", { config });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Aplicativo de teste", exact: true }),
  ).toBeVisible();
  await expect.poll(state).toBe("closed");
  expect((await execute()).message).toContain("Abrindo");
  const second = await execute();
  expect(second.message).not.toContain("Abrindo aplicativo");
  await expect
    .poll(async () => (await owned()).length, { timeout: 15000 })
    .toBe(1);
  report.checks.push(
    "Closed application launches; immediate duplicate launch is prevented.",
  );
  await new Promise((r) => setTimeout(r, 300)); // Let the possible second-click toggle settle before the independent focus test.
  await command("focus");
  console.log("READY_FOR_NATIVE_FOCUS", dir);
  await expect.poll(state, { timeout: 120000 }).toBe("active");
  report.minimize = await execute();
  await expect.poll(async () => (await owned())[0]?.minimized).toBe(true);
  await expect.poll(state).toBe("minimized");
  report.restore = await execute();
  await expect.poll(async () => (await owned())[0]?.minimized).toBe(false);
  await expect.poll(state).toBe("active");
  await expect(page.locator(".application-indicator")).toHaveClass(
    /app-active/,
  );
  await setMode("activate");
  await execute();
  expect((await owned())[0].minimized).toBe(false);
  report.checks.push(
    "Native foreground tracking: toggle minimizes/restores, activate preserves an already visible window; real indicator follows state.",
  );
  await command("two");
  await expect.poll(async () => (await owned()).length).toBe(2);
  await page
    .getByRole("button", { name: "Aplicativo de teste", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Janelas de Aplicativo de teste",
  });
  await expect(dialog).toBeVisible();
  const beforeFullscreen = (await invoke("display_state")).fullscreen;
  await page.keyboard.press("F11");
  expect((await invoke("display_state")).fullscreen).toBe(beforeFullscreen);
  const stale = (await owned()).find((w) => w.title === "Deck Test Two").token;
  await command("close-two");
  await expect.poll(async () => (await owned()).length).toBe(1);
  await expect(execute(stale)).rejects.toThrow(/fechada/);
  await page
    .getByRole("button", { name: "Fechar janela", exact: true })
    .click();
  await command("two");
  await expect.poll(async () => (await owned()).length).toBe(2);
  await page
    .getByRole("button", { name: "Aplicativo de teste", exact: true })
    .click();
  await dialog.getByRole("button", { name: /Deck Test Two/ }).click();
  await expect(dialog).toHaveCount(0);
  report.checks.push(
    "Multiple windows require explicit choice; a closed/stale window token is rejected instead of executing another action.",
  );
  await command("pwa");
  await expect.poll(async () => (await owned()).length).toBe(4);
  const bound = (await owned()).find(
    (w) => w.appId === "DeckStudio.Test.Web.One",
  );
  expect(bound).toBeTruthy();
  await setMode("activate", bound.appId);
  expect((await execute()).windows).toHaveLength(0);
  expect((await invoke("applications_snapshot"))[0].count).toBe(1);
  await expect(
    execute(
      (await owned()).find((w) => w.appId === "DeckStudio.Test.Web.Two").token,
    ),
  ).rejects.toThrow(/fechada/);
  report.checks.push(
    "Exact explicit AppUserModelID distinguishes two web-style windows hosted by the same executable; a mismatched window is refused.",
  );
  await setMode("activate");
  await command("hide");
  await expect.poll(async () => (await owned()).length).toBe(0);
  await expect.poll(state).toBe("background");
  await expect(execute()).rejects.toThrow(/bandeja/);
  report.checks.push(
    "Running process without a usable window reports background state; no duplicate spawn or fake restoration.",
  );
  await command("exit");
  await expect.poll(state, { timeout: 10000 }).toBe("closed");
  await setMode("launch");
  expect((await execute()).message).toContain("Abrindo");
  await expect.poll(async () => (await owned()).length).toBe(1);
  const saved = (await invoke("load_config")).config;
  expect(saved.profiles[1].pages[0].buttons[0].application.mode).toBe("launch");
  report.checks.push(
    "Legacy always-execute mode remains available and persisted.",
  );
  report.passed = true;
} catch (error) {
  report.error = String(error);
  throw error;
} finally {
  await command("exit").catch(() => {});
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  await browser?.close();
  if (child && child.exitCode === null) child.kill();
}
