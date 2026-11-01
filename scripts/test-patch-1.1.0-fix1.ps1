$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot = Join-Path $root ('test-results\patch110-fix1-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$patch = Join-Path $root 'output\1.1.0-fix1\DeckStudio-1.1.0-Patch-Fix-1-x64.exe'
$baseHash = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.0\deck-studio.exe')).Hash
$candidate = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.0-fix1\deck-studio.exe')).Hash
$oldUninstaller = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.0\uninstall.exe')).Hash
$checks = [Collections.Generic.List[string]]::new()
$servicePid = (Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId
$installed = Join-Path $env:LOCALAPPDATA 'Deck Studio\deck-studio.exe'
$installedHash = (Get-FileHash -LiteralPath $installed).Hash
$installedProcesses = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
function Prepare([string]$name,[string]$version='1.1.0') {
    $dir = Join-Path $testRoot $name
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $root "releases\$version\deck-studio.exe"),(Join-Path $root 'releases\1.1.0\uninstall.exe') -Destination $dir
    New-Item -ItemType Directory -Path (Join-Path $dir 'data'),(Join-Path $dir 'webview'),(Join-Path $dir 'sensors-1.0.1') | Out-Null
    [IO.File]::WriteAllText((Join-Path $dir 'data\config.json'),'{"marker":"profiles and layout"}')
    [IO.File]::WriteAllText((Join-Path $dir 'webview\marker'),'browser data')
    [IO.File]::WriteAllText((Join-Path $dir 'sensors-1.0.1\marker'),'unchanged reader')
    return $dir
}
function Run-Patch([string]$dir,[int]$expected) {
    if (![IO.Path]::GetFullPath($dir).StartsWith($testRoot + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora do teste.' }
    $p = Start-Process -FilePath $patch -ArgumentList "/S /D=$dir" -WindowStyle Hidden -PassThru
    if (!$p.WaitForExit(60000) -or $p.ExitCode -ne $expected) { throw "Patch em $dir retornou $($p.ExitCode); esperado $expected." }
}
function Assert-Original([string]$dir,[string]$expected=$baseHash) {
    if ((Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.exe')).Hash -ne $expected) { throw 'Executavel original modificado.' }
    if ((Get-FileHash -LiteralPath (Join-Path $dir 'uninstall.exe')).Hash -ne $oldUninstaller) { throw 'Desinstalador original modificado.' }
}
$good = Prepare 'valid'
$busy = [IO.File]::Open((Join-Path $good 'deck-studio.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try { Run-Patch $good 2 } finally { $busy.Dispose() }
Assert-Original $good
if (Test-Path -LiteralPath (Join-Path $good 'game-monitor-2.6.0')) { throw 'Recursos deixados apos recusa.' }
$checks.Add('Executavel em uso recusado; originais preservados e recursos temporarios removidos.')
Run-Patch $good 0
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.exe')).Hash -ne $candidate) { throw 'Delta divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.1.1.0-before-fix1.exe')).Hash -ne $baseHash) { throw 'Backup do executavel divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'uninstall.1.1.0-before-fix1.exe')).Hash -ne $oldUninstaller) { throw 'Backup do desinstalador divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'uninstall.exe')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.0-fix1\uninstall.exe')).Hash) { throw 'Desinstalador novo divergente.' }
foreach ($file in Get-ChildItem -LiteralPath (Join-Path $root 'src-tauri\game-monitor') -File) {
    if ((Get-FileHash -LiteralPath (Join-Path $good ('game-monitor-2.6.0\' + $file.Name))).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) { throw "Recurso divergente: $($file.Name)" }
}
if ([IO.File]::ReadAllText((Join-Path $good 'data\config.json')) -ne '{"marker":"profiles and layout"}' -or [IO.File]::ReadAllText((Join-Path $good 'webview\marker')) -ne 'browser data' -or [IO.File]::ReadAllText((Join-Path $good 'sensors-1.0.1\marker')) -ne 'unchanged reader') { throw 'Dados ou sensores alterados.' }
$checks.Add('Base original gera exatamente a candidata; backups, novo desinstalador, todos os recursos, dados e sensores conferidos.')
Run-Patch $good 2
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.exe')).Hash -ne $candidate) { throw 'Reaplicacao alterou candidata.' }
$again = Prepare 'already-fixed'
Copy-Item -LiteralPath (Join-Path $root 'releases\1.1.0-fix1\deck-studio.exe') -Destination (Join-Path $again 'deck-studio.exe') -Force
Run-Patch $again 2
Assert-Original $again $candidate
foreach ($version in @('1.0.1','1.0.2-atual')) {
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
$checks.Add('Reaplicacao com e sem backup, bases antigas e 1.1.0 adulterada recusadas sem modificacoes.')
foreach ($isDirectory in @($false,$true)) {
    $blocked = Prepare ('existing-monitor-' + $isDirectory)
    $entry = Join-Path $blocked 'game-monitor-2.6.0'
    if ($isDirectory) { New-Item -ItemType Directory -Path $entry | Out-Null; $entry = Join-Path $entry 'marker' }
    [IO.File]::WriteAllText($entry,'existing content')
    Run-Patch $blocked 2
    Assert-Original $blocked
    if ([IO.File]::ReadAllText($entry) -ne 'existing content') { throw 'Recurso preexistente alterado.' }
}
$rollback = Prepare 'rollback'
$locked = [IO.File]::Open((Join-Path $rollback 'uninstall.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try { Run-Patch $rollback 2 } finally { $locked.Dispose() }
Assert-Original $rollback
if (Test-Path -LiteralPath (Join-Path $rollback 'game-monitor-2.6.0')) { throw 'Rollback deixou recursos novos.' }
$checks.Add('Colisao de recursos recusada; falha ao substituir desinstalador restaura o executavel e remove os recursos criados.')
if ((Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId -ne $servicePid) { throw 'Servico de sensores mudou.' }
if ((Get-FileHash -LiteralPath $installed).Hash -ne $installedHash) { throw 'Instalacao real modificada.' }
$currentProcesses = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
if (($installedProcesses -join ',') -ne ($currentProcesses -join ',')) { throw 'Processos reais foram alterados durante o teste.' }
$checks.Add('Instalacao e processos reais preservados; servico de sensores nao reinstalado nem reiniciado.')
[ordered]@{passed=$true;testRoot=$testRoot;installedHash=$installedHash;servicePid=$servicePid;checks=$checks} | ConvertTo-Json -Depth 4 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')
