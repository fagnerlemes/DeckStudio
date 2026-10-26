param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference='Stop'
$projectRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$basePath=Join-Path $projectRoot 'releases\0.4.0\deck-studio.exe'
$newPath=Join-Path $projectRoot 'output\0.4.1\DeckStudio.exe'
if((Get-FileHash -LiteralPath $basePath -Algorithm SHA256).Hash -ne 'D1DE9BA7F526943850EF8F0C1CF07BD363E83363B7AC50BB4B8DADEE78C9A18F'){throw 'A base instalada 0.4.0 foi alterada. Execute test-release-0.4.1.ps1 -StageOnly.'}
if((Get-Item -LiteralPath $newPath).VersionInfo.FileVersion -ne '0.4.1'){throw 'Compile e prepare a versão 0.4.1 antes de gerar o patch.'}
$buildDir=Join-Path $projectRoot ('test-results\patch-build-'+[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $buildDir -Force | Out-Null
$outputDir=Join-Path $projectRoot 'output\0.4.1'
$delta=Join-Path $buildDir 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $basePath $newPath $delta
if($LASTEXITCODE -ne 0){throw 'Falha ao gerar delta.'}
$patch=Join-Path $outputDir 'DeckStudio-Patch-0.4.0-para-0.4.1-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $projectRoot 'packaging\patch-0.4.0-0.4.1.nsi')
if($LASTEXITCODE -ne 0){throw 'Falha ao empacotar patch.'}
Get-FileHash -LiteralPath $patch -Algorithm SHA256
