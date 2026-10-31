param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$sensors = Join-Path $root 'src-tauri\sensors'
$setup = Join-Path $sensors 'DeckSensors-Service-Setup.exe'
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DSENSOR_DIR=$sensors" "/DSERVICE_SETUP=$setup" (Join-Path $root 'packaging\sensor-service.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar o serviço de sensores.' }
Get-FileHash -LiteralPath $setup -Algorithm SHA256
