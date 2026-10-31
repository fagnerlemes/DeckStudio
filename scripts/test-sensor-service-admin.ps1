$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$reportPath = Join-Path $root 'test-results\sensor-service-admin.json'
$installedRoot = Join-Path $env:ProgramFiles 'Deck Studio Sensors'
$setup = Join-Path $root 'src-tauri\sensors\DeckSensors-Service-Setup.exe'
$checks = [Collections.Generic.List[string]]::new()
try {
 if (Get-Service -Name DeckStudioSensors -ErrorAction SilentlyContinue) { throw 'Serviço preexistente: teste não irá modificá-lo.' }
 if (Test-Path -LiteralPath $installedRoot) { throw 'Pasta preexistente: teste não irá modificá-la.' }
 function Install-TestService {
  $process = Start-Process -FilePath $setup -WindowStyle Hidden -PassThru
  if (!$process.WaitForExit(45000) -or $process.ExitCode -ne 0) { throw 'Instalação do serviço não concluiu.' }
  $service = Get-Service -Name DeckStudioSensors
  $service.WaitForStatus('Running', [TimeSpan]::FromSeconds(20))
 }
 Install-TestService
 $checks.Add('Instalador terminou; serviço iniciou.')
 $config = Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'"
 if ($config.StartMode -ne 'Auto' -or $config.StartName -ne 'LocalSystem' -or $config.PathName -ne ('"' + $installedRoot + '\DeckSensors.exe" --service')) { throw 'Configuração do serviço divergente.' }
 foreach ($file in @((Get-Item -LiteralPath $installedRoot)) + @(Get-ChildItem -LiteralPath $installedRoot -File)) {
  $acl = Get-Acl -LiteralPath $file.FullName
  if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne 'S-1-5-32-544') { throw "Proprietário inesperado: $($file.Name)" }
  foreach ($rule in $acl.Access) {
   $sid = $rule.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value
   if ($rule.AccessControlType -eq 'Allow' -and $sid -notin @('S-1-5-18','S-1-5-32-544') -and ([int]$rule.FileSystemRights -band 0xD0156)) { throw "Permissão de escrita indevida em $($file.Name): $sid" }
  }
 }
 $checks.Add('Início automático, caminho entre aspas em Program Files, proprietário Administradores e arquivos sem escrita por usuários conferidos.')
 $oldPid = $config.ProcessId
 Restart-Service -Name DeckStudioSensors
 (Get-Service -Name DeckStudioSensors).WaitForStatus('Running', [TimeSpan]::FromSeconds(20))
 $newPid = (Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId
 if ($oldPid -eq $newPid) { throw 'Reinicialização não recriou o processo.' }
 $checks.Add('Serviço reiniciado pelo Windows sem reinstalação.')
 # Only the service created by this test is removed. Its installer is fixed to
 # this exact protected path; the Deck application and PawnIO remain untouched.
 $uninstaller = Join-Path $installedRoot 'Uninstall.exe'
 $p = Start-Process -FilePath $uninstaller -WindowStyle Hidden -PassThru
 $null = $p.WaitForExit(30000)
 for ($i = 0; $i -lt 100 -and (Test-Path -LiteralPath $installedRoot); $i++) { Start-Sleep -Milliseconds 200 }
 if ((Test-Path -LiteralPath $installedRoot) -or (Get-Service -Name DeckStudioSensors -ErrorAction SilentlyContinue)) { throw 'Desinstalação incompleta.' }
 $checks.Add('Desinstalador removeu serviço e sua pasta protegida.')
 Install-TestService
 $checks.Add('Serviço reinstalado e disponível para validar clientes sem elevação.')
 [ordered]@{passed=$true;checks=$checks;service=(Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'" | Select-Object Name,State,StartMode,StartName,PathName,ProcessId)} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $reportPath -Encoding utf8
} catch {
 [ordered]@{passed=$false;error=$_.Exception.Message;checks=$checks} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $reportPath -Encoding utf8
 exit 1
}
