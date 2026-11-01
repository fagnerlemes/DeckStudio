import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd(),
  dir = path.join(root, "test-results", `native-fix110-3-${Date.now()}`);
const data = path.join(dir, "data"),
  files = path.join(dir, "Arquivos");
await fs.mkdir(data, { recursive: true });
await fs.mkdir(path.join(files, "Projetos"), { recursive: true });
await fs.mkdir(path.join(files, "Referências"), { recursive: true });
await fs.writeFile(path.join(files, "Resumo.txt"), "Conteúdo preservado.");
await fs.writeFile(path.join(files, "Projetos", "Projeto.txt"), "Teste.");
await fs.utimes(
  path.join(files, "Resumo.txt"),
  new Date("2026-10-28T18:45:00Z"),
  new Date("2026-10-28T18:45:00Z"),
);
await fs.writeFile(
  path.join(data, "quick-guide.json"),
  JSON.stringify({ hideOnStartup: true }),
);
let child,
  browser,
  page,
  isolated = false;
const report = { dir, passed: false, checks: [], errors: [] };
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const invoke = (cmd, args = {}) =>
  page.evaluate(
    ({ cmd, args }) => window.__TAURI_INTERNALS__.invoke(cmd, args),
    { cmd, args },
  );
const widget = (id, kind, source = null) => ({
  id,
  kind,
  placement: "bottom",
  tasks: [],
  source,
  mediaMode: "native",
  browser: {
    homeUrl: "https://example.com",
    restoreLast: false,
    zoom: 1,
    fill: false,
    controlsHidden: false,
  },
});
async function save(config) {
  await invoke("save_config", { config });
  await page.reload();
  await expect(page.locator(".deck-canvas")).toBeVisible();
}
const folders = () =>
  page.getByRole("article", { name: "Pastas", exact: true });
