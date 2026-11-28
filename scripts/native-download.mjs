// Native test of downloads in the panel's browser (request of 25/11/2026).
// Debug build only (`cargo build` in src-tauri + Vite on 127.0.0.1:1420). Data, WebView2
// profile and the Downloads folder are isolated under test-results; the real Deck,
// its data and the user's Downloads folder are never touched.
import { expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  testRoot = path.join(root, "test-results", `download-native-${Date.now()}`),
  dataDir = path.join(testRoot, "data"),
  downloads = path.join(testRoot, "Downloads");
await fs.mkdir(dataDir, { recursive: true });
await fs.mkdir(downloads, { recursive: true });
const started = Date.now() - 1000;
const server = createServer((req, res) => {
  if (req.url === "/relatorio.txt") {
    res.writeHead(200, {
      "content-type": "text/plain; charset=utf-8",
      "content-disposition": 'attachment; filename="relatorio.txt"',
    });
    return res.end("conteudo de teste do Deck Studio\n");
  }
  if (req.url === "/perigoso") {
    res.writeHead(200, {
      "content-type": "application/octet-stream",
      "content-disposition": 'attachment; filename="..\\..\\con.txt"',
    });
    return res.end("x");
  }
  if (req.url === "/lento") {
    // About 8 s of steady data: a long, healthy download.
    res.writeHead(200, {
      "content-type": "application/octet-stream",
      "content-disposition": 'attachment; filename="lento.bin"',
      "content-length": String(40 * 4096),
    });
    let sent = 0;
    const timer = setInterval(() => {
      res.write(Buffer.alloc(4096, 65));
      if (++sent === 40) {
        clearInterval(timer);
        res.end();
      }
    }, 200);
    return;
  }
  if (req.url === "/quebrado") {
    // Announces more bytes than it sends, then drops the connection: a failed download.
    res.writeHead(200, {
      "content-type": "application/octet-stream",
      "content-disposition": 'attachment; filename="quebrado.bin"',
      "content-length": "100000",
    });
    res.write("parcial");
    return setTimeout(() => res.socket.destroy(), 200);
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(
    `<!doctype html><html><head><title>Downloads</title></head><body style="font:20px Segoe UI;background:#09102a;color:#fff;padding:20px"><h1>Downloads</h1><a id="r" href="/relatorio.txt">Relatório</a> <a id="p" href="/perigoso">Nome perigoso</a> <a id="q" href="/quebrado">Quebrado</a></body></html>`,
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const config = {
  schemaVersion: 21,
  activeProfileId: "p",
  profiles: [
    {
      id: "p",
      name: "Design",
      icon: "palette",
      activePageId: "pg",
      pages: [
        {
          id: "pg",
          name: "Principal",
          buttons: [],
          widgets: [
            {
              id: "browser",
              kind: "browser",
              placement: "bottom",
              tasks: [],
              source: null,
              mediaMode: "native",
              browser: { homeUrl: `${base}/`, restoreLast: false, zoom: 1, pins: [] },
            },
          ],
          layout: { browser: { x: 0, y: 0, w: 12, h: 8 } },
        },
      ],
    },
  ],
  appearance: { tileSize: 172, gap: 16 },
  monitor: null,
  fullscreen: false,
  lifecycle: { closeBehavior: "ask", autostart: false, startMinimized: false },
};
await fs.writeFile(path.join(dataDir, "config.json"), JSON.stringify(config));
await fs.writeFile(path.join(dataDir, "quick-guide.json"), JSON.stringify({ hideOnStartup: true }));
const env = {
  ...process.env,
  DECK_STUDIO_TEST_DATA_DIR: dataDir,
  DECK_STUDIO_TEST_BACKUP_PATH: path.join(testRoot, "backup.json"),
  DECK_STUDIO_TEST_DOWNLOAD_DIR: downloads,
  WEBVIEW2_USER_DATA_FOLDER: path.join(testRoot, "webview"),
  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9427",
};
const exe = path.join(root, "src-tauri/target/debug/deck-studio.exe");
let child;
const report = { testRoot, checks: [] };
// Raw DevTools connection to the Deck's own page only. Playwright's connectOverCDP
// would take over the browser's download behavior and hide the WebView2 event.
let socket, nextId = 1;
const waiting = new Map();
async function connect() {
  for (let i = 0; i < 80; i++) {
    if (child.exitCode !== null) throw Error(`App exited ${child.exitCode}`);
    const list = await fetch("http://127.0.0.1:9427/json/list").then((r) => r.json()).catch(() => []);
    const target = list.find((t) => t.type === "page" && /tauri\.localhost|localhost:1420/.test(t.url));
    if (target) {
      socket = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((r, j) => ((socket.onopen = r), (socket.onerror = j)));
      socket.onmessage = (m) => {
        const msg = JSON.parse(m.data);
        waiting.get(msg.id)?.(msg);
        waiting.delete(msg.id);
      };
      return;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw Error("WebView2 do Deck não abriu");
}
async function cdp(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const id = nextId++;
  const reply = await new Promise((resolve) => {
    waiting.set(id, resolve);
    socket.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
  });
  if (reply.result?.exceptionDetails) throw Error(reply.result.exceptionDetails.exception?.description || "erro");
  return reply.result?.result?.value;
}
const invoke = (command, args = {}) =>
  evaluate(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(command)}, ${JSON.stringify(args)}).then(v => ({ok: v ?? null}), e => ({err: String(e)}))`);
const files = async () => (await fs.readdir(downloads)).sort();
const toastText = () => evaluate(`document.querySelector(".toast.browser-download")?.innerText ?? ""`);
const navigate = async (route) => {
  const r = await invoke("browser_action", { widgetId: "browser", action: "navigate", url: `${base}${route}` });
  if (r.err) throw Error(r.err);
};
try {
  child = spawn(exe, [], { env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  child.stderr.on("data", (c) => process.stderr.write(c));
  await connect();
  await expect.poll(() => evaluate(`!!document.querySelector(".browser-widget")`), { timeout: 20000 }).toBe(true);
  await expect
    .poll(async () => !(await invoke("browser_tab", { widgetId: "browser", action: "open", tab: null, url: `${base}/` })).err, { timeout: 20000 })
    .toBe(true);
  await expect
    .poll(async () => (await invoke("browser_snapshot", { widgetId: "browser" })).ok?.title ?? "", { timeout: 20000 })
    .toBe("Downloads");

  await navigate("/relatorio.txt");
  await expect.poll(files, { timeout: 15000 }).toEqual(["relatorio.txt"]);
  expect(await fs.readFile(path.join(downloads, "relatorio.txt"), "utf8")).toBe("conteudo de teste do Deck Studio\n");
  await expect.poll(toastText, { timeout: 10000 }).toContain("Concluído: relatorio.txt");
  expect(await evaluate(`[...document.querySelectorAll(".toast.browser-download button")].map(b => b.textContent.trim() || b.getAttribute("aria-label"))`)).toEqual(["Abrir pasta", "Fechar aviso de download"]);
  report.checks.push("Download vai direto para Downloads, sem diálogo, com aviso Concluído e Abrir pasta");
  const shot = await cdp("Page.captureScreenshot", { format: "png" });
  if (shot.result?.data) await fs.writeFile(path.join(testRoot, "concluido.png"), Buffer.from(shot.result.data, "base64"));

  await navigate("/relatorio.txt");
  await expect.poll(files, { timeout: 15000 }).toEqual(["relatorio (1).txt", "relatorio.txt"]);
  await expect.poll(toastText, { timeout: 10000 }).toContain("relatorio (1).txt");
  report.checks.push("Nome repetido recebe sufixo (1)");

  await navigate("/perigoso");
  await expect.poll(async () => (await files()).length, { timeout: 15000 }).toBe(3);
  const risky = (await files()).find((f) => !f.startsWith("relatorio"));
  expect(risky).not.toMatch(/[\\/]/);
  report.checks.push(`Nome com caminho e nome reservado fica dentro de Downloads: "${risky}"`);

  await navigate("/lento");
  await new Promise((r) => setTimeout(r, 3000));
  report.midDownload = { files: await files(), toast: await toastText() };
  await expect.poll(files, { timeout: 30000 }).toContain("lento.bin");
  await expect.poll(toastText, { timeout: 15000 }).toContain("Concluído: lento.bin");
  expect((await fs.stat(path.join(downloads, "lento.bin"))).size).toBe(40 * 4096);
  report.checks.push("Download longo (8 s) conclui inteiro, sem falso erro");

  await navigate("/quebrado");
  await expect.poll(toastText, { timeout: 90000, intervals: [1000] }).toContain("Não foi possível baixar");
  report.checks.push(`Download interrompido mostra erro: "${await toastText()}"`);

  const outside = await invoke("browser_download_reveal", { path: path.join(dataDir, "config.json") });
  expect(outside.err).toContain("não está mais na pasta Downloads");
  report.checks.push("Abrir pasta recusa arquivos fora de Downloads");
  const snap = (await invoke("browser_snapshot", { widgetId: "browser" })).ok;
  expect(snap.url).toBe(`${base}/`);
  expect(snap.error).toBe("");
  report.checks.push("A página continua aberta e sem erro; nada é executado");
  report.files = await files();
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error);
  report.failure = String(error);
  process.exitCode = 1;
} finally {
  socket?.close();
  child?.kill();
  await new Promise((r) => setTimeout(r, 700));
  server.close();
  for (const name of await fs.readdir(process.env.LOCALAPPDATA).catch(() => [])) {
    if (!/^com\.fagnerlemes\.deckstudio\.test[0-9a-f]+$/.test(name)) continue;
    const full = path.join(process.env.LOCALAPPDATA, name);
    const info = await fs.stat(full).catch(() => null);
    if (info && info.birthtimeMs >= started) await fs.rm(full, { recursive: true, force: true }).catch(() => {});
  }
  await fs.writeFile(path.join(testRoot, "report.json"), JSON.stringify(report, null, 2));
}