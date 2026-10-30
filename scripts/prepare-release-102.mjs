import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
const version = "1.0.2",
  root = process.cwd(),
  out = path.join(root, "output", version);
const sha = async (file) =>
  createHash("sha256")
    .update(await fs.readFile(file))
    .digest("hex")
    .toUpperCase();
if (JSON.parse(await fs.readFile("package.json", "utf8")).version !== version)
  throw Error("Version mismatch");
const readJson = async (file) => {
  const b = await fs.readFile(file);
  return JSON.parse(
    b
      .toString(b[0] === 255 && b[1] === 254 ? "utf16le" : "utf8")
      .replace(/^\uFEFF/, ""),
  );
};
const reports = {};
for (const prefix of ["native-102-", "official102-", "patch102-"]) {
  const names = (await fs.readdir("test-results"))
    .filter((n) => n.startsWith(prefix) && !n.includes("build"))
    .sort()
    .reverse();
  const name = names[0],
    report = await readJson(path.join("test-results", name, "report.json"));
  if (!report.passed) throw Error(`Latest ${prefix} test failed`);
  reports[prefix] = { name, report };
}
const name = `DeckStudio-${version}-x64-setup.exe`,
  original = path.join(
    root,
    "src-tauri/target/release/bundle/nsis",
    `Deck Studio_${version}_x64-setup.exe`,
  );
if ((await sha(original)) !== (await sha(path.join(out, name))))
  throw Error("Installer mismatch");
if (
  (await sha(path.join(root, "releases", version, "deck-studio.exe"))) !==
  reports["official102-"].report.installedExeSha256
)
  throw Error("Installed base mismatch");
await fs.writeFile(
  path.join(out, "latest.json"),
  JSON.stringify(
    {
      version,
      notes:
        "Recorte do vídeo, Música independente, duplicação de perfis, restauração do tema, busca compacta e refinamentos dos widgets e configurações.",
      pub_date: new Date().toISOString(),
      platforms: {
        "windows-x86_64": {
          signature: (
            await fs.readFile(path.join(out, name + ".sig"), "utf8")
          ).trim(),
          url: `https://github.com/fagnerlemes/DeckStudio/releases/download/v${version}/${name}`,
        },
      },
    },
    null,
    2,
  ),
);
await fs.copyFile("docs/RELEASE-1.0.2.md", path.join(out, "LEIA-ME.md"));
await fs.copyFile("docs/VALIDATION-1.0.2.md", path.join(out, "VALIDACAO.md"));
await fs.copyFile(
  "output/1.0.1/TERCEIROS.zip",
  path.join(out, "TERCEIROS.zip"),
);
await fs.writeFile(
  path.join(out, "LEIA-ME-INSTALAR.txt"),
  `DECK STUDIO ${version} — CANDIDATA LOCAL\r\nBy Fagner Lemes\r\n\r\nAinda não publicada no GitHub. A atualização pública continua na 1.0.1.\r\n\r\nExporte um backup do painel e encerre o Deck pela bandeja.\r\nInstalador completo: ${name}\r\nPatch exclusivo da 1.0.1: DeckStudio-Patch-1.0.1-para-1.0.2-x64.exe\r\nUse apenas um dos dois. Não é necessário desinstalar.\r\n\r\nOs testes não modificaram a instalação nem o painel reais. O pacote é genérico e não contém dados pessoais. Leia LEIA-ME.md e VALIDACAO.md.\r\n`,
);
await fs.writeFile(
  path.join(out, "checks.json"),
  JSON.stringify(
    {
      version,
      candidate: true,
      githubPublished: false,
      typescriptTests: 40,
      rustTests: 40,
      browserScenarios: 42,
      nativeChecks: reports["native-102-"].report.checks,
      installerAndSignedUpdatePassed: true,
      patchChecks: reports["patch102-"].report.checks,
      realInstallationPreserved: true,
      spotifyPhysicalTested: false,
      sourceReports: Object.values(reports).map((r) => r.name),
    },
    null,
    2,
  ),
);
const base = [];
for (const file of ["deck-studio.exe", "uninstall.exe"])
  base.push({
    file,
    bytes: (await fs.stat(path.join("releases", version, file))).size,
    sha256: await sha(path.join("releases", version, file)),
  });
await fs.writeFile(
  path.join("releases", version, "BASE.json"),
  JSON.stringify(
    { version, origin: "Validated NSIS installed candidate", files: base },
    null,
    2,
  ),
);
const hashes = [];
for (const file of (await fs.readdir(out))
  .filter((f) => !["SHA256.json", "SHA256SUMS.txt"].includes(f))
  .sort())
  hashes.push({
    file,
    bytes: (await fs.stat(path.join(out, file))).size,
    sha256: await sha(path.join(out, file)),
  });
await fs.writeFile(
  path.join(out, "SHA256.json"),
  JSON.stringify({ version, files: hashes }, null, 2),
);
hashes.push({
  file: "SHA256.json",
  sha256: await sha(path.join(out, "SHA256.json")),
});
await fs.writeFile(
  path.join(out, "SHA256SUMS.txt"),
  hashes.map((f) => `${f.sha256}  ${f.file}`).join("\r\n") + "\r\n",
);
for (const entry of hashes)
  if ((await sha(path.join(out, entry.file))) !== entry.sha256)
    throw Error(`Hash mismatch: ${entry.file}`);
console.log(
  JSON.stringify(
    {
      out,
      files: hashes.length + 1,
      installerSha256: await sha(original),
      candidate: true,
      githubPublished: false,
    },
    null,
    2,
  ),
);
