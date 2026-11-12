$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot = Join-Path $root ('test-results\patch115-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$patch = Join-Path $root 'output\1.1.5\DeckStudio-1.1.5-Patch-x64.exe'
$baseHash = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.4-fix3\deck-studio.exe')).Hash
$candidate = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.5\deck-studio.exe')).Hash
$uninstaller = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.4-fix3\uninstall.exe')).Hash
$newUninstaller = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.5\uninstall.exe')).Hash
$keyboard = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.5\DeckShortcut.exe')).Hash
$checks = [Collections.Generic.List[string]]::new()
$servicePid = (Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId
$installed = Join-Path $env:LOCALAPPDATA 'Deck Studio\deck-studio.exe'
$installedHash = (Get-FileHash -LiteralPath $installed).Hash
$installedProcesses = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
function Prepare([string]$name,[string]$version='1.1.4-fix3') {
    $dir = Join-Path $testRoot $name
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $root "releases\$version\deck-studio.exe"),(Join-Path $root 'releases\1.1.4-fix3\uninstall.exe') -Destination $dir
    foreach ($name in @('deck-studio.0.4.4.backup.exe','deck-studio.1.0.2-before-fix6.exe','uninstall.1.1.0-before-fix4.exe')) {
        [IO.File]::WriteAllText((Join-Path $dir $name),'historical backup')
    }
    foreach ($relative in @('data\config.json','data\quick-guide.json','webview\marker','sensors-1.0.1\marker','game-monitor-2.6.0\marker')) {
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
    $wantedUninstaller = if ($expected -eq $candidate) { $newUninstaller } else { $uninstaller }
    if ((Get-FileHash -LiteralPath (Join-Path $dir 'uninstall.exe')).Hash -ne $wantedUninstaller) { throw 'Desinstalador divergente.' }
}
$good = Prepare 'valid'
$busy = [IO.File]::Open((Join-Path $good 'deck-studio.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try { Run-Patch $good 2 } finally { $busy.Dispose() }
Assert-Original $good
if (!(Test-Path -LiteralPath (Join-Path $good 'deck-studio.0.4.4.backup.exe'))) { throw 'Falha limpou backup antigo.' }
if (Test-Path -LiteralPath (Join-Path $good 'uninstall.1.1.4-before-1.1.5.exe')) { throw 'Falha deixou par parcial.' }
$checks.Add('Executavel bloqueado recusado sem alterar originais.')
Run-Patch $good 0
Assert-Original $good $candidate
if ((Get-FileHash -LiteralPath (Join-Path $good 'DeckShortcut.exe')).Hash -ne $keyboard) { throw 'Auxiliar de teclado divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.1.1.4-before-1.1.5.exe')).Hash -ne $baseHash) { throw 'Backup divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'uninstall.1.1.4-before-1.1.5.exe')).Hash -ne $uninstaller) { throw 'Backup do desinstalador divergente.' }
foreach ($name in @('deck-studio.0.4.4.backup.exe','deck-studio.1.0.2-before-fix6.exe','uninstall.1.1.0-before-fix4.exe')) {
    if (Test-Path -LiteralPath (Join-Path $good $name)) { throw 'Backup antigo nao removido.' }
}
$checks.Add('Limpeza somente apos sucesso; mantem o par anterior e remove historicos conhecidos.')
foreach ($relative in @('data\config.json','data\quick-guide.json','webview\marker','sensors-1.0.1\marker','game-monitor-2.6.0\marker')) {
    if ([IO.File]::ReadAllText((Join-Path $good $relative)) -ne ('unchanged ' + $relative)) { throw "Arquivo alterado: $relative" }
}
$checks.Add('A base 1.1.4 Fix 3 produz exatamente a candidata. Backup, perfis, preferencia do guia, navegador, sensores e coletor preservados; desinstalador atualizado para remover o novo auxiliar.')
Run-Patch $good 2
Assert-Original $good $candidate
$again = Prepare 'already-fixed' '1.1.5'
Copy-Item -LiteralPath (Join-Path $root 'releases\1.1.5\uninstall.exe') -Destination $again -Force
Run-Patch $again 2
Assert-Original $again $candidate
foreach ($version in @('1.1.3','1.1.0-fix3','1.1.0','1.0.2-atual')) {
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
[IO.File]::WriteAllText((Join-Path $blocked 'deck-studio.1.1.4-before-1.1.5.exe'),'existing backup')
Run-Patch $blocked 2
Assert-Original $blocked
if ([IO.File]::ReadAllText((Join-Path $blocked 'deck-studio.1.1.4-before-1.1.5.exe')) -ne 'existing backup') { throw 'Backup preexistente alterado.' }
$checks.Add('Backup preexistente preservado.')
foreach ($version in @('1.1.4','1.1.4-fix1','1.1.4-fix2')) {
 $dir = Prepare ('valid-' + $version) $version
 $originalHash = (Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.exe')).Hash
 Run-Patch $dir 0
 Assert-Original $dir $candidate
 if ((Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.1.1.4-before-1.1.5.exe')).Hash -ne $originalHash) { throw 'Backup da base divergente.' }
 if ((Get-FileHash -LiteralPath (Join-Path $dir 'DeckShortcut.exe')).Hash -ne $keyboard) { throw 'Recurso divergente.' }
}
$checks.Add('Todas as quatro bases 1.1.4 oficial e Fix 1/2/3 produzem exatamente a mesma 1.1.5.')
$locked = Prepare 'locked-uninstaller'
$handle = [IO.File]::Open((Join-Path $locked 'uninstall.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try { Run-Patch $locked 2 } finally { $handle.Dispose() }
Assert-Original $locked
$foreign = Prepare 'preexisting-keyboard'
[IO.File]::WriteAllText((Join-Path $foreign 'DeckShortcut.exe'),'Existing resource')
Run-Patch $foreign 2
Assert-Original $foreign
if ([IO.File]::ReadAllText((Join-Path $foreign 'DeckShortcut.exe')) -ne 'Existing resource') { throw 'Recurso preexistente sobrescrito.' }
$checks.Add('Desinstalador bloqueado e auxiliar preexistente recusados sem modificar a instalacao.')
if ((Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId -ne $servicePid) { throw 'Servico mudou.' }
if ((Get-FileHash -LiteralPath $installed).Hash -ne $installedHash) { throw 'Instalacao real modificada.' }
$currentProcesses = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
if (($installedProcesses -join ',') -ne ($currentProcesses -join ',')) { throw 'Processos reais alterados.' }
$checks.Add('Instalacao, processos reais e servico de sensores preservados.')
[ordered]@{version='1.1.5';patchSha256=(Get-FileHash -LiteralPath $patch).Hash;passed=$true;testRoot=$testRoot;installedHash=$installedHash;servicePid=$servicePid;checks=$checks} | ConvertTo-Json -Depth 4 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')
