// Prepare versioned packaging scripts from the audited 1.1.3 flow.
// This script does not build, install, publish or overwrite release archives.
import fs from 'node:fs';
const replace = (s, from, to) => {
  if (!s.includes(from)) throw Error(`Missing expected source: ${from}`);
  return s.replaceAll(from,to);
};
for (const file of ['package.json','package-lock.json','src-tauri/tauri.conf.json','src-tauri/Cargo.toml']) {
  fs.writeFileSync(file,replace(fs.readFileSync(file,'utf8'),'"1.1.3"','"1.1.4"'));
}
let lock=fs.readFileSync('src-tauri/Cargo.lock','utf8');
lock=replace(lock,'name = "deck-studio"\nversion = "1.1.3"','name = "deck-studio"\nversion = "1.1.4"');
fs.writeFileSync('src-tauri/Cargo.lock',lock);
let build=fs.readFileSync('scripts/build-patch-1.1.3.ps1','utf8').replaceAll('1.1.3','1.1.4').replaceAll('patch113','patch114');
build=replace(build,"@('1.1.0-fix2','1.1.0-fix3')","@('1.1.3')");
build=replace(build,"@('43A3CB63831E6443109823073AB7E1D9E832E9F0D2F94CE2DBDFAEC33F9C6F86','09F3880B42F0A04785D506D3ABAE9BA2971CE8DA72282545E9789359F7006F4B')","@('FB22D322662C8DC0D6EF73352A3E97F2FD4F1AD557286A24C6AFE8263FF30FAF')");
build=replace(build,'releases\\1.1.0-fix2\\uninstall.exe','releases\\1.1.3\\uninstall.exe');
build=replace(build,'554614D32934F3524526DB61C323C3D681272796BD4C9F6C18ECE18CC0E9F4F3','C6A10AAD1824075FE4FA0886A84FD56BF794B1A1F67A3F888D92111DB5456207');
build=build.split(/\r?\n/).filter(line=>!line.includes('releases\\1.1.0-fix3\\uninstall.exe')).join('\n');
fs.writeFileSync('scripts/build-patch-1.1.4.ps1',build);
let nsi=fs.readFileSync('packaging/patch-1.1.3.nsi','utf8').replaceAll('1.1.3','1.1.4');
nsi=replace(nsi,'1.1.0-before-1.1.4','1.1.3-before-1.1.4');
nsi=replace(nsi,'Pastas, organizacao e limpeza dos backups de atualizacao','Atualizacoes diarias, seletor de monitor e Sobre o programa');
nsi=replace(nsi,'Corrige a remoção do navegador, protege a organização e melhora o widget Pastas. Mantém somente o backup anterior após atualizar.','Adiciona a busca diária de atualizações com aviso no topo, o atalho para escolher o monitor e a aba Sobre o programa com assinatura e suporte.');
nsi=replace(nsi,'1.1.0 com Patch Fix 2 ou Fix 3','1.1.3');
nsi=replace(nsi,'às bases 1.1.0 Fix 2 ou Fix 3','à base oficial 1.1.3');
nsi=replace(nsi,'IntCmp $1 196608 0 cleanup cleanup','IntCmp $1 262144 0 cleanup cleanup');
nsi=replace(nsi,'IntCmp $1 0 0 failed failed','IntCmp $1 196608 0 failed failed');
fs.writeFileSync('packaging/patch-1.1.4.nsi',nsi);
let test=fs.readFileSync('scripts/test-patch-1.1.3.ps1','utf8').replaceAll('1.1.3','1.1.4').replaceAll('patch113','patch114');
test=replace(test,"'1.1.0-fix2'","'1.1.3'");
test=replace(test,"@('1.1.3','1.1.0-fix3')","@('1.1.3')");
test=replace(test,'releases\\1.1.0-fix2\\uninstall.exe','releases\\1.1.3\\uninstall.exe');
test=replace(test,'1.1.0-before-1.1.4','1.1.3-before-1.1.4');
test=replace(test,"@('1.1.0-fix1','1.1.0','1.0.2-atual','1.1.4')","@('1.1.0-fix2','1.1.0-fix3','1.1.0','1.0.2-atual','1.1.4')");
fs.writeFileSync('scripts/test-patch-1.1.4.ps1',test);
