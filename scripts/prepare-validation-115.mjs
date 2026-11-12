import fs from 'node:fs/promises';
const path='scripts/test-patch-1.1.5.ps1';
try{await fs.access(path);throw Error('Already prepared');}catch(e){if(e.code!=='ENOENT')throw e;}
let s=await fs.readFile('scripts/test-patch-1.1.4-fix4.ps1','utf8');
s=s.replaceAll('1.1.4-fix4','1.1.5').replaceAll('patch114-fix4','patch115').replaceAll('DeckStudio-1.1.4-Patch-Fix-4-x64.exe','DeckStudio-1.1.5-Patch-x64.exe').replaceAll('1.1.4-before-fix4','1.1.4-before-1.1.5');
s=s.replace("@('1.1.4-fix2','1.1.4-fix1','1.1.4','1.1.3','1.1.0-fix3','1.1.0','1.0.2-atual')","@('1.1.3','1.1.0-fix3','1.1.0','1.0.2-atual')");
s=s.replace('Backup, desinstalador, perfis, preferencia','Backup, perfis, preferencia').replace('coletor preservados.','coletor preservados; desinstalador atualizado para remover o novo auxiliar.');
s=s.replace("$checks.Add('Backup preexistente preservado.')",`$checks.Add('Backup preexistente preservado.')
foreach ($version in @('1.1.4','1.1.4-fix1','1.1.4-fix2')) {
 $dir = Prepare ('valid-' + $version) $version
 $originalHash = (Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.exe')).Hash
 Run-Patch $dir 0
 Assert-Original $dir $candidate
 if ((Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.1.1.4-before-1.1.5.exe')).Hash -ne $originalHash) { throw 'Backup da base divergente.' }
 if ((Get-FileHash -LiteralPath (Join-Path $dir 'DeckShortcut.exe')).Hash -ne $keyboard) { throw 'Recurso divergente.' }
}
$checks.Add('Todas as quatro bases 1.1.4 oficial e Fix 1/2/3 produzem exatamente a mesma 1.1.5.')
$locked = Prepare 'locked-uninstaller'
$handle = [IO.File]::Open((Join-Path $locked 'uninstall.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try { Run-Patch $locked 2 } finally { $handle.Dispose() }
Assert-Original $locked
$foreign = Prepare 'preexisting-keyboard'
[IO.File]::WriteAllText((Join-Path $foreign 'DeckShortcut.exe'),'Existing resource')
Run-Patch $foreign 2
Assert-Original $foreign
if ([IO.File]::ReadAllText((Join-Path $foreign 'DeckShortcut.exe')) -ne 'Existing resource') { throw 'Recurso preexistente sobrescrito.' }
$checks.Add('Desinstalador bloqueado e auxiliar preexistente recusados sem modificar a instalacao.')`);
s=s.replace('[ordered]@{passed=$true;',"[ordered]@{version='1.1.5';patchSha256=(Get-FileHash -LiteralPath $patch).Hash;passed=$true;");
await fs.writeFile(path,s);
