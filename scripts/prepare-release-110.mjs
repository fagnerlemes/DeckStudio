import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

const version = "1.1.0";
const root = process.cwd();
const out = path.join(root, "output", version);
const sha = async (file) => createHash("sha256").update(await fs.readFile(file)).digest("hex").toUpperCase();
const readJson = async (file) => {
  const bytes = await fs.readFile(file);
  return JSON.parse(bytes.toString(bytes[0] === 255 && bytes[1] === 254 ? "utf16le" : "utf8").replace(/^\uFEFF/, ""));
};
if ((await readJson("package.json")).version !== version) throw Error("Version mismatch");
const reports = {};
for (const prefix of ["native-docking-", "official110-", "patch110-"]) {
  const names = (await fs.readdir("test-results")).filter(name => name.startsWith(prefix) && /^\d+$/.test(name.slice(prefix.length))).sort().reverse();
  const name = names[0];
  const report = await readJson(path.join("test-results", name, "report.json"));
  if (!report.passed) throw Error(`Latest ${prefix} report did not pass`);
  reports[prefix] = { name, report };
}
const base = await readJson("releases/1.1.0/BASE.json");
const candidateSha256 = await sha("releases/1.1.0/deck-studio.exe");
if (candidateSha256 !== base.candidateSha256 || candidateSha256 !== reports["official110-"].report.installedExeSha256)
  throw Error("Candidate differs from validated installer");
const patchName = "DeckStudio-Patch-1.0.2-para-1.1.0-x64.exe";
if ((await sha(path.join(out, patchName))) !== base.patchSha256) throw Error("Patch differs from built base manifest");
const installerName = `DeckStudio-${version}-x64-setup.exe`;
const original = path.join(root, "src-tauri/target/release/bundle/nsis", `Deck Studio_${version}_x64-setup.exe`);
await fs.copyFile(original, path.join(out, installerName));
await fs.copyFile(original + ".sig", path.join(out, installerName + ".sig"));
await fs.copyFile("docs/RELEASE-1.1.0.md", path.join(out, "LEIA-ME.md"));
await fs.copyFile("docs/VALIDATION-1.1.0.md", path.join(out, "VALIDACAO.md"));
await fs.copyFile("output/1.0.1/TERCEIROS.zip", path.join(out, "TERCEIROS.zip"));
await fs.writeFile(path.join(out, "LEIA-ME-INSTALAR.txt"),
  `DECK STUDIO ${version}\r\nBy Fagner Lemes\r\n\r\nPara atualizar a 1.0.2 (original, Fixes 1 a 6 ou Patch Atual):\r\n${patchName}\r\n\r\nPara instalar do zero: ${installerName}\r\nEscolha apenas um dos pacotes. Não precisa desinstalar.\r\nConclua ou cancele as edições pendentes antes de executar o patch.\r\nSe o Deck estiver aberto, o patch fecha e reabre o programa atualizado.\r\n\r\nPerfis e dados existentes são preservados. Sensores já autorizados não precisam de nova instalação.\r\nLeia LEIA-ME.md e VALIDACAO.md. Confira os arquivos com SHA256SUMS.txt.\r\n\r\nEntrega manual no Drive; a 1.1.0 ainda não está no canal público do GitHub.\r\nlatest.json é material para publicação futura.\r\n`);
await fs.writeFile(path.join(out, "latest.json"), JSON.stringify({
  version,
  notes: "Painel lateral recolhível com área útil ampliada, espaço reservado e lingueta para recolher e restaurar o Deck com animação opcional.",
  pub_date: new Date().toISOString(),
  platforms: { "windows-x86_64": {
    signature: (await fs.readFile(original + ".sig", "utf8")).trim(),
    url: `https://github.com/fagnerlemes/DeckStudio/releases/download/v${version}/${installerName}`,
  } },
}, null, 2));
await fs.writeFile(path.join(out, "checks.json"), JSON.stringify({
  version, githubPublished: false, candidateSha256, patchBases: base.bases,
  frontendTestsPassed: 45, rustTestsPassed: 45, rustTestsIgnored: 1,
  browserScenariosPassed: 19, physicalTouchTested: false, physicalAvatarPositionTested: false,
  nativeChecks: reports["native-docking-"].report.checks,
  installerChecks: reports["official110-"].report.checks,
  patchChecks: reports["patch110-"].report.checks,
  realInstallationPreserved: true, sensorServicePreserved: true,
  sourceReports: Object.values(reports).map(({name}) => name),
}, null, 2));
const hashes = [];
for (const file of (await fs.readdir(out)).filter(file => !["SHA256.json", "SHA256SUMS.txt"].includes(file)).sort()) {
  hashes.push({file, bytes: (await fs.stat(path.join(out, file))).size, sha256: await sha(path.join(out, file))});
}
await fs.writeFile(path.join(out, "SHA256.json"), JSON.stringify({ version, files: hashes }, null, 2));
hashes.push({file: "SHA256.json", sha256: await sha(path.join(out, "SHA256.json"))});
await fs.writeFile(path.join(out, "SHA256SUMS.txt"), hashes.map(file => `${file.sha256}  ${file.file}`).join("\r\n") + "\r\n");
for (const file of hashes) if ((await sha(path.join(out, file.file))) !== file.sha256) throw Error(`Hash mismatch: ${file.file}`);
console.log(JSON.stringify({out, files: hashes.length + 1, candidateSha256, installerSha256: await sha(original), patchSha256: base.patchSha256}, null, 2));
