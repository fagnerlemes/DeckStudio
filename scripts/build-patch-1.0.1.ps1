param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$base = Join-Path $root 'releases\1.0.0\deck-studio.exe'
$candidate = Join-Path $root 'releases\1.0.1\deck-studio.exe'
if ((Get-FileHash -LiteralPath $base).Hash -ne 'E9F43868A35734FB1C51B57A5A2B1ABB9C152428D913B2DF8A5FB62C3F1A79F8') { throw 'Base oficial 1.0.0 divergente.' }
if ((Get-Item -LiteralPath $candidate).VersionInfo.FileVersion -ne '1.0.1') { throw 'Candidata instalada inválida.' }
$build = Join-Path $root ('test-results\patch101-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $build -Force | Out-Null
$delta = Join-Path $build 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $base $candidate $delta
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar delta.' }
$patch = Join-Path $root 'output\1.0.1\DeckStudio-Patch-1.0.0-para-1.0.1-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" "/DNEW_UNINSTALLER=$(Join-Path $root 'releases\1.0.1\uninstall.exe')" (Join-Path $root 'packaging\patch-1.0.0-1.0.1.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch.' }
Get-FileHash -LiteralPath $patch -Algorithm SHA256
