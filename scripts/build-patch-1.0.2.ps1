param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$base = Join-Path $root 'releases\1.0.1\deck-studio.exe'
$candidate = Join-Path $root 'releases\1.0.2\deck-studio.exe'
if ((Get-FileHash -LiteralPath $base).Hash -ne 'CE902F1D63DE3C246EF0EB0A85B2FDB401DF7E741A02E99BEA2B7F53F31DA000') { throw 'Base oficial 1.0.1 divergente.' }
if ((Get-Item -LiteralPath $candidate).VersionInfo.FileVersion -ne '1.0.2') { throw 'Candidata instalada inválida.' }
$build = Join-Path $root ('test-results\patch102-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $build -Force | Out-Null
$delta = Join-Path $build 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $base $candidate $delta
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar delta.' }
$patch = Join-Path $root 'output\1.0.2\DeckStudio-Patch-1.0.1-para-1.0.2-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" "/DNEW_UNINSTALLER=$(Join-Path $root 'releases\1.0.2\uninstall.exe')" (Join-Path $root 'packaging\patch-1.0.1-1.0.2.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch.' }
Get-FileHash -LiteralPath $patch -Algorithm SHA256
