param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$bases = @('1.1.5','1.1.6','1.1.7','1.1.8','1.1.8-rev2','1.1.8-rev3','1.1.8-rev4','1.1.8-rev5','1.1.9')
$expectedHashes = @('0DA6BC366CDCE18DE2C09D3BE4220F21B8A738B4E37BACB3AC4F52AEC1235150','34CB27F08562C28181784D51F148038307856878EE85CF4207E611C356741A2C','9418DAADF4CB2C5307DF876B6A754D40243FFCC21E1F52BFF565A410F0B4D044','8BB0C65D5D49163403CB5FC7EC8C5558B078DFAF92FDF74B810021EAFF4CB5E6','B814341AB4F27CFD36AEDFE96D66D4D6286E525F05DAF13FA4D7F56E3956536B','A7D38EBA2B073B85A99B5F9914AA06CEF7752D09BF02FBB0F057A44FEBA923BC','085762E039BB8A1348915DA9625164B9C83E29D8F327DEC69CE4C2DF61B8A0D7','6BC2F0398023ADA32C29543795F0BAB4393D05DEC05078BB23E6E1F638C71A0F','A55F84B1EF51CAECA5985133CBF78CDBB1EF7465F1216DEE7353EBB34BA305DE')
for ($i=0; $i -lt $bases.Count; $i++) {
 if ((Get-FileHash -LiteralPath (Join-Path $root ('releases\'+$bases[$i]+'\deck-studio.exe'))).Hash -ne $expectedHashes[$i]) { throw 'Base divergente.' }
 if ((Get-FileHash -LiteralPath (Join-Path $root ('releases\'+$bases[$i]+'\uninstall.exe'))).Hash -ne '4C2D8278A4F6DC3D1256E9D262F145EE64B3EB082D1E263D05D6F49FEC93192C') { throw 'Desinstalador divergente.' }
}
$baseHash = $expectedHashes -join '|'
if ((Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.5\uninstall.exe')).Hash -ne '4C2D8278A4F6DC3D1256E9D262F145EE64B3EB082D1E263D05D6F49FEC93192C') { throw 'Desinstalador base divergente.' }
$release = Join-Path $root 'releases\1.2.0'
$output = Join-Path $root 'output\1.2.0'
if (Test-Path -LiteralPath (Join-Path $release 'BASE.json')) { throw 'Candidata ja arquivada. Preserve-a.' }
$source = Join-Path $root 'src-tauri\target\release\deck-studio.exe'
if ((Get-Item -LiteralPath $source).LastWriteTimeUtc -lt (Get-Item -LiteralPath (Join-Path $root 'src\version.ts')).LastWriteTimeUtc) { throw 'Release anterior a alteracao do rotulo. Recompile.' }
if ((Get-Item -LiteralPath $source).VersionInfo.FileVersion -ne '1.2.0') { throw 'Versao inesperada.' }
$build = Join-Path $root ('test-results\patch120-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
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
$patch = Join-Path $output 'DeckStudio-1.2.0-Patch-Atual-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /V2 /INPUTCHARSET UTF8 "/DPROCESS_HELPER=$helper" "/DCLEANUP_HELPER=$cleanupHelper" "/DCANDIDATE_HASH=$candidateHash" "/DBASE_HASH=$baseHash" "/DUNINSTALLER_HASH=$uninstallerHash" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.2.0.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch.' }
[ordered]@{version='1.2.0';revision=1;baseVersions=$bases;baseSha256=$baseHash;candidateSha256=(Get-FileHash -LiteralPath $candidate).Hash;uninstallerSha256=(Get-FileHash -LiteralPath (Join-Path $release 'uninstall.exe')).Hash;patchSha256=(Get-FileHash -LiteralPath $patch).Hash;build=$build} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $release 'BASE.json') -Encoding utf8
Get-Content -LiteralPath (Join-Path $release 'BASE.json')


