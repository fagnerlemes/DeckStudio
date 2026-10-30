import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const directory = path.join(root, "test-results", `updates-${Date.now()}`);
const data = path.join(directory, "data");
await fs.mkdir(data, { recursive: true });
const report = { passed: false, checks: [], version: "1.0.0" };
const artifact = Buffer.from("MZ Deck Studio updater signature test. Never executable.");
const artifactPath = path.join(directory, "fixture.exe");
await fs.writeFile(artifactPath, artifact);
execFileSync(process.execPath, [path.join(root, "node_modules/@tauri-apps/cli/tauri.js"),
  "signer", "sign", "--private-key-path", path.join(root, "maintenance/private/signing/deck-studio.key"),
  "--app-version", "1.0.1", artifactPath], { windowsHide: true, stdio: "pipe", env: { ...process.env, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: "" } });
const signature = (await fs.readFile(artifactPath + ".sig", "utf8")).trim();
let mode = "current";
const server = createServer(async (req, res) => {
  if (req.url === "/installer.exe") {
    if (mode === "missing-file") { res.writeHead(404); return res.end(); }
    const payload = mode === "tampered" ? Buffer.from("MZ CORRUPTED") : artifact;
    res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": payload.length });
    if (mode === "slow-download") {
      res.write(payload.subarray(0, 20));
      await new Promise((r) => setTimeout(r, 1800));
      return res.end(payload.subarray(20));
    }
    return res.end(payload);
  }
  if (mode === "offline") { req.socket.destroy(); return; }
  if (mode === "invalid") { res.writeHead(200); return res.end("not json"); }
  if (mode === "slow") await new Promise((r) => setTimeout(r, 600));
  const version = mode === "current" ? "1.0.0" : mode === "older" ? "0.9.0" : mode === "prerelease" ? "1.2.0-alpha.1" : mode === "wrong-version" ? "1.0.2" : "1.0.1";
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ version, notes: "Atualização de teste isolada.\nDados preservados.", platforms: {
    "windows-x86_64": { signature, url: mode === "foreign" ? "https://example.org/foreign.exe" : `http://127.0.0.1:${server.address().port}/installer.exe` },
  } }));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
let child, browser, page;
const invoke = (command, args = {}) => page.evaluate(({ command, args }) => window.__TAURI_INTERNALS__.invoke(command, args), { command, args });
try {
  child = spawn(path.join(root, "src-tauri/target/debug/deck-studio.exe"), [], { windowsHide: true, stdio: "ignore", env: {
    ...process.env, DECK_STUDIO_TEST_DATA_DIR: data,
    WEBVIEW2_USER_DATA_FOLDER: path.join(directory, "webview"),
    DECK_STUDIO_TEST_UPDATE_URL: `http://127.0.0.1:${server.address().port}/latest.json`,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9461",
  } });
  for (let i = 0; i < 80; i++) {
    try { browser = await chromium.connectOverCDP("http://127.0.0.1:9461", { timeout: 500 }); break; }
    catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  if (!browser) throw Error("Native candidate did not open");
  await expect.poll(() => {
    page = browser.contexts()[0].pages().find((p) => p.url().includes("tauri.localhost"));
    return !!page;
  }).toBe(true);
  await page.getByRole("button", { name: "Configurações", exact: true }).click();
  await page.getByRole("button", { name: "Atualizações", exact: true }).click();
  await page.getByRole("button", { name: "Verificar atualizações", exact: true }).click();
  await expect(page.getByText("Você está usando a versão mais recente.", { exact: true })).toBeVisible();
  report.checks.push("Native UI checks same version without offering reinstall");
  for (const scenario of ["older", "prerelease"]) {
    mode = scenario;
    expect((await invoke("check_update")).phase).toBe("current");
  }
  report.checks.push("Older versions and prereleases are not offered to stable installations");
  mode = "slow-download";
  await page.getByRole("button", { name: "Verificar atualizações", exact: true }).click();
  await expect(page.getByRole("button", { name: "Baixar atualização" })).toBeVisible();
  await page.getByRole("button", { name: "Baixar atualização" }).click();
  await expect(page.getByRole("progressbar", { name: "Download da atualização" })).toBeVisible();
  await expect(page.getByText("Baixando atualização…", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancelar", exact: true })).toBeDisabled();
  await expect(page.getByText("Atualização baixada e verificada.", { exact: true })).toBeVisible();
  expect((await invoke("update_state")).downloadedBytes).toBe(artifact.length);
  await expect(page.getByRole("button", { name: "Instalar e reiniciar" })).toHaveCount(0);
  await expect(invoke("install_update")).rejects.toThrow(/prévia/);
  report.checks.push("Real signed payload downloaded with live progress and verified; preview cannot install it");
  const cdp = await browser.contexts()[0].newCDPSession(page);
  const png = await cdp.send("Page.captureScreenshot", { format: "png" });
  await fs.writeFile(path.join(directory, "updates.png"), Buffer.from(png.data, "base64"));
  await cdp.detach();
  for (const scenario of ["tampered", "wrong-version", "missing-file"]) {
    mode = scenario;
    expect((await invoke("check_update")).phase).toBe("available");
    await expect(invoke("download_update")).rejects.toBeTruthy();
    expect((await invoke("update_state")).phase).toBe("error");
  }
  report.checks.push("Tampered bytes, signature/version mismatch and failed download rejected before installation");
  for (const scenario of ["invalid", "offline", "foreign"]) {
    mode = scenario;
    await expect(invoke("check_update")).rejects.toBeTruthy();
    expect((await invoke("update_state")).phase).toBe("error");
  }
  mode = "slow";
  const concurrency = await page.evaluate(() => Promise.allSettled([
    window.__TAURI_INTERNALS__.invoke("check_update"), window.__TAURI_INTERNALS__.invoke("check_update"),
  ]));
  expect(concurrency.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]);
  mode = "current";
  expect((await invoke("check_update")).phase).toBe("current");
  report.checks.push("Invalid feed, disconnected network, unofficial host and concurrent requests handled; retry recovers");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  // Validate the real saved panel by restoring a COPY through the supported backup route.
  const source = path.join(root, "maintenance/preview-1.1/data/config.json");
  const original = await fs.readFile(source);
  const saved = JSON.parse(original);
  const restored = await invoke("restore_backup", { backup: { format: "deck-studio-backup", version: 1, config: saved } });
  expect(restored.profiles).toEqual(saved.profiles);
  expect(restored.appearance).toEqual(saved.appearance);
  expect(createHash("sha256").update(await fs.readFile(source)).digest("hex")).toBe(createHash("sha256").update(original).digest("hex"));
  report.checks.push("Saved preview panel restored in isolated data through native API; profiles/layout/images/preferences match and source bytes unchanged");
  report.passed = true;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (child && !child.killed) child.kill();
  await new Promise((r) => server.close(r));
  await fs.writeFile(path.join(directory, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, directory }, null, 2));
}
