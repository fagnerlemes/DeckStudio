# Patch 1.2.3 Revisao 2: delta binario sobre duas bases exatas:
#   1) deck-studio.exe do instalador completo 1.2.2 (releases\1.2.2-installer)
#   2) primeiro build da 1.2.3, instalado pelo primeiro patch (releases\1.2.3)
# Pre-requisito: `npm run package`. Nao instala nem publica nada.
param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$bases = @(
  @{ dir = 'releases\1.2.2-installer'; hash = '02AF55F26FCEC781B7CAFADBCBB940FC24E45FE572EAB4B77953BBCD6D2A9A18' },
  @{ dir = 'releases\1.2.3'; hash = 'A8D01270F87C5C958DF522F4E54E7A7C5C81284D7FC6ECAD2B9C9F036D15101C' }
)
$uninstallerHash = '7671C9E0DA236C3C662E3F7FDC132830A87E2C19493A92BE6EF260A3805F69E4'
foreach ($b in $bases) {
  if ((Get-FileHash -LiteralPath (Join-Path $root ($b.dir + '\deck-studio.exe'))).Hash -ne $b.hash) { throw "Base divergente: $($b.dir)" }
  if ((Get-FileHash -LiteralPath (Join-Path $root ($b.dir + '\uninstall.exe'))).Hash -ne $uninstallerHash) { throw "Desinstalador divergente: $($b.dir)" }
}
$baseHash = ($bases | ForEach-Object { $_.hash }) -join '|'
$release = Join-Path $root 'releases\1.2.3-rev2'
$output = Join-Path $root 'output\1.2.3-rev2-patch'
if (Test-Path -LiteralPath (Join-Path $release 'BASE.json')) { throw 'Candidata ja arquivada. Preserve-a ou apague manualmente.' }
$source = Join-Path $root 'src-tauri\target\release\deck-studio.exe'
if ((Get-Item -LiteralPath $source).VersionInfo.FileVersion -ne '1.2.3') { throw 'Versao inesperada do executavel.' }
$bytes = [IO.File]::ReadAllBytes($source)
$text = [Text.Encoding]::ASCII.GetString($bytes)
# O `tauri build` marca como NSIS apenas a copia de dentro do instalador; troca-se UNK por NSS.
$positions = @([regex]::Matches($text, '__TAURI_BUNDLE_TYPE_VAR_UNK'))
if ($positions.Count -ne 1) { throw 'Marcador de pacote inesperado. Execute npm run package e use o exe de target/release.' }
$replacement = [Text.Encoding]::ASCII.GetBytes('__TAURI_BUNDLE_TYPE_VAR_NSS')
[Array]::Copy($replacement, 0, $bytes, $positions[0].Index, $replacement.Length)
$build = Join-Path $root ('test-results\patch123rev2-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $release,$output,$build -Force | Out-Null
$candidate = Join-Path $release 'deck-studio.exe'
[IO.File]::WriteAllBytes($candidate, $bytes)
# Prova de origem: identica ao exe de dentro do instalador completo 1.2.3.
$installer = Join-Path $root 'src-tauri\target\release\bundle\nsis\Deck Studio_1.2.3_x64-setup.exe'
$extract = Join-Path $build 'installer-exe'
& "$env:ProgramFiles\7-Zip\7z.exe" x -y "-o$extract" $installer deck-studio.exe | Out-Null
if ((Get-FileHash -LiteralPath (Join-Path $extract 'deck-studio.exe')).Hash -ne (Get-FileHash -LiteralPath $candidate).Hash) { throw 'Candidata diferente do executavel do instalador 1.2.3.' }
Copy-Item -LiteralPath (Join-Path $root 'releases\1.2.2-installer\uninstall.exe') -Destination $release
$helper = Join-Path $build 'DeckPatchProcess.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar auxiliar.' }
$cleanupHelper = Join-Path $build 'DeckPatchCleanup.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$cleanupHelper" (Join-Path $root 'packaging\patch-backup-cleanup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar limpeza dos backups.' }
$candidateHash = (Get-FileHash -LiteralPath $candidate).Hash
$delta = Join-Path $build 'update.pat'
foreach ($b in $bases) {
  & (Join-Path $NsisRoot 'Bin\GenPat.exe') (Join-Path $root ($b.dir + '\deck-studio.exe')) $candidate $delta | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Falha ao gerar delta para $($b.dir)." }
}
$patch = Join-Path $output 'DeckStudio-1.2.3-Patch-Rev2-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /V2 /INPUTCHARSET UTF8 "/DPROCESS_HELPER=$helper" "/DCLEANUP_HELPER=$cleanupHelper" "/DCANDIDATE_HASH=$candidateHash" "/DBASE_HASH=$baseHash" "/DUNINSTALLER_HASH=$uninstallerHash" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.2.3-rev2.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch.' }
[ordered]@{version='1.2.3';revision=2;baseVersions=@('1.2.2 (instalador completo)','1.2.3 (primeiro build, via primeiro patch)');baseSha256=$baseHash;candidateSha256=$candidateHash;uninstallerSha256=$uninstallerHash;patchSha256=(Get-FileHash -LiteralPath $patch).Hash;patchBytes=(Get-Item -LiteralPath $patch).Length;build=$build} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $release 'BASE.json') -Encoding utf8
Get-Content -LiteralPath (Join-Path $release 'BASE.json')
