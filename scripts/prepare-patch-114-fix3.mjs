// Derive only new Fix 3 packaging files. Preserve prior releases and user data.
import fs from "node:fs";
const base = "1C49EF930CAFB137F7362AA33BCB1EB7E530382EF26AD01BF928D056D51EF145";
const paths = [
  ["scripts/build-patch-1.1.4-fix2.ps1", "scripts/build-patch-1.1.4-fix3.ps1"],
  ["scripts/test-patch-1.1.4-fix2.ps1", "scripts/test-patch-1.1.4-fix3.ps1"],
  ["scripts/build-patch114-fix2-restart-fixture.ps1", "scripts/build-patch114-fix3-restart-fixture.ps1"],
  ["packaging/patch-1.1.4-fix2.nsi", "packaging/patch-1.1.4-fix3.nsi"],
];
for (const [, target] of paths) if (fs.existsSync(target)) throw Error(`Preserve ${target}`);
for (const [source, target] of paths) {
  let text = fs.readFileSync(source, "utf8")
    .replaceAll("1.1.4-fix2", "__NEXT_RELEASE__")
    .replaceAll("Fix 2", "__NEXT_LABEL__")
    .replaceAll("114-fix2", "114-fix3")
    .replaceAll("before-fix2", "before-fix3")
    .replaceAll("Fix-2", "Fix-3")
    .replaceAll("Fix2", "Fix3")
    .replaceAll("1.1.4-fix1", "1.1.4-fix2")
    .replaceAll("Fix 1", "Fix 2")
    .replaceAll("__NEXT_RELEASE__", "1.1.4-fix3")
    .replaceAll("__NEXT_LABEL__", "Fix 3")
    .replaceAll("A04B0E31BBCF812A075C17F1DF9E99537856799A5B0F6F5E4D79BD7A67EF90D5", base)
    .replaceAll("@('1.1.4','1.1.3'", "@('1.1.4-fix1','1.1.4','1.1.3'")
    .replaceAll("Menu de arquivos do Windows e seletor de saida de audio", "Atalhos preservados e restauracao de aplicativos da bandeja")
    .replaceAll("Corrige o menu de Arquivos com clique direito e toque mantido por dois segundos. Adiciona a escolha entre caixas de som e fones nos Controles rápidos.", "Preserva o destino e os parâmetros dos atalhos ao identificar uma janela. Corrige a abertura de aplicativos vinculados e a restauração de janelas ocultas na bandeja.");
  fs.writeFileSync(target, text);
}
