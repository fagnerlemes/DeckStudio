$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$checks = [Collections.Generic.List[string]]::new()
if ([Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Este teste deve rodar sem elevação.' }
function Read-Sensors {
 $info = [Diagnostics.ProcessStartInfo]::new()
 $info.FileName = Join-Path $root 'src-tauri\sensors\DeckSensors.exe'
 $info.UseShellExecute = $false
 $info.CreateNoWindow = $true
 $info.RedirectStandardInput = $true
 $info.RedirectStandardOutput = $true
 $info.StandardOutputEncoding = [Text.Encoding]::UTF8
 $process = [Diagnostics.Process]::Start($info)
 try {
  for ($i = 0; $i -lt 15; $i++) {
   $process.StandardInput.WriteLine('sample')
   $process.StandardInput.Flush()
   $pending = $process.StandardOutput.ReadLineAsync()
   if (!$pending.Wait(5000)) { throw 'Leitor não respondeu.' }
   $sample = $pending.Result | ConvertFrom-Json
   if (!$sample.serviceInstalled) { throw 'Leitor não encontrou o serviço.' }
   if (@($sample.sensors | Where-Object { $_.id -match 'cpu' }).Count -gt 0) { return $sample }
   Start-Sleep -Milliseconds 1500
  }
  throw ('CPU não retornou: ' + ($sample | ConvertTo-Json -Compress -Depth 4))
 } finally {
  $process.StandardInput.WriteLine('close')
  $process.StandardInput.Close()
  if (!$process.WaitForExit(5000)) { $process.Kill() }
  $process.Dispose()
 }
}
$first = Read-Sensors
$checks.Add('Cliente sem privilégios recebeu temperaturas reais da CPU pelo serviço.')
$second = Read-Sensors
$checks.Add('Leitor fechado e reaberto recebeu temperaturas sem UAC ou nova autorização.')
Write-Output 'Clientes independentes aprovados. Aguardando 35 segundos para verificar retomada após inatividade.'
Start-Sleep -Seconds 35
$third = Read-Sensors
$checks.Add('Leitura retomada após mais de 30 segundos sem clientes.')
[ordered]@{passed=$true;checks=$checks;samples=@($first,$second,$third)} | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $root 'test-results\sensor-service-client.json') -Encoding utf8
Write-Output ($checks -join "`n")
