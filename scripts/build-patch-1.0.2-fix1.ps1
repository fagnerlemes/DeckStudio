param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$base = Join-Path $root 'releases\1.0.2\deck-studio.exe'
$source = Join-Path $root 'src-tauri\target\release\deck-studio.exe'
if ((Get-FileHash -LiteralPath $base).Hash -ne '29E1A262D3E485E4A2FCA205FD4E409A7B31E65C6FE95960244AB9B519C00710') { throw 'Base original 1.0.2 divergente.' }
if ((Get-Item -LiteralPath $source).VersionInfo.FileVersion -ne '1.0.2') { throw 'Build deve permanecer em 1.0.2.' }
$release = Join-Path $root 'releases\1.0.2-fix1'
$output = Join-Path $root 'output\1.0.2-fix1'
New-Item -ItemType Directory -Path $release,$output -Force | Out-Null
$candidate = Join-Path $release 'deck-studio.exe'
# Match Tauri's NSIS bundle marker without creating a full installer. Its updater
# reads this marker to select the Windows installer type for future updates.
$bytes = [IO.File]::ReadAllBytes($source)
$text = [Text.Encoding]::Latin1.GetString($bytes)
$unknown = '__TAURI_BUNDLE_TYPE_VAR_UNK'
$nsis = '__TAURI_BUNDLE_TYPE_VAR_NSS'
$positions = @([regex]::Matches($text, [regex]::Escape($unknown)))
if ($positions.Count -ne 1) { throw "Marcador de pacote inesperado: $($positions.Count). Compile com --no-bundle antes de preparar o patch." }
[Array]::Copy([Text.Encoding]::ASCII.GetBytes($nsis), 0, $bytes, $positions[0].Index, $nsis.Length)
[IO.File]::WriteAllBytes($candidate, $bytes)
$build = Join-Path $root ('test-results\patch102-fix1-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $build -Force | Out-Null
$delta = Join-Path $build 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $base $candidate $delta
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar delta.' }
$patch = Join-Path $output 'DeckStudio-1.0.2-Patch-Fix-1-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.0.2-fix1.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch.' }
[ordered]@{version='1.0.2';fix=1;baseSha256=(Get-FileHash -LiteralPath $base).Hash;candidateSha256=(Get-FileHash -LiteralPath $candidate).Hash;patchSha256=(Get-FileHash -LiteralPath $patch).Hash} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $release 'BASE.json') -Encoding utf8
Get-FileHash -LiteralPath $patch -Algorithm SHA256
