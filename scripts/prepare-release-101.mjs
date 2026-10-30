import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
const root = process.cwd(), version = "1.0.1", out = path.join(root, "output", version);
if (JSON.parse(await fs.readFile("package.json", "utf8")).version !== version) throw Error("Wrong version");
const sha = async (file) => createHash("sha256").update(await fs.readFile(file)).digest("hex").toUpperCase();
const reports = {};
for (const prefix of ["startup-sensors-", "official101-", "patch101-"]) {
  const names = (await fs.readdir("test-results")).filter(n => n.startsWith(prefix) && !n.includes("build")).sort().reverse();
  const name = names[0];
  const report = JSON.parse((await fs.readFile(path.join("test-results", name, "report.json"), "utf8")).replace(/^\uFEFF/, ""));
  if (!report.passed) throw Error(`Latest ${prefix} validation failed`);
  reports[prefix] = { name, report };
}
const name = `DeckStudio-${version}-x64-setup.exe`;
const original = path.join(root, "src-tauri/target/release/bundle/nsis", `Deck Studio_${version}_x64-setup.exe`);
if (await sha(original) !== await sha(path.join(out, name))) throw Error("Packaged installer diverged");
const signature = (await fs.readFile(path.join(out, name + ".sig"), "utf8")).trim();
await fs.writeFile(path.join(out, "latest.json"), JSON.stringify({ version, notes: "Corrige a ativação de sensores e a abertura padrão; memoriza a janela e deixa dois espaços utilizáveis no painel inicial.", pub_date: new Date().toISOString(), platforms: { "windows-x86_64": { signature, url: `https://github.com/fagnerlemes/DeckStudio/releases/download/v${version}/${name}` } } }, null, 2));
await fs.copyFile("docs/RELEASE-1.0.1.md", path.join(out, "LEIA-ME.md"));
await fs.copyFile("docs/VALIDATION-1.0.1.md", path.join(out, "VALIDACAO.md"));
// No third-party component or dependency changed in this correction.
await fs.copyFile("output/1.0.0/TERCEIROS.zip", path.join(out, "TERCEIROS.zip"));
await fs.copyFile(path.join("test-results", reports["startup-sensors-"].name, "first-launch.png"), path.join(out, "PREVIA-ABERTURA.png"));
await fs.writeFile(path.join(out, "LEIA-ME-INSTALAR.txt"), "DECK STUDIO 1.0.1 — By Fagner Lemes\r\n\r\nFeche o Deck pela bandeja.\r\n\r\nINSTALAÇÃO COMPLETA: execute DeckStudio-1.0.1-x64-setup.exe. Recomendado para outro computador; também atualiza a instalação existente sem exigir desinstalação.\r\n\r\nPATCH: DeckStudio-Patch-1.0.0-para-1.0.1-x64.exe, somente para a nova edição 1.0.0 de 30/10/2026. Bases incompatíveis são recusadas.\r\n\r\nDados existentes são preservados. O modelo com dois espaços livres é usado apenas em um painel novo. Não apague seus dados para obter o tamanho padrão.\r\n\r\nConfira LEIA-ME.md e VALIDACAO.md. O canal GitHub permanece pendente de publicação. PREVIA-ABERTURA.png mostra o painel inicial em dados de teste.\r\n");
const checks = { version, typescriptTests: 36, rustTests: 37, browserScenarios: 39, githubPublished: false, amdPhysicalTested: false, nativeReports: Object.values(reports).map(({ name, report }) => ({ name, passed: report.passed, checks: report.checks })) };
await fs.writeFile(path.join(out, "checks.json"), JSON.stringify(checks, null, 2));
const files = [];
for (const file of ["deck-studio.exe", "uninstall.exe"]) {
  const target = path.join(root, "releases", version, file);
  files.push({ file, bytes: (await fs.stat(target)).size, sha256: await sha(target) });
}
if (files[0].sha256 !== reports["official101-"].report.installedExeSha256) throw Error("Release base differs from installed candidate");
await fs.writeFile(path.join(root, "releases", version, "BASE.json"), JSON.stringify({ version, origin: "Validated NSIS installed payload", files }, null, 2));
const hashes = [];
for (const file of (await fs.readdir(out)).filter(n => !["SHA256.json", "SHA256SUMS.txt"].includes(n)).sort()) hashes.push({ file, bytes: (await fs.stat(path.join(out, file))).size, sha256: await sha(path.join(out, file)) });
await fs.writeFile(path.join(out, "SHA256.json"), JSON.stringify({ version, files: hashes }, null, 2));
hashes.push({ file: "SHA256.json", sha256: await sha(path.join(out, "SHA256.json")) });
await fs.writeFile(path.join(out, "SHA256SUMS.txt"), hashes.map(f => `${f.sha256}  ${f.file}`).join("\r\n") + "\r\n");
console.log(JSON.stringify({ out, files: hashes.length + 1, installerSha256: await sha(original) }, null, 2));
