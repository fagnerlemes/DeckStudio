import fs from 'node:fs';
const base='3AFBF99401CB3C13ADA61970B8E1D02AFE9D947EFB59EB181DC3935056980846';
function next(s){return s.replaceAll('1.1.4-fix3','__NEW__').replaceAll('Fix 3','__LABEL__').replaceAll('114-fix3','114-fix4').replaceAll('before-fix3','before-fix4').replaceAll('Fix-3','Fix-4').replaceAll('Fix3','Fix4').replaceAll('1.1.4-fix2','1.1.4-fix3').replaceAll('Fix 2','Fix 3').replaceAll('__NEW__','1.1.4-fix4').replaceAll('__LABEL__','Fix 4').replaceAll('1C49EF930CAFB137F7362AA33BCB1EB7E530382EF26AD01BF928D056D51EF145',base);}
const files=[['packaging/patch-1.1.4-fix3.nsi','packaging/patch-1.1.4-fix4.nsi'],['scripts/test-patch-1.1.4-fix3.ps1','scripts/test-patch-1.1.4-fix4.ps1'],['scripts/build-patch114-fix3-restart-fixture.ps1','scripts/build-patch114-fix4-restart-fixture.ps1']];
for(const [,dest]of files)if(fs.existsSync(dest))throw Error('Preserve '+dest);
for(const [source,dest]of files)fs.writeFileSync(dest,next(fs.readFileSync(source,'utf8')));
let build=fs.readFileSync('scripts/build-patch-1.1.0-fix1.ps1','utf8').replaceAll('1.1.0','1.1.4').replaceAll('110-fix1','114-fix4').replaceAll('114-fix1','114-fix4').replaceAll('before-fix1','before-fix4').replaceAll('Fix-1','Fix-4').replaceAll("edition='Fix 1'","edition='Fix 4'").replaceAll('BE1F54397500C15CB365D58B331E02D6405C87031ACBDC3886C30DB6731CFCAB',base);
build=build.replace("releases\\1.1.4\\deck-studio.exe","releases\\1.1.4-fix3\\deck-studio.exe").replaceAll('1.1.4-fix1','1.1.4-fix4').replaceAll("baseVersion='1.1.4'","baseVersion='1.1.4 Fix 3'");
build=build.replace("if ($template -notmatch 'game-monitor-2.6.0\\\\PresentMon.exe')", "if ($template -notmatch 'DeckShortcut.exe')");
const begin=build.indexOf("$gameDir =");
const end=build.indexOf("Get-Content -LiteralPath",begin);
build=build.slice(0,begin)+`$keyboard = Join-Path $root 'src-tauri\\keyboard\\DeckShortcut.exe'
Copy-Item -LiteralPath $keyboard -Destination $release
$cleanup = Join-Path $build 'DeckPatchCleanup.exe'
& "$env:WINDIR\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$cleanup" (Join-Path $root 'packaging\\patch-backup-cleanup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar limpeza' }
$uninstallerBaseHash = (Get-FileHash -LiteralPath (Join-Path $root 'releases\\1.1.4-fix3\\uninstall.exe')).Hash
$uninstallerHash = (Get-FileHash -LiteralPath $uninstaller).Hash
$candidateHash = (Get-FileHash -LiteralPath $candidate).Hash
$patch = Join-Path $output 'DeckStudio-1.1.4-Patch-Fix-4-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /V2 /INPUTCHARSET UTF8 "/DNEW_UNINSTALLER=$uninstaller" "/DKEYBOARD_HELPER=$keyboard" "/DPROCESS_HELPER=$helper" "/DCLEANUP_HELPER=$cleanup" "/DCANDIDATE_HASH=$candidateHash" "/DBASE_HASH=$baseHash" "/DUNINSTALLER_HASH=$uninstallerBaseHash" "/DNEW_UNINSTALLER_HASH=$uninstallerHash" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\\patch-1.1.4-fix4.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch' }
[ordered]@{version='1.1.4';edition='Fix 4';baseVersion='1.1.4 Fix 3';baseSha256=$baseHash;candidateSha256=$candidateHash;uninstallerSha256=$uninstallerHash;keyboardSha256=(Get-FileHash -LiteralPath $keyboard).Hash;patchSha256=(Get-FileHash -LiteralPath $patch).Hash;build=$build} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $release 'BASE.json') -Encoding utf8
`+build.slice(end);
fs.writeFileSync('scripts/build-patch-1.1.4-fix4.ps1',build,{flag:'wx'});
