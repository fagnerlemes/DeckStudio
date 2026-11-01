$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot = Join-Path $root ('test-results\patch113-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$patch = Join-Path $root 'output\1.1.3\DeckStudio-1.1.3-Patch-x64.exe'
$candidate = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.3\deck-studio.exe')).Hash
$newUninstaller = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.3\uninstall.exe')).Hash
$oldUninstaller = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.0-fix2\uninstall.exe')).Hash
$installed = 'C:\Users\Fagner Lemes\AppData\Local\Deck Studio\deck-studio.exe'
$installedHash = (Get-FileHash -LiteralPath $installed).Hash
$processesBefore = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
$serviceBefore = (Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId
$checks = [Collections.Generic.List[string]]::new()
function Hash([string]$file) { (Get-FileHash -LiteralPath $file).Hash }
function Prepare([string]$name,[string]$version='1.1.0-fix2') {
 $dir = Join-Path $testRoot $name
 New-Item -ItemType Directory -Path $dir -Force | Out-Null
 Copy-Item -LiteralPath (Join-Path $root "releases\$version\deck-studio.exe"),(Join-Path $root 'releases\1.1.0-fix2\uninstall.exe') -Destination $dir
 foreach ($relative in @('data\config.json','webview\marker','sensors-1.0.1\marker','game-monitor-2.6.0\marker','unknown.exe','deck-studio.0.4.4.backup.exe','uninstall.1.1.0-before-fix1.exe')) {
  $file=Join-Path $dir $relative
  New-Item -ItemType Directory -Path (Split-Path -Parent $file) -Force | Out-Null
  [IO.File]::WriteAllText($file,'unchanged '+$relative)
 }
 return $dir
}
function Run-Patch([string]$dir,[int]$expected) {
 if (![IO.Path]::GetFullPath($dir).StartsWith($testRoot+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora do teste.' }
 $p=Start-Process -FilePath $patch -ArgumentList "/S /D=$dir" -WindowStyle Hidden -PassThru
 if (!$p.WaitForExit(60000) -or $p.ExitCode -ne $expected) { throw "Retorno inesperado $($p.ExitCode) em $dir" }
}
foreach ($version in @('1.1.0-fix2','1.1.0-fix3')) {
 $dir=Prepare $version $version
 $baseHash=Hash (Join-Path $dir 'deck-studio.exe')
 foreach ($lockedName in @('deck-studio.exe','uninstall.exe')) {
  $lock=[IO.File]::Open((Join-Path $dir $lockedName),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
  try { Run-Patch $dir 2 } finally { $lock.Dispose() }
  if ((Hash (Join-Path $dir 'deck-studio.exe')) -ne $baseHash -or (Hash (Join-Path $dir 'uninstall.exe')) -ne $oldUninstaller) { throw 'Rollback alterou originais.' }
  if (!(Test-Path -LiteralPath (Join-Path $dir 'deck-studio.0.4.4.backup.exe'))) { throw 'Falha limpou backups.' }
 }
 Run-Patch $dir 0
 if ((Hash (Join-Path $dir 'deck-studio.exe')) -ne $candidate -or (Hash (Join-Path $dir 'uninstall.exe')) -ne $newUninstaller) { throw 'Candidata divergente.' }
 if ((Get-Item -LiteralPath (Join-Path $dir 'deck-studio.exe')).VersionInfo.FileVersion -ne '1.1.3') { throw 'Versao incorreta.' }
 if ((Hash (Join-Path $dir 'deck-studio.1.1.0-before-1.1.3.exe')) -ne $baseHash -or (Hash (Join-Path $dir 'uninstall.1.1.0-before-1.1.3.exe')) -ne $oldUninstaller) { throw 'Backup divergente.' }
 foreach ($relative in @('data\config.json','webview\marker','sensors-1.0.1\marker','game-monitor-2.6.0\marker','unknown.exe')) {
  if ([IO.File]::ReadAllText((Join-Path $dir $relative)) -ne ('unchanged '+$relative)) { throw 'Arquivo indevido alterado.' }
 }
 if ((Test-Path -LiteralPath (Join-Path $dir 'deck-studio.0.4.4.backup.exe')) -or (Test-Path -LiteralPath (Join-Path $dir 'uninstall.1.1.0-before-fix1.exe'))) { throw 'Backups antigos nao limpos.' }
 Run-Patch $dir 2
 $checks.Add("${version}: delta exato, versao 1.1.3, rollback de arquivos bloqueados, limpeza delimitada, par anterior preservado, reaplicacao recusada.")
}
foreach ($version in @('1.1.0-fix1','1.1.0','1.0.2-atual','1.1.3')) {
 $dir=Prepare ('wrong-'+$version) $version
 $before=Hash (Join-Path $dir 'deck-studio.exe')
 Run-Patch $dir 2
 if ((Hash (Join-Path $dir 'deck-studio.exe')) -ne $before) { throw 'Base incompativel alterada.' }
}
$dir=Prepare 'altered'
$file=Join-Path $dir 'deck-studio.exe'
$bytes=[IO.File]::ReadAllBytes($file); $bytes[$bytes.Length-1]=$bytes[$bytes.Length-1] -bxor 1; [IO.File]::WriteAllBytes($file,$bytes)
$before=Hash $file
Run-Patch $dir 2
if ((Hash $file) -ne $before) { throw 'Base adulterada alterada.' }
$checks.Add('Bases incompatíveis, já atualizada e modificada recusadas sem substituição.')
if ((Hash $installed) -ne $installedHash) { throw 'Instalacao real modificada.' }
if ((Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId -ne $serviceBefore) { throw 'Servico alterado.' }
$processesAfter=@(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
if (($processesAfter -join ',') -ne ($processesBefore -join ',')) { throw 'Processos reais alterados.' }
$checks.Add('Instalação real, processos e serviço de sensores preservados.')
[ordered]@{passed=$true;version='1.1.3';testRoot=$testRoot;candidateSha256=$candidate;patchSha256=(Hash $patch);checks=$checks} | ConvertTo-Json -Depth 4 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')
