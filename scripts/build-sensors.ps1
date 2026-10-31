param([string]$Dotnet = (Join-Path $PSScriptRoot '..\tools\dotnet\dotnet.exe'))
$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (!(Test-Path -LiteralPath $Dotnet)) { $Dotnet = 'dotnet' }
$env:DOTNET_CLI_HOME = Join-Path $projectRoot 'tools\dotnet-home'
$env:NUGET_PACKAGES = Join-Path $projectRoot 'tools\nuget'
$env:DOTNET_NOLOGO = '1'
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
& $Dotnet publish (Join-Path $projectRoot 'sensor-reader\DeckSensors.csproj') -c Release -o (Join-Path $projectRoot 'src-tauri\sensors') --no-restore
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o leitor integrado de sensores.' }
