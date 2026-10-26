param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference='Stop'
$projectRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$basePath=Join-Path $projectRoot 'output\0.3.0\DeckStudio.exe'
$newPath=Join-Path $projectRoot 'output\0.4.0\DeckStudio.exe'
if((Get-FileHash -LiteralPath $basePath -Algorithm SHA256).Hash -ne 'C396651A1D6CD5845B226C9E5EB98ACB912B1CBE07B494E726D867A158DC2D9F'){throw 'A base 0.3.0 foi alterada.'}
if((Get-Item -LiteralPath $newPath).VersionInfo.FileVersion -ne '0.4.0'){throw 'Compile a versão 0.4.0 antes de gerar o patch.'}
$buildDir=Join-Path $projectRoot ('test-results\patch-build-'+[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $buildDir -Force | Out-Null
$outputDir=Join-Path $projectRoot 'output\0.4.0'
New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
$installedBase=Join-Path $projectRoot 'releases\0.3.0\deck-studio.exe'
if((Get-FileHash -LiteralPath $installedBase -Algorithm SHA256).Hash -ne '0D2E0FAC331865FCF6B6725C462BC750A4EBF05FA97E2B6E299BC841C2DBF462'){throw 'Base instalada 0.3.0 inválida. Execute test-release.ps1 -StageOnly com os instaladores oficiais.'}
$delta=Join-Path $buildDir 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $basePath $newPath $delta
if($LASTEXITCODE -ne 0){throw 'Falha ao gerar delta.'}
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $installedBase $newPath $delta
if($LASTEXITCODE -ne 0){throw 'Falha ao gerar delta para a versão instalada.'}
$patch=Join-Path $outputDir 'DeckStudio-Patch-0.3.0-para-0.4.0-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $projectRoot 'packaging\patch-0.3.0-0.4.0.nsi')
if($LASTEXITCODE -ne 0){throw 'Falha ao empacotar patch.'}
Get-FileHash -LiteralPath $patch -Algorithm SHA256


