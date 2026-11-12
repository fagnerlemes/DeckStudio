// One-time release preparation. Historical 1.1.4 distributions remain intact.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const read=p=>fs.readFile(p,'utf8');
const write=(p,s)=>fs.writeFile(p,s);
const replace=(s,a,b)=>{if(!s.includes(a))throw Error(`Missing replacement: ${a}`);return s.replace(a,b);};
for(const p of ['scripts/build-patch-1.1.5.ps1','packaging/patch-1.1.5.nsi']){
 try{await fs.access(p);throw Error(`Already prepared: ${p}`);}catch(e){if(e.code!=='ENOENT')throw e;}
}
for(const p of ['package.json','package-lock.json','src-tauri/tauri.conf.json']){
 let s=await read(p);s=s.replaceAll('"version": "1.1.4"','"version": "1.1.5"');await write(p,s);
}
for(const p of ['src-tauri/Cargo.toml','src-tauri/Cargo.lock']){
 let s=await read(p);s=replace(s,'name = "deck-studio"\nversion = "1.1.4"','name = "deck-studio"\nversion = "1.1.5"');await write(p,s);
}
const versions=['1.1.4','1.1.4-fix1','1.1.4-fix2','1.1.4-fix3'];
const hashes=[];for(const v of versions){hashes.push(createHash('sha256').update(await fs.readFile(`releases/${v}/deck-studio.exe`)).digest('hex').toUpperCase());}
let build=await read('scripts/build-patch-1.1.4-fix4.ps1');
build=replace(build,build.slice(build.indexOf('$baseHash ='),build.indexOf('$release =')),
 `$bases = @(${versions.map(v=>`'${v}'`).join(',')})\n$expectedHashes = @(${hashes.map(v=>`'${v}'`).join(',')})\nfor ($i=0; $i -lt $bases.Count; $i++) {\n if ((Get-FileHash -LiteralPath (Join-Path $root ('releases\\'+$bases[$i]+'\\deck-studio.exe'))).Hash -ne $expectedHashes[$i]) { throw 'Base divergente.' }\n if ((Get-FileHash -LiteralPath (Join-Path $root ('releases\\'+$bases[$i]+'\\uninstall.exe'))).Hash -ne 'CACAA67BCC828C92227FEF92B28FD61DA341D225D6F076B699B9CF5C579ADC54') { throw 'Desinstalador base divergente.' }\n}\n$baseHash = $expectedHashes -join '|'\n`);
build=build.replaceAll('1.1.4-fix4','1.1.5').replaceAll('patch114-fix4','patch115').replaceAll('Deck Studio_1.1.4_x64','Deck Studio_1.1.5_x64').replaceAll("-ne '1.1.4'","-ne '1.1.5'").replaceAll('DeckStudio-1.1.4-Patch-Fix-4-x64.exe','DeckStudio-1.1.5-Patch-x64.exe');
build=replace(build,"& (Join-Path $NsisRoot 'Bin\\GenPat.exe') $base $candidate $delta\nif ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar delta.' }", "foreach ($baseVersion in $bases) {\n $base = Join-Path $root ('releases\\'+$baseVersion+'\\deck-studio.exe')\n & (Join-Path $NsisRoot 'Bin\\GenPat.exe') $base $candidate $delta\n if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar delta.' }\n}");
build=replace(build,"version='1.1.4';edition='Fix 4';baseVersion='1.1.4 Fix 3'","version='1.1.5';edition='Publica';baseVersions=$bases");
await write('scripts/build-patch-1.1.5.ps1',build);
let nsi=(await read('packaging/patch-1.1.4-fix4.nsi')).replaceAll('1.1.4-before-fix4','1.1.4-before-1.1.5');
nsi=nsi.replaceAll('Deck Studio 1.1.4','Deck Studio 1.1.5').replaceAll('Patch Fix 4','Patch de atualização').replaceAll('1.1.4.0','1.1.5.0').replaceAll('Este Fix','Esta atualização').replaceAll('1.1.4 Fix 3','1.1.4 oficial ou Fix 1, 2 ou 3');
nsi=replace(nsi,'VIAddVersionKey "FileDescription" "Atalhos preservados e restauracao de aplicativos da bandeja"','VIAddVersionKey "FileDescription" "Atualizacao do Deck Studio para 1.1.5"');
nsi=replace(nsi,'IntCmp $1 262144 0 cleanup cleanup','IntCmp $1 327680 0 cleanup cleanup');
nsi=replace(nsi,'ReadRegStr $INSTDIR HKCU "Software\\fagnerlemes\\Deck Studio" ""','ReadRegStr $INSTDIR HKCU "Software\\fagnerlemes\\Deck Studio" ""');
nsi=replace(nsi,'DetailPrint "Patch de atualização aplicado. Dados e sensores preservados."',`ReadRegStr $3 HKCU "Software\\fagnerlemes\\Deck Studio" ""\n \${If} $3 == $INSTDIR\n  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Deck Studio" "DisplayVersion" "1.1.5"\n \${EndIf}\n DetailPrint "Deck Studio 1.1.5 aplicado. Dados e sensores preservados."`);
// Replacement above also touched the base description; retain the actual base number.
nsi=nsi.replace('Esta pasta não contém o Deck Studio 1.1.5 Fix 3.','Esta pasta não contém o Deck Studio 1.1.4 compatível.');
nsi=nsi.replaceAll('Deck Studio 1.1.5 oficial ou Fix 1, 2 ou 3','Deck Studio 1.1.4 oficial ou Fix 1, 2 ou 3');
await write('packaging/patch-1.1.5.nsi',nsi);
let fixture=await read('scripts/build-patch114-fix4-restart-fixture.ps1');
fixture=fixture.replaceAll('1.1.4-fix4','1.1.5').replaceAll('patch114-fix4','patch115').replaceAll('Patch114Fix4','Patch115').replaceAll('1.1.4-before-fix4','1.1.4-before-1.1.5');
// Fixture starts from a current debug binary, so source version check is 1.1.5.
fixture=replace(fixture,'$patch = Join-Path $dir \'patch.exe\'',`$fixtureNsi = Join-Path $dir 'fixture.nsi'\n$nsiText = [IO.File]::ReadAllText((Join-Path $root 'packaging\\patch-1.1.5.nsi')).Replace('IntCmp $1 262144 0 failed failed','IntCmp $1 327680 0 failed failed')\n[IO.File]::WriteAllText($fixtureNsi,$nsiText,[Text.UTF8Encoding]::new($false))\n$patch = Join-Path $dir 'patch.exe'`);
fixture=fixture.replace("(Join-Path $root 'packaging\\patch-1.1.5.nsi')\nif ($LASTEXITCODE", "$fixtureNsi\nif ($LASTEXITCODE");
await write('scripts/build-patch115-restart-fixture.ps1',fixture);
console.log({version:'1.1.5',bases:versions,hashes});
