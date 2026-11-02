param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$baseHash = '47AC7E672B745DACB18F602017F61CE0F2FDC25F65F1CC2F1AF3E57FFEB66FA4'
$base = Join-Path $root 'releases\1.1.4\deck-studio.exe'
if ((Get-FileHash -LiteralPath $base).Hash -ne $baseHash) { throw 'Base 1.1.4 oficial divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.4\uninstall.exe')).Hash -ne 'CACAA67BCC828C92227FEF92B28FD61DA341D225D6F076B699B9CF5C579ADC54') { throw 'Desinstalador base divergente.' }
$release = Join-Path $root 'releases\1.1.4-fix1'
$output = Join-Path $root 'output\1.1.4-fix1'
if (Test-Path -LiteralPath (Join-Path $release 'BASE.json')) { throw 'Candidata ja arquivada. Preserve-a.' }
$source = Join-Path $root 'src-tauri\target\release\deck-studio.exe'
if ([IO.File]::ReadAllText((Join-Path $root 'src\version.ts')) -notmatch 'Fix 1') { throw 'Atualize o rotulo para Fix 1 e compile a release antes de empacotar.' }
if ((Get-Item -LiteralPath $source).LastWriteTimeUtc -lt (Get-Item -LiteralPath (Join-Path $root 'src\version.ts')).LastWriteTimeUtc) { throw 'Release anterior a alteracao do rotulo. Recompile.' }
if ((Get-Item -LiteralPath $source).VersionInfo.FileVersion -ne '1.1.4') { throw 'Versao inesperada.' }
$build = Join-Path $root ('test-results\patch114-fix1-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $release,$output,$build -Force | Out-Null
$candidate = Join-Path $release 'deck-studio.exe'
$bytes = [IO.File]::ReadAllBytes($source)
$marker = '__TAURI_BUNDLE_TYPE_VAR_UNK'
$positions = @([regex]::Matches([Text.Encoding]::ASCII.GetString($bytes), [regex]::Escape($marker)))
if ($positions.Count -ne 1) { throw 'Compile com --no-bundle. Marcador inesperado.' }
$replacement = [Text.Encoding]::ASCII.GetBytes('__TAURI_BUNDLE_TYPE_VAR_NSS')
[Array]::Copy($replacement,0,$bytes,$positions[0].Index,$replacement.Length)
[IO.File]::WriteAllBytes($candidate,$bytes)
# No resource/install-layout changes: retain the exact 1.1.4 oficial uninstaller.
Copy-Item -LiteralPath (Join-Path $root 'releases\1.1.4\uninstall.exe') -Destination $release
$helper = Join-Path $build 'DeckPatchProcess.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar auxiliar.' }
$cleanupHelper = Join-Path $build 'DeckPatchCleanup.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$cleanupHelper" (Join-Path $root 'packaging\patch-backup-cleanup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar limpeza dos backups.' }
$candidateHash = (Get-FileHash -LiteralPath $candidate).Hash
$uninstallerHash = (Get-FileHash -LiteralPath (Join-Path $release 'uninstall.exe')).Hash
$delta = Join-Path $build 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $base $candidate $delta
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar delta.' }
$patch = Join-Path $output 'DeckStudio-1.1.4-Patch-Fix-1-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /V2 /INPUTCHARSET UTF8 "/DPROCESS_HELPER=$helper" "/DCLEANUP_HELPER=$cleanupHelper" "/DCANDIDATE_HASH=$candidateHash" "/DBASE_HASH=$baseHash" "/DUNINSTALLER_HASH=$uninstallerHash" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.1.4-fix1.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch.' }
[ordered]@{version='1.1.4';edition='Fix 1';baseVersion='1.1.4 oficial';baseSha256=$baseHash;candidateSha256=(Get-FileHash -LiteralPath $candidate).Hash;uninstallerSha256=(Get-FileHash -LiteralPath (Join-Path $release 'uninstall.exe')).Hash;patchSha256=(Get-FileHash -LiteralPath $patch).Hash;build=$build} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $release 'BASE.json') -Encoding utf8
Get-Content -LiteralPath (Join-Path $release 'BASE.json')
