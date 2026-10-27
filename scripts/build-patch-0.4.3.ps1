param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference='Stop'
$projectRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$basePath=Join-Path $projectRoot 'releases\0.4.2\deck-studio.exe'
$newPath=Join-Path $projectRoot 'output\0.4.3\DeckStudio.exe'
if((Get-FileHash -LiteralPath $basePath -Algorithm SHA256).Hash -ne '054605A8D8177EDDBA707441F8C378EEB94518F94AF53DD041846F5B49BAB71C'){throw 'A base instalada 0.4.2 foi alterada. Execute test-release-0.4.3.ps1 -StageOnly.'}
if((Get-Item -LiteralPath $newPath).VersionInfo.FileVersion -ne '0.4.3'){throw 'Compile e prepare a versão 0.4.3 antes de gerar o patch.'}
$buildDir=Join-Path $projectRoot ('test-results\patch-build-'+[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $buildDir -Force | Out-Null
$outputDir=Join-Path $projectRoot 'output\0.4.3'
$delta=Join-Path $buildDir 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $basePath $newPath $delta
if($LASTEXITCODE -ne 0){throw 'Falha ao gerar delta.'}
$patch=Join-Path $outputDir 'DeckStudio-Patch-0.4.2-para-0.4.3-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $projectRoot 'packaging\patch-0.4.2-0.4.3.nsi')
if($LASTEXITCODE -ne 0){throw 'Falha ao empacotar patch.'}
Get-FileHash -LiteralPath $patch -Algorithm SHA256
