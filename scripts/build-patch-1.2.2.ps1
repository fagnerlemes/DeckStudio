param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$bases = @('1.2.0','1.2.0-fix1','1.2.0-fix2','1.2.0-fix3','1.2.0-fix4','1.2.0-fix5','1.2.1','1.2.1-rev2')
$expectedHashes = @('1456F6ED9DE5ADE4E733923DCCC62069C5252F2DB17E0F2D10889987F7F86BCD','8B397D31F1AC03AAD3D1A48C2D9B241D9668BC187524A7542858689CF0B87BC0','046AD987432AC628AB44A80BFAEB0A93F644336DD26AAD6DDD28AD204F148DC5','CEEFB408196BA50B8A338F0583E2D02394F17C43FE68D5B359D01B49BC985194','1269855E2D53CF9428B022A5CEE881CF873C95B5A222E48409E60CBE646A97A2','CE07FCA21948BC65F56760864524FD35974DB905E254DDCB7BABCDA18DECDCA2','253BE5C976C2950AFD4D979375F6CAB35B3FC224ED6435C68869AE05B1CDA966','E3D06773AD681E21BDA7506FDA1B995256470AEDDAF1EC25D1A75A780CD95FE7')
for ($i=0; $i -lt $bases.Count; $i++) {
 if ((Get-FileHash -LiteralPath (Join-Path $root ('releases\'+$bases[$i]+'\deck-studio.exe'))).Hash -ne $expectedHashes[$i]) { throw 'Base divergente.' }
 if ((Get-FileHash -LiteralPath (Join-Path $root ('releases\'+$bases[$i]+'\uninstall.exe'))).Hash -ne '4C2D8278A4F6DC3D1256E9D262F145EE64B3EB082D1E263D05D6F49FEC93192C') { throw 'Desinstalador divergente.' }
}
$baseHash = $expectedHashes -join '|'
if ((Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.5\uninstall.exe')).Hash -ne '4C2D8278A4F6DC3D1256E9D262F145EE64B3EB082D1E263D05D6F49FEC93192C') { throw 'Desinstalador base divergente.' }
$release = Join-Path $root 'releases\1.2.2'
$output = Join-Path $root 'output\1.2.2'
if (Test-Path -LiteralPath (Join-Path $release 'BASE.json')) { throw 'Candidata ja arquivada. Preserve-a.' }
$source = Join-Path $root 'src-tauri\target\release\deck-studio.exe'
if ((Get-Item -LiteralPath $source).LastWriteTimeUtc -lt (Get-Item -LiteralPath (Join-Path $root 'src\version.ts')).LastWriteTimeUtc) { throw 'Release anterior a alteracao do rotulo. Recompile.' }
if ((Get-Item -LiteralPath $source).VersionInfo.FileVersion -ne '1.2.2') { throw 'Versao inesperada.' }
$build = Join-Path $root ('test-results\patch122-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $release,$output,$build -Force | Out-Null
$candidate = Join-Path $release 'deck-studio.exe'
$bytes = [IO.File]::ReadAllBytes($source)
$marker = '__TAURI_BUNDLE_TYPE_VAR_UNK'
$positions = @([regex]::Matches([Text.Encoding]::ASCII.GetString($bytes), [regex]::Escape($marker)))
if ($positions.Count -ne 1) { throw 'Compile com --no-bundle. Marcador inesperado.' }
$replacement = [Text.Encoding]::ASCII.GetBytes('__TAURI_BUNDLE_TYPE_VAR_NSS')
[Array]::Copy($replacement,0,$bytes,$positions[0].Index,$replacement.Length)
[IO.File]::WriteAllBytes($candidate,$bytes)
# No resource/install-layout changes: retain the exact 1.1.5 uninstaller.
Copy-Item -LiteralPath (Join-Path $root 'releases\1.1.5\uninstall.exe') -Destination $release
$helper = Join-Path $build 'DeckPatchProcess.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar auxiliar.' }
$cleanupHelper = Join-Path $build 'DeckPatchCleanup.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$cleanupHelper" (Join-Path $root 'packaging\patch-backup-cleanup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar limpeza dos backups.' }
$candidateHash = (Get-FileHash -LiteralPath $candidate).Hash
$uninstallerHash = (Get-FileHash -LiteralPath (Join-Path $release 'uninstall.exe')).Hash
$delta = Join-Path $build 'update.pat'
foreach ($baseVersion in $bases) {
 $base = Join-Path $root ('releases\'+$baseVersion+'\deck-studio.exe')
 & (Join-Path $NsisRoot 'Bin\GenPat.exe') $base $candidate $delta
 if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar delta.' }
}
$patch = Join-Path $output 'DeckStudio-1.2.2-Patch-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /V2 /INPUTCHARSET UTF8 "/DPROCESS_HELPER=$helper" "/DCLEANUP_HELPER=$cleanupHelper" "/DCANDIDATE_HASH=$candidateHash" "/DBASE_HASH=$baseHash" "/DUNINSTALLER_HASH=$uninstallerHash" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.2.2.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch.' }
[ordered]@{version='1.2.2';baseVersions=$bases;baseSha256=$baseHash;candidateSha256=(Get-FileHash -LiteralPath $candidate).Hash;uninstallerSha256=(Get-FileHash -LiteralPath (Join-Path $release 'uninstall.exe')).Hash;patchSha256=(Get-FileHash -LiteralPath $patch).Hash;build=$build} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $release 'BASE.json') -Encoding utf8
Get-Content -LiteralPath (Join-Path $release 'BASE.json')


