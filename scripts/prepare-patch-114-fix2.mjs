// Derive new files only; preserve Fix 1 scripts, archives, installer and user data.
import fs from "node:fs";
const base = "A04B0E31BBCF812A075C17F1DF9E99537856799A5B0F6F5E4D79BD7A67EF90D5";
const paths = [
  ["scripts/build-patch-1.1.4-fix1.ps1", "scripts/build-patch-1.1.4-fix2.ps1"],
  ["scripts/test-patch-1.1.4-fix1.ps1", "scripts/test-patch-1.1.4-fix2.ps1"],
  [
    "scripts/build-patch114-fix1-restart-fixture.ps1",
    "scripts/build-patch114-fix2-restart-fixture.ps1",
  ],
  ["packaging/patch-1.1.4-fix1.nsi", "packaging/patch-1.1.4-fix2.nsi"],
];
for (const [, target] of paths)
  if (fs.existsSync(target)) throw Error(`Preserve ${target}`);
for (const [source, target] of paths) {
  let text = fs
    .readFileSync(source, "utf8")
    .replaceAll("fix1", "fix2")
    .replaceAll("Fix1", "Fix2")
    .replaceAll("Fix 1", "Fix 2")
    .replaceAll("Fix-1", "Fix-2")
    .replaceAll("releases\\1.1.4\\", "releases\\1.1.4-fix1\\")
    .replaceAll("1.1.4 oficial", "1.1.4 Fix 1")
    .replaceAll("base oficial 1.1.4", "base 1.1.4 Fix 1")
    .replaceAll(
      "47AC7E672B745DACB18F602017F61CE0F2FDC25F65F1CC2F1AF3E57FFEB66FA4",
      base,
    )
    .replaceAll("$version='1.1.4'", "$version='1.1.4-fix1'")
    .replaceAll("@('1.1.3','1.1.0-fix3'", "@('1.1.4','1.1.3','1.1.0-fix3'")
    .replaceAll("A base oficial 1.1.4 produz", "A base 1.1.4 Fix 1 produz")
    .replaceAll(
      "Arquivos com abas, clima e melhorias nos dialogos",
      "Menu de arquivos do Windows e seletor de saida de audio",
    )
    .replaceAll(
      "Adiciona até três abas ao widget Arquivos e clima ao relógio. Corrige os botões do Bluetooth e amplia o editor de botões.",
      "Corrige o menu de Arquivos com clique direito e toque mantido por dois segundos. Adiciona a escolha entre caixas de som e fones nos Controles rápidos.",
    );
  fs.writeFileSync(target, text);
}
