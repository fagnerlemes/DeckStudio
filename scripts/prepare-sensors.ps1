param([string]$Dotnet = (Join-Path $PSScriptRoot '..\tools\dotnet\dotnet.exe'))
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if(!(Test-Path -LiteralPath $Dotnet)){$Dotnet='dotnet'}
$env:DOTNET_CLI_HOME=Join-Path $root 'tools\dotnet-home'
$env:DOTNET_CLI_TELEMETRY_OPTOUT='1'
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1'
$env:NUGET_PACKAGES=Join-Path $root 'tools\nuget'
& $Dotnet restore (Join-Path $root 'sensor-reader\DeckSensors.csproj') --locked-mode
if($LASTEXITCODE -ne 0){throw 'Falha ao restaurar dependências fixadas do leitor.'}
& (Join-Path $PSScriptRoot 'build-sensors.ps1') -Dotnet $Dotnet
$driver=Join-Path $root 'src-tauri\sensors\PawnIO_setup.exe'
if(!(Test-Path -LiteralPath $driver)){
 Invoke-WebRequest 'https://raw.githubusercontent.com/LibreHardwareMonitor/LibreHardwareMonitor/v0.9.6/LibreHardwareMonitor/Resources/PawnIO_setup.exe' -OutFile $driver
}
if((Get-FileHash -LiteralPath $driver).Hash -ne 'A3A46226C5E2824F4CDD42BE0EECBABFC672C86F7889710F5AB1E6AD385B47A0'){throw 'Hash do driver divergente.'}
if((Get-AuthenticodeSignature -LiteralPath $driver).Status -ne 'Valid'){throw 'Assinatura do driver inválida.'}
Get-ChildItem -LiteralPath (Join-Path $root 'third-party') -File | Copy-Item -Destination (Join-Path $root 'src-tauri\sensors')
& (Join-Path $PSScriptRoot 'build-sensor-service.ps1')
Write-Output 'Leitor e instalador do serviço compilados; driver verificado. Nada foi instalado.'
