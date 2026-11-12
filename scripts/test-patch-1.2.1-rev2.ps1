param([ValidateSet('1.2.0','1.2.0-fix1','1.2.0-fix2','1.2.0-fix3','1.2.0-fix4','1.2.0-fix5','1.2.1')][string]$BaseVersion='1.2.0')
$ErrorActionPreference = 'Stop'
$backupVersion = $BaseVersion.Split('-')[0]
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot = Join-Path $root ('test-results\patch121-rev2-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$patch = Join-Path $root 'output\1.2.1-rev2\DeckStudio-1.2.1-Patch-Rev2-x64.exe'
$baseHash = (Get-FileHash -LiteralPath (Join-Path $root "releases\$BaseVersion\deck-studio.exe")).Hash
$candidate = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.2.1-rev2\deck-studio.exe')).Hash
$uninstaller = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.5\uninstall.exe')).Hash
$checks = [Collections.Generic.List[string]]::new()
$servicePid = (Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId
$installed = Join-Path $env:LOCALAPPDATA 'Deck Studio\deck-studio.exe'
$installedHash = (Get-FileHash -LiteralPath $installed).Hash
$installedProcesses = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
function Prepare([string]$name,[string]$version=$BaseVersion) {
    $dir = Join-Path $testRoot $name
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $root "releases\$version\deck-studio.exe"),(Join-Path $root 'releases\1.1.5\uninstall.exe') -Destination $dir
    foreach ($name in @('deck-studio.0.4.4.backup.exe','deck-studio.1.0.2-before-fix6.exe','uninstall.1.1.0-before-fix3.exe','deck-studio.1.2.1-before-1.2.1-rev1.exe')) {
        [IO.File]::WriteAllText((Join-Path $dir $name),'historical backup')
    }
    foreach ($relative in @('data\config.json','data\quick-guide.json','webview\marker','sensors-1.0.1\marker','game-monitor-2.6.0\marker','DeckShortcut.exe')) {
        $target=Join-Path $dir $relative
        New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
        [IO.File]::WriteAllText($target,'unchanged ' + $relative)
    }
    return $dir
}
function Run-Patch([string]$dir,[int]$expected) {
    if (![IO.Path]::GetFullPath($dir).StartsWith($testRoot + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora do teste.' }
    $p = Start-Process -FilePath $patch -ArgumentList "/S /D=$dir" -WindowStyle Hidden -PassThru
    if (!$p.WaitForExit(60000) -or $p.ExitCode -ne $expected) { throw "Patch em $dir retornou $($p.ExitCode); esperado $expected." }
}
function Assert-Original([string]$dir,[string]$expected=$baseHash) {
    if ((Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.exe')).Hash -ne $expected) { throw 'Executavel original modificado.' }
    if ((Get-FileHash -LiteralPath (Join-Path $dir 'uninstall.exe')).Hash -ne $uninstaller) { throw 'Desinstalador modificado.' }
}
$good = Prepare 'valid'
$busy = [IO.File]::Open((Join-Path $good 'deck-studio.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try { Run-Patch $good 2 } finally { $busy.Dispose() }
Assert-Original $good
if (!(Test-Path -LiteralPath (Join-Path $good 'deck-studio.0.4.4.backup.exe'))) { throw 'Falha limpou backup antigo.' }
if (Test-Path -LiteralPath (Join-Path $good "uninstall.$backupVersion-before-1.2.1-rev2.exe")) { throw 'Falha deixou par parcial.' }
$checks.Add('Executavel bloqueado recusado sem alterar originais.')
Run-Patch $good 0
Assert-Original $good $candidate
if ((Get-FileHash -LiteralPath (Join-Path $good "deck-studio.$backupVersion-before-1.2.1-rev2.exe")).Hash -ne $baseHash) { throw 'Backup divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good "uninstall.$backupVersion-before-1.2.1-rev2.exe")).Hash -ne $uninstaller) { throw 'Backup do desinstalador divergente.' }
foreach ($name in @('deck-studio.0.4.4.backup.exe','deck-studio.1.0.2-before-fix6.exe','uninstall.1.1.0-before-fix3.exe','deck-studio.1.2.1-before-1.2.1-rev1.exe')) {
    if (Test-Path -LiteralPath (Join-Path $good $name)) { throw 'Backup antigo nao removido.' }
}
$checks.Add('Limpeza somente apos sucesso; mantem o par anterior e remove historicos conhecidos.')
foreach ($relative in @('data\config.json','data\quick-guide.json','webview\marker','sensors-1.0.1\marker','game-monitor-2.6.0\marker','DeckShortcut.exe')) {
    if ([IO.File]::ReadAllText((Join-Path $good $relative)) -ne ('unchanged ' + $relative)) { throw "Arquivo alterado: $relative" }
}
$checks.Add("A base $BaseVersion produz exatamente a candidata. Backup, desinstalador, perfis, preferencia do guia, navegador, sensores e coletor preservados.")
Run-Patch $good 2
Assert-Original $good $candidate
$again = Prepare 'already-fixed' '1.2.1-rev2'
Run-Patch $again 2
Assert-Original $again $candidate
foreach ($version in @('1.1.4-fix3','1.1.4','1.1.3','1.1.0-fix3','1.1.0','1.0.2-atual')) {
    $wrong = Prepare ('wrong-' + $version) $version
    $hash = (Get-FileHash -LiteralPath (Join-Path $wrong 'deck-studio.exe')).Hash
    Run-Patch $wrong 2
    Assert-Original $wrong $hash
}
$altered = Prepare 'altered'
$file = Join-Path $altered 'deck-studio.exe'
$bytes = [IO.File]::ReadAllBytes($file)
$bytes[$bytes.Length-1] = $bytes[$bytes.Length-1] -bxor 1
[IO.File]::WriteAllBytes($file,$bytes)
$hash = (Get-FileHash -LiteralPath $file).Hash
Run-Patch $altered 2
Assert-Original $altered $hash
$checks.Add('Reaplicacao com e sem backup, 1.1.3, 1.1.0 e 1.0.2 e executavel adulterado recusados sem modificacoes.')
$blocked = Prepare 'existing-backup'
[IO.File]::WriteAllText((Join-Path $blocked "deck-studio.$backupVersion-before-1.2.1-rev2.exe"),'existing backup')
Run-Patch $blocked 2
Assert-Original $blocked
if ([IO.File]::ReadAllText((Join-Path $blocked "deck-studio.$backupVersion-before-1.2.1-rev2.exe")) -ne 'existing backup') { throw 'Backup preexistente alterado.' }
$checks.Add('Backup preexistente preservado.')
if ((Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId -ne $servicePid) { throw 'Servico mudou.' }
if ((Get-FileHash -LiteralPath $installed).Hash -ne $installedHash) { throw 'Instalacao real modificada.' }
$currentProcesses = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
if (($installedProcesses -join ',') -ne ($currentProcesses -join ',')) { throw 'Processos reais alterados.' }
$checks.Add('Instalacao, processos reais e servico de sensores preservados.')
[ordered]@{passed=$true;baseVersion=$BaseVersion;testRoot=$testRoot;installedHash=$installedHash;servicePid=$servicePid;checks=$checks} | ConvertTo-Json -Depth 4 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')



