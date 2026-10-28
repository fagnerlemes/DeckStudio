param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference='Stop'
$projectRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$basePath=Join-Path $projectRoot 'releases\0.4.3\deck-studio.exe'
$newPath=Join-Path $projectRoot 'output\0.4.4\DeckStudio.exe'
if((Get-FileHash -LiteralPath $basePath -Algorithm SHA256).Hash -ne 'F69314EE2D38974A3AB4B65CB4AF2EFC4B2C7E242892ED647CA431482A0BF135'){throw 'A base instalada 0.4.3 foi alterada. Execute test-release-0.4.4.ps1 -StageOnly.'}
if((Get-Item -LiteralPath $newPath).VersionInfo.FileVersion -ne '0.4.4'){throw 'Compile e prepare a versão 0.4.4 antes de gerar o patch.'}
$buildDir=Join-Path $projectRoot ('test-results\patch-build-'+[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $buildDir -Force | Out-Null
$outputDir=Join-Path $projectRoot 'output\0.4.4'
$delta=Join-Path $buildDir 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $basePath $newPath $delta
if($LASTEXITCODE -ne 0){throw 'Falha ao gerar delta.'}
$patch=Join-Path $outputDir 'DeckStudio-Patch-0.4.3-para-0.4.4-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $projectRoot 'packaging\patch-0.4.3-0.4.4.nsi')
if($LASTEXITCODE -ne 0){throw 'Falha ao empacotar patch.'}
Get-FileHash -LiteralPath $patch -Algorithm SHA256
