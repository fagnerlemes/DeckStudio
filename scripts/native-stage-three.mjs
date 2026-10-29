import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const directory = path.join(
  root,
  "test-results",
  `stage-three-native-${Date.now()}`,
);
const data = path.join(directory, "data");
await fs.mkdir(data, { recursive: true });
const report = {
  passed: false,
  version: "1.1.0-alpha.3",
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
// WebView2 drops remote pointer commands after parent reload on this runtime.
// Edge tests cover actual pointer/keyboard dispatch; here invoke the rendered
// controls to exercise their real IPC, files, and Windows close lifecycle.
const click = (name) =>
  page.getByRole("button", { name, exact: true }).evaluate((el) => el.click());
const key = (key, modifiers = {}) =>
  page.evaluate(
    ({ key, modifiers }) => {
      document.activeElement.dispatchEvent(
        new KeyboardEvent("keydown", {
          key,
          ...modifiers,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    { key, modifiers },
  );
const lock = () =>
  page.getByLabel("Bloquear posição e tamanho").evaluate((el) => {
    if (!el.checked) el.click();
  });
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      WEBVIEW2_USER_DATA_FOLDER: path.join(directory, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9453",
    },
  });
  for (let n = 0; n < 70; n++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9453", {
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
  await expect(page.locator(".deck-tile")).toHaveCount(6, { timeout: 20000 });
  expect(path.resolve((await invoke("load_config")).dataDir)).toBe(data);
  const original = await load();
  const seed = structuredClone(original),
    pg = seed.profiles[1].pages[0];
  seed.activeProfileId = seed.profiles[1].id;
  seed.lifecycle.closeBehavior = "exit";
  pg.buttons = [
    {
      ...original.profiles[0].pages[0].buttons[0],
      id: "native-button",
      name: "Atalho de teste",
    },
  ];
  pg.widgets = [
    {
      ...original.profiles[0].pages[0].widgets.find(
        (w) => w.kind === "network",
      ),
      id: "native-network",
    },
  ];
  pg.layout = {
    "native-button": { x: 0, y: 0, w: 3, h: 3 },
    "native-network": { x: 0, y: 4, w: 6, h: 3 },
  };
  pg.locked = [];
  await invoke("save_config", { config: seed });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Atalho de teste", exact: true }),
  ).toBeVisible();
  const fileBefore = await fs.readFile(path.join(data, "config.json"), "utf8");
  const item = page.locator('[data-layout-id="native-button"]');
  const initialStyle = await item.getAttribute("style");
  await click("Organizar");
  await expect(
    page.getByRole("button", { name: "Concluir", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Atalho de teste", exact: true })
    .focus();
  await key("ArrowRight", { altKey: true });
  await expect(item).not.toHaveAttribute("style", initialStyle);
  expect(await fs.readFile(path.join(data, "config.json"), "utf8")).toBe(
    fileBefore,
  );
  await key("z", { ctrlKey: true });
  await expect(item).toHaveAttribute("style", initialStyle);
  await key("y", { ctrlKey: true });
  await expect(item).not.toHaveAttribute("style", initialStyle);
  await click("Fechar aplicativo");
  await expect(
    page.getByRole("dialog", { name: "Edição em andamento" }),
  ).toBeVisible();
  expect(child.exitCode).toBeNull();
  await click("Continuar editando");
  await click("Cancelar edição");
  await expect(item).toHaveAttribute("style", initialStyle);
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  expect(await fs.readFile(path.join(data, "config.json"), "utf8")).toBe(
    fileBefore,
  );
  report.checks.push(
    "Native close configured to exit is intercepted while editing; undo/redo/cancel preserve the original file byte for byte.",
  );

  await click("Organizar");
  await click("Organizar Rede");
  await lock();
  await click("Voltar ao painel");
  const network = page.locator('[data-layout-id="native-network"]');
  await expect(network).toHaveAttribute("data-locked", "true");
  const networkStyle = await network.getAttribute("style");
  await click("Ajustar espaços");
  await click("Aplicar distribuição");
  expect(await network.getAttribute("style")).toBe(networkStyle);
  await click("Organizar Rede");
  await click("Copiar para outra página");
  await page
    .getByLabel("Página de destino")
    .selectOption(seed.profiles[2].pages[0].id);
  await click("Copiar elemento");
  expect((await load()).profiles[2].pages[0].widgets).toHaveLength(0);
  await click("Concluir");
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  const saved = await load();
  expect(saved.profiles[1].pages[0].locked).toEqual(["native-network"]);
  expect(saved.profiles[1].pages[0].layout["native-network"]).toEqual(
    pg.layout["native-network"],
  );
  const copied = saved.profiles[2].pages[0];
  expect(copied.widgets).toHaveLength(1);
  expect(copied.widgets[0].id).not.toBe("native-network");
  expect(copied.locked).toEqual([]);
  await page.reload();
  await expect(network).toHaveAttribute("data-locked", "true");
  report.checks.push(
    "Conclude writes lock, packed layout and a newly identified copy through Rust; reload preserves them, destination copy is unlocked.",
  );

  const invalid = structuredClone(saved);
  invalid.profiles[1].pages[0].locked.push("missing-id");
  await expect(invoke("save_config", { config: invalid })).rejects.toBeTruthy();
  expect(await load()).toEqual(saved);
  report.checks.push(
    "Native validation refuses unknown lock IDs without changing saved configuration.",
  );

  await click("Organizar");
  await page
    .getByRole("button", { name: "Atalho de teste", exact: true })
    .focus();
  await key("ArrowRight", { altKey: true });
  await click("Fechar aplicativo");
  await click("Descartar e continuar");
  await expect(
    page.getByRole("dialog", { name: "Como deseja fechar o Deck Studio?" }),
  ).toBeVisible();
  expect(await load()).toEqual(saved);
  // Close only the dialog, keeping our test process alive for the final capture.
  await click("Fechar janela");
  report.checks.push(
    "Discard from native close guard does not write the draft and proceeds to the regular close choice.",
  );

  await invoke("save_config", { config: original });
  await page.reload();
  await expect(page.locator(".deck-tile")).toHaveCount(6);
  await expect
    .poll(() => page.locator(".widget-cpu .metric-value").innerText(), {
      timeout: 15000,
    })
    .toMatch(/\d/);
  await click("Organizar");
  await click("Organizar CPU");
  await lock();
  await click("Voltar ao painel");
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const image = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(
    path.join(directory, "dashboard.png"),
    Buffer.from(image.data, "base64"),
  );
  report.viewport = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
    scale: devicePixelRatio,
  }));
  await click("Cancelar edição");
  report.passed = true;
} catch (error) {
  report.error = String(error);
  if (page) {
    await fs
      .writeFile(path.join(directory, "failure.html"), await page.content())
      .catch(() => {});
    const cdp = await browser
      .contexts()[0]
      .newCDPSession(page)
      .catch(() => null);
    const image = await cdp
      ?.send("Page.captureScreenshot", { format: "png" })
      .catch(() => null);
    if (image)
      await fs.writeFile(
        path.join(directory, "failure.png"),
        Buffer.from(image.data, "base64"),
      );
  }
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
