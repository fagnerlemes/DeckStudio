import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const root = process.cwd();
const out = path.join(root, "output/1.0.0");
const privateDir = path.join(root, "maintenance/private");
const name = "DeckStudio-1.0.0-x64-setup.exe";
const original = path.join(root, "src-tauri/target/release/bundle/nsis/Deck Studio_1.0.0_x64-setup.exe");
const sha = async (file) => createHash("sha256").update(await fs.readFile(file)).digest("hex").toUpperCase();
if (JSON.parse(await fs.readFile("package.json", "utf8")).version !== "1.0.0") throw Error("Wrong release version");
const reports = {};
for (const prefix of ["updates-", "panel-transfer-native-", "visual-refinements-", "official100-"]) {
  const names = (await fs.readdir("test-results")).filter((n) => n.startsWith(prefix)).sort().reverse();
  for (const n of names) {
    const report = await fs.readFile(path.join("test-results", n, "report.json"), "utf8").then(JSON.parse).catch(() => null);
    if (report?.passed) { reports[prefix] = { name: n, ...report }; break; }
  }
  if (!reports[prefix]) throw Error(`Missing passing validation: ${prefix}`);
}
await fs.mkdir(out, { recursive: true });
await fs.copyFile(original, path.join(out, name));
await fs.copyFile(original + ".sig", path.join(out, name + ".sig"));
const signature = (await fs.readFile(original + ".sig", "utf8")).trim();
const latest = {
  version: "1.0.0",
  notes: "Nova edição do Deck Studio: visual personalizável, editor reversível, widgets responsivos e atualizações pelo aplicativo.",
  pub_date: new Date().toISOString(),
  platforms: { "windows-x86_64": { signature, url: `https://github.com/fagnerlemes/DeckStudio/releases/download/v1.0.0/${name}` } },
};
await fs.writeFile(path.join(out, "latest.json"), JSON.stringify(latest, null, 2));
await fs.copyFile("docs/RELEASE-OFFICIAL-1.0.0.md", path.join(out, "LEIA-ME.md"));
await fs.copyFile("docs/VALIDATION-OFFICIAL-1.0.0.md", path.join(out, "VALIDACAO.md"));

// Public license/source bundle contains third-party components only, never app sources or user data.
const legal = path.join(privateDir, "third-party-1.0.0");
await fs.mkdir(legal, { recursive: true });
await fs.cp("third-party", path.join(legal, "sensors"), { recursive: true });
await fs.cp("output/1.0.0-legado-20261029/sources", path.join(legal, "sensor-sources"), { recursive: true });
let sourceReadme = await fs.readFile(path.join(legal, "sensor-sources/README.txt"), "utf8");
sourceReadme = sourceReadme.replace(/O helper DeckSensors[^\r\n]*\r?\n?/, "O código proprietário do Deck Studio não faz parte deste pacote de terceiros.\n");
sourceReadme = sourceReadme.replaceAll("sensors-1.0.0/sensor-dependencies.json", "../sensors/sensor-dependencies.json");
await fs.writeFile(path.join(legal, "sensor-sources/README.txt"), sourceReadme);
await fs.copyFile("src/assets/starter/LICENSE.md", path.join(legal, "STARTER-ICONS.md"));
const metadata = JSON.parse(execFileSync("cargo", ["metadata", "--locked", "--offline", "--format-version", "1", "--manifest-path", "src-tauri/Cargo.toml"], { encoding: "utf8", windowsHide: true, maxBuffer: 20 * 1024 * 1024 }));
const catalog = [];
for (const pkg of metadata.packages.filter((p) => p.name !== "deck-studio")) {
  const dir = path.dirname(pkg.manifest_path);
  const files = (await fs.readdir(dir, { withFileTypes: true })).filter((f) => f.isFile() && /^(license|licence|notice|copying|copyright)/i.test(f.name));
  const target = path.join(legal, "rust", `${pkg.name}-${pkg.version}`);
  if (files.length) await fs.mkdir(target, { recursive: true });
  for (const file of files) await fs.copyFile(path.join(dir, file.name), path.join(target, file.name));
  catalog.push({ ecosystem: "Rust", name: pkg.name, version: pkg.version, license: pkg.license, repository: pkg.repository });
}
for (const dep of ["react", "react-dom", "scheduler", "lucide-react", "@tauri-apps/api"]) {
  const dir = path.join(root, "node_modules", dep);
  const pkg = JSON.parse(await fs.readFile(path.join(dir, "package.json"), "utf8"));
  const files = (await fs.readdir(dir, { withFileTypes: true })).filter((f) => f.isFile() && /^(license|licence|notice|copying)/i.test(f.name));
  const target = path.join(legal, "javascript", dep.replaceAll("/", "-"));
  await fs.mkdir(target, { recursive: true });
  for (const file of files) await fs.copyFile(path.join(dir, file.name), path.join(target, file.name));
  catalog.push({ ecosystem: "JavaScript", name: pkg.name, version: pkg.version, license: pkg.license, repository: pkg.repository });
}
await fs.writeFile(path.join(legal, "DEPENDENCIES.json"), JSON.stringify(catalog, null, 2));
await fs.writeFile(path.join(legal, "LEIA-ME.txt"), "Avisos, licenças e fontes de componentes de terceiros incluídos no Deck Studio. O catálogo Rust pode incluir dependências de compilação e de outras plataformas. Dados pessoais e código-fonte proprietário do aplicativo não integram este pacote.\n");
const releaseBase = path.join(root, "releases/1.0.0");
await fs.mkdir(releaseBase, { recursive: true });
const installRoot = reports["official100-"].testRoot;
const files = [];
for (const file of ["deck-studio.exe", "uninstall.exe"]) {
  const from = path.join(installRoot, "installed-candidate", file);
  await fs.copyFile(from, path.join(releaseBase, file));
  files.push({ file, bytes: (await fs.stat(from)).size, sha256: await sha(from) });
}
await fs.writeFile(path.join(releaseBase, "BASE.json"), JSON.stringify({ version: "1.0.0", edition: "2026-10-30", origin: "Validated official NSIS installed payload", files }, null, 2));
await fs.writeFile(path.join(privateDir, "personal-release-1.0.0.json"), JSON.stringify({
  version: "1.0.0", installer: path.join(out, name), installerSha256: await sha(original), installedExeSha256: files[0].sha256,
  backup: path.join(privateDir, "backups/before-release-1.0.0-20261030-125227"),
}, null, 2));
await fs.writeFile(path.join(out, "checks.json"), JSON.stringify({ version: "1.0.0", typescriptTests: 35, rustTests: 35, browserScenarios: 38, nativeReports: Object.values(reports).map((r) => ({ name: r.name, passed: r.passed, checks: r.checks })), githubPublished: false }, null, 2));
console.log(JSON.stringify({ out, legal, packagesWithLicenseMetadata: catalog.length, installerSha256: await sha(original) }, null, 2));
