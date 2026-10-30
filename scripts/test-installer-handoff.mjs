import { createServer } from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
const root = process.cwd();
const version = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8")).version;
const installation = process.env.DECK_UPDATE_TEST_INSTALL;
const installer = process.env.DECK_UPDATE_TEST_INSTALLER;
if (!installation || !installer || !path.resolve(installation).startsWith(path.join(root, "test-results") + path.sep)) throw Error("Isolated test paths required");
const expected = createHash("sha256").update(await fs.readFile(path.join(installation, "../installed-candidate/deck-studio.exe"))).digest("hex");
const signature = (await fs.readFile(installer + ".sig", "utf8")).trim();
const size = (await fs.stat(installer)).size;
const server = createServer((req, res) => {
  if (req.url === "/installer.exe") {
    res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": size });
    createReadStream(installer).pipe(res); return;
  }
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ version, platforms: { "windows-x86_64": { signature, url: `http://127.0.0.1:${server.address().port}/installer.exe` } } }));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
try {
  const child = spawn(path.join(root, "src-tauri/target/debug/examples/updater_probe.exe"), [`http://127.0.0.1:${server.address().port}/latest.json`, installation], {
    windowsHide: true, stdio: "ignore", env: { ...process.env, WEBVIEW2_USER_DATA_FOLDER: path.join(installation, "test-webview") },
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(Error("Updater test runner timed out")); }, 60000);
    child.on("error", reject);
    child.on("exit", (code) => { clearTimeout(timer); code === 0 ? resolve() : reject(Error(`Updater runner failed (${code})`)); });
  });
  let updated = false;
  for (let i = 0; i < 240; i++) {
    try {
      const hash = createHash("sha256").update(await fs.readFile(path.join(installation, "deck-studio.exe"))).digest("hex");
      const uninstall = await fs.stat(path.join(installation, "uninstall.exe"));
      if (hash === expected && uninstall.size > 0) { updated = true; break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!updated) throw Error("Installer did not replace the isolated binary");
  // Wait for NSIS to finish registry/uninstaller work before the outer harness restores registration.
  await new Promise((r) => setTimeout(r, 2000));
  console.log("Signed updater-to-installer handoff passed in isolated installation");
} finally { await new Promise((r) => server.close(r)); }
