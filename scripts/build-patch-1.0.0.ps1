param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference='Stop'
$projectRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$basePath=Join-Path $projectRoot 'releases\0.5.0\deck-studio.exe'
$newPath=Join-Path $projectRoot 'output\1.0.0\DeckStudio.exe'
if((Get-FileHash -LiteralPath $basePath -Algorithm SHA256).Hash -ne '392C0E5A88A69761D4CAFB47595E10C4F76B7A9F331F38825F3632E2D6BEDF47'){throw 'A base instalada 0.5.0 foi alterada. Execute test-release-1.0.0.ps1 -StageOnly.'}
if((Get-Item -LiteralPath $newPath).VersionInfo.FileVersion -ne '1.0.0'){throw 'Compile e prepare a versão 1.0.0 antes de gerar o patch.'}
$buildDir=Join-Path $projectRoot ('test-results\patch-build-'+[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $buildDir -Force | Out-Null
$outputDir=Join-Path $projectRoot 'output\1.0.0'
$delta=Join-Path $buildDir 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $basePath $newPath $delta
if($LASTEXITCODE -ne 0){throw 'Falha ao gerar delta.'}
$patch=Join-Path $outputDir 'DeckStudio-Patch-0.5.0-para-1.0.0-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" "/DNEW_UNINSTALLER=$(Join-Path $projectRoot 'releases\1.0.0\uninstall.exe')" "/DSENSOR_DATA=$(Join-Path $projectRoot 'src-tauri\sensors')" (Join-Path $projectRoot 'packaging\patch-0.5.0-1.0.0.nsi')
if($LASTEXITCODE -ne 0){throw 'Falha ao empacotar patch.'}
Get-FileHash -LiteralPath $patch -Algorithm SHA256