const options = () => page.getByRole("dialog", { name: "Pastas · Opções" });
async function view(name) {
  await folders().getByRole("button", { name: "Opções de Pastas" }).click();
  await options()
    .getByRole("combobox", { name: "Modo de visualização de Pastas" })
    .click();
  await options().getByRole("option", { name, exact: true }).click();
  await expect(options().getByRole("combobox")).toContainText(name);
  await expect(options().getByRole("combobox")).toBeEnabled();
  await options().getByRole("button", { name: "Fechar janela" }).click();
}
async function capture(name) {
  await page.screenshot({ path: path.join(dir, name + ".png") });
}
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      DECK_STUDIO_TEST_DATA_DIR: data,
      DECK_STUDIO_TEST_BACKUP_PATH: path.join(dir, "panel-backup.json"),
      WEBVIEW2_USER_DATA_FOLDER: path.join(dir, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9496",
    },
  });
  for (let i = 0; i < 100; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9496", {
        timeout: 400,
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
    await delay(200);
  }
  if (!page) throw Error("Isolated window missing");
  expect(path.resolve((await invoke("load_config")).dataDir)).toBe(data);
  isolated = true;
  await expect(page.locator(".deck-canvas")).toBeVisible();
  page.on("pageerror", (e) => report.errors.push(e.stack || String(e)));
  let config = (await invoke("load_config")).config;
  const panel = config.profiles[0].pages[0];
  panel.buttons = [];
  panel.locked = [];
  panel.widgets = [
    widget("files", "folders", files),
    widget("web", "browser"),
    widget("cpu-test", "cpu"),
    widget("disk-test", "storage"),
  ];
  panel.layout = {
    files: { x: 0, y: 0, w: 10, h: 6 },
    web: { x: 0, y: 6, w: 9, h: 6 },
    "cpu-test": { x: 10, y: 0, w: 4, h: 4 },
    "disk-test": { x: 14, y: 0, w: 4, h: 4 },
  };
  config.activeProfileId = config.profiles[0].id;
  config.dockShortcut = "";
  config.sidebarCollapsed = false;
  config.collapseAnimation = false;
  await save(config);
  const file = () =>
    folders().getByRole("button", { name: "Resumo.txt", exact: true });
  await expect(file()).toBeVisible();
  await expect(
    folders().getByText("Modificado em", { exact: true }),
  ).toBeVisible();
  await expect(file().locator("time")).toHaveAttribute(
    "datetime",
    "2026-10-28T18:45:00.000Z",
  );
  await expect(file().locator("time")).toContainText("28/10/2026");
  expect(
    (
      await invoke("folder_list", { widgetId: "files", directory: files })
    ).entries.find((e) => e.name === "Resumo.txt").modifiedAt,
  ).toBe(Date.parse("2026-10-28T18:45:00Z"));
  const header = await folders().locator(".folder-header").boundingBox();
  for (const b of await folders().locator(".folder-header button").all()) {
    const rect = await b.boundingBox();
    if (rect)
      expect(rect.y + rect.height).toBeLessThanOrEqual(
        header.y + header.height + 1,
      );
  }
  await capture("folders-list");
  const before = (await folders().locator(".folder-entries").boundingBox())
    .height;
  await folders()
    .getByRole("button", { name: "Recolher controles de Pastas" })
    .click();
  await expect(
    folders().getByRole("textbox", { name: "Filtrar arquivos desta pasta" }),
  ).toBeVisible();
  await expect(folders().locator(".folder-header")).toHaveCount(0);
  expect(
    (await folders().locator(".folder-entries").boundingBox()).height,
  ).toBeGreaterThan(before);
  await page.reload();
  await expect(
    folders().getByRole("button", { name: "Mostrar controles de Pastas" }),
  ).toBeVisible();
  await folders().getByRole("textbox").fill("Resumo");
  await expect(folders().locator(".folder-entry")).toHaveCount(1);
  await capture("folders-collapsed");
  await folders().getByRole("textbox").fill("");
  await folders()
    .getByRole("button", { name: "Mostrar controles de Pastas" })
    .click();
  await view("Ícones grandes");
  await page.reload();
  await expect(file()).toBeVisible();
  await expect(file().locator("svg")).toHaveCSS("width", "48px");
  expect(
    (await invoke("load_config")).config.profiles[0].pages[0].widgets.find(
      (w) => w.id === "files",
    ).folderView,
  ).toBe("icons");
  await capture("folders-icons");
  await folders()
    .getByRole("button", { name: "Projetos", exact: true })
    .click();
  await expect(
    folders().getByRole("button", { name: "Projeto.txt", exact: true }),
  ).toBeVisible();
  await folders().getByRole("button", { name: "Voltar pasta" }).click();
  await expect(file()).toBeVisible();
  await view("Lista");
  report.checks.push(
    "Real modification timestamps, aligned wide list, icon grid, navigation, filtering with collapsed header, and per-widget persistence after reload.",
  );
  config = (await invoke("load_config")).config;
  config.profiles[0].pages[0].layout.files = { x: 0, y: 0, w: 4, h: 4 };
  await save(config);
  await expect(file()).toBeVisible();
  await expect(folders().getByRole("textbox")).toBeVisible();
  await expect(file().locator("time")).toBeHidden();
  expect(
    await folders()
      .locator(".folders-body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  const compactBounds = await folders().boundingBox();
  for (const button of await folders().locator('.folder-header button').all()) {
    const rect = await button.boundingBox();
    if (rect) {
      expect(rect.x).toBeGreaterThanOrEqual(compactBounds.x);
      expect(rect.x + rect.width).toBeLessThanOrEqual(compactBounds.x + compactBounds.width);
    }
  }
  await capture("folders-compact");
  await folders()
    .getByRole("button", { name: "Recolher controles de Pastas" })
    .click();
  await expect(folders().getByRole("textbox")).toBeVisible();
  await capture("folders-compact-collapsed");
  await folders()
    .getByRole("button", { name: "Mostrar controles de Pastas" })
    .click();
  await folders().getByRole("button", { name: "Opções de Pastas" }).click();
  await options()
    .getByRole("button", { name: "Pasta inicial", exact: true })
    .click();
  await expect(file()).toBeVisible();
  await invoke("export_backup");
  const backup = await invoke("read_backup");
  expect(backup.config.schemaVersion).toBe(15);
  await invoke("restore_backup", { backup });
  await page.reload();
  await expect(file()).toBeVisible();
  report.checks.push(
    "Compact 4x4 retains search without horizontal overflow; secondary navigation remains available in options; schema 15 backup roundtrip.",
  );
  await expect
    .poll(() => invoke("browser_native_visibility").catch(() => false), { timeout: 20000 })
    .toBe(true);
  await page
    .getByRole("button", { name: "Opções do navegador", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ajustar tamanho do quadro", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Remover widget", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".deck-canvas")).toBeVisible();
  await expect(page.locator(".widget-browser")).toHaveCount(0);
  await expect.poll(() => invoke("browser_native_visibility").catch(() => false)).toBe(false);
  for (const name of ["Armazenamento", "CPU"]) {
    await page.getByRole("button", { name: "Organizar", exact: true }).click();
    await page
      .getByRole("button", { name: `Organizar ${name}`, exact: true })
      .click();
    await page
      .getByRole("button", { name: "Remover widget", exact: true })
      .click();
    await page.getByRole("button", { name: "Concluir", exact: true }).click();
    await expect(page.locator(".deck-canvas")).toBeVisible();
  }
  await page.reload();
  await expect(file()).toBeVisible();
  expect(
    (await invoke("load_config")).config.profiles[0].pages[0].widgets.map(
      (w) => w.id,
    ),
  ).toEqual(["files"]);
  report.checks.push(
    "Native WebView removed through its normal size dialog without blanking or hanging; storage and CPU removed through organization; remaining widget survives restart.",
  );
  config = (await invoke("load_config")).config;
  const full = config.profiles[0].pages[0];
  full.widgets = [widget("wall", "spacer")];
  full.layout = { wall: { x: 0, y: 0, w: 24, h: 13 } };
  await save(config);
  await page
    .getByRole("button", { name: "Adicionar widget", exact: true })
    .click();
  await page.getByRole("button", { name: /^Espaço reservado/ }).click();
  await expect(
    page.getByRole("button", { name: "Concluir", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Fechar aplicativo", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Salvar e continuar", exact: true })
    .click();
  const warning = page.getByRole("dialog", {
    name: "Encaixe o widget antes de concluir",
  });
  await expect(warning).toBeVisible();
  expect(
    (await invoke("load_config")).config.profiles[0].pages[0].widgets,
  ).toHaveLength(1);
  await warning
    .getByRole("button", { name: "Cancelar inclusão", exact: true })
    .click();
  await page.getByRole("button", { name: "Concluir", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Organizar", exact: true }),
  ).toBeVisible();
  report.checks.push(
    "Window-close Save and continue also refuses unplaced widgets; cancelling just the inclusion allows the draft to conclude.",
  );
  expect(await fs.readFile(path.join(files, "Resumo.txt"), "utf8")).toBe(
    "Conteúdo preservado.",
  );
  expect(report.errors).toEqual([]);
  report.passed = true;
} catch (e) {
  report.error = String(e.stack || e);
  process.exitCode = 1;
  if (page) await capture("failure").catch(() => {});
} finally {
  await fs.writeFile(
    path.join(dir, "report.json"),
    JSON.stringify(report, null, 2),
  );
  if (isolated)
    await Promise.race([
      invoke("close_panel", { behavior: "exit" }).catch(() => {}),
      delay(3000),
    ]);
  await browser?.close().catch(() => {});
  if (child?.exitCode === null) {
    await Promise.race([
      new Promise((r) => child.once("exit", r)),
      delay(5000),
    ]);
    if (child.exitCode === null && isolated) child.kill();
  }
  console.log(JSON.stringify(report, null, 2));
}
