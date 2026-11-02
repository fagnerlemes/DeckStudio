// Derive the manual same-version fix from the reviewed no-resource-change flow.
// Never rewrites historical scripts or release archives, and never installs.
import fs from "node:fs";
const replace = (s, from, to) => {
  if (!s.includes(from)) throw Error(`Missing expected source: ${from}`);
  return s.replaceAll(from, to);
};
const writeNew = (file, text) => {
  if (fs.existsSync(file)) throw Error(`Preserve existing file: ${file}`);
  fs.writeFileSync(file, text);
};
const baseHash = "47AC7E672B745DACB18F602017F61CE0F2FDC25F65F1CC2F1AF3E57FFEB66FA4";
let build = fs.readFileSync("scripts/build-patch-1.1.0-fix3.ps1", "utf8")
  .replaceAll("1.1.0-fix2", "1.1.4")
  .replaceAll("1.1.0-fix3", "1.1.4-fix1")
  .replaceAll("1.1.0", "1.1.4")
  .replaceAll("patch110-fix3", "patch114-fix1")
  .replaceAll("Fix 3", "Fix 1")
  .replaceAll("Fix-3", "Fix-1")
  .replaceAll("Fix 2", "1.1.4 oficial");
build = replace(build, "43A3CB63831E6443109823073AB7E1D9E832E9F0D2F94CE2DBDFAEC33F9C6F86", baseHash);
build = replace(build, "baseVersion='1.1.4 1.1.4 oficial'", "baseVersion='1.1.4 oficial'");
build = replace(build, "$release = Join-Path", `if ((Get-FileHash -LiteralPath (Join-Path $root 'releases\\1.1.4\\uninstall.exe')).Hash -ne 'CACAA67BCC828C92227FEF92B28FD61DA341D225D6F076B699B9CF5C579ADC54') { throw 'Desinstalador base divergente.' }
$release = Join-Path`);
writeNew("scripts/build-patch-1.1.4-fix1.ps1", build);

let nsi = fs.readFileSync("packaging/patch-1.1.0-fix3.nsi", "utf8")
  .replaceAll("1.1.0", "1.1.4").replaceAll("Fix 3", "Fix 1").replaceAll("fix3", "fix1");
nsi = replace(nsi, "Pastas, organizacao e limpeza dos backups de atualizacao", "Arquivos com abas, clima e melhorias nos dialogos");
nsi = replace(nsi, "Corrige a remoção do navegador, protege a organização e melhora o widget Pastas. Mantém somente o backup anterior após atualizar.", "Adiciona até três abas ao widget Arquivos e clima ao relógio. Corrige os botões do Bluetooth e amplia o editor de botões.");
nsi = replace(nsi, "1.1.4 com Patch Fix 2", "1.1.4 oficial");
nsi = replace(nsi, "base 1.1.4 · Fix 2. Instale primeiro o Fix 2.", "base oficial 1.1.4. Atualize primeiro para a 1.1.4 oficial.");
nsi = replace(nsi, "IntCmp $1 0 0 failed failed", "IntCmp $1 262144 0 failed failed");
nsi = replace(nsi, "IntCmp $1 0 0 cleanup cleanup", "IntCmp $1 262144 0 cleanup cleanup");
writeNew("packaging/patch-1.1.4-fix1.nsi", nsi);

let test = fs.readFileSync("scripts/test-patch-1.1.0-fix3.ps1", "utf8")
  .replaceAll("1.1.0-fix2", "1.1.4")
  .replaceAll("1.1.0-fix3", "1.1.4-fix1")
  .replaceAll("patch110-fix3", "patch114-fix1")
  .replaceAll("DeckStudio-1.1.0-Patch-Fix-3", "DeckStudio-1.1.4-Patch-Fix-1")
  .replaceAll("1.1.0-before-fix3", "1.1.4-before-fix1")
  .replaceAll("Fix 2 produz", "A base oficial 1.1.4 produz");
test = replace(test, "@('1.1.0-fix1','1.1.0','1.0.2-atual')", "@('1.1.3','1.1.0-fix3','1.1.0','1.0.2-atual')");
test = replace(test, "original 1.1.0, 1.0.2", "1.1.3, 1.1.0 e 1.0.2");
writeNew("scripts/test-patch-1.1.4-fix1.ps1", test);

let restart = fs.readFileSync("scripts/build-patch110-fix3-restart-fixture.ps1", "utf8")
  .replaceAll("patch110-fix3", "patch114-fix1")
  .replaceAll("1.1.0-fix2", "1.1.4")
  .replaceAll("1.1.0-fix3", "1.1.4-fix1")
  .replaceAll("110Fix3", "114Fix1")
  .replaceAll("1.1.0-before-fix3", "1.1.4-before-fix1");
restart = 'param([string]$NsisRoot = "$env:LOCALAPPDATA\\tauri\\NSIS")\n' + restart;
restart = replace(restart, '$nsis = "$env:LOCALAPPDATA\\tauri\\NSIS"', '$nsis = $NsisRoot');
writeNew("scripts/build-patch114-fix1-restart-fixture.ps1", restart);
