# Testa o patch 1.2.11 SOMENTE em pastas temporarias dentro de test-results.
# Nao toca a instalacao real.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot = Join-Path $root ('test-results\patch1211-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$patch = Join-Path $root 'output\1.2.11-patch\DeckStudio-1.2.11-Patch-x64.exe'
$uninstallerFile = Join-Path $root 'releases\1.2.10\uninstall.exe'
$uninstaller = (Get-FileHash -LiteralPath $uninstallerFile).Hash
$candidateFile = Join-Path $root 'releases\1.2.11\deck-studio.exe'
$candidate = (Get-FileHash -LiteralPath $candidateFile).Hash
# Base aceita: o exe da 1.2.10. A instalacao do usuario ainda tem o par de backup deixado pela 1.2.9 Rev. 3 ($base.more), que deve ser removido pela limpeza.
$baseA = @{ exe = Join-Path $root 'releases\1.2.10\deck-studio.exe'; backup = 'deck-studio.1.2.10-before-1.2.11.exe'; backupUn = 'uninstall.1.2.10-before-1.2.11.exe'; more = @('deck-studio.1.2.9-before-1.2.9-rev3.exe','uninstall.1.2.9-before-1.2.9-rev3.exe') }
foreach ($b in @($baseA)) { $b.hash = (Get-FileHash -LiteralPath $b.exe).Hash }
$codexBases = @('1.2.2','1.2.2-rev2') | ForEach-Object { Join-Path 'C:\Users\Fagner Lemes\Documents\ChatGPT\Eng Reverse\DeckStudio\releases' ($_ + '\deck-studio.exe') } | Where-Object { Test-Path -LiteralPath $_ }
$checks = [Collections.Generic.List[string]]::new()
$installed = Join-Path $env:LOCALAPPDATA 'Deck Studio\deck-studio.exe'
$installedHash = (Get-FileHash -LiteralPath $installed).Hash
$installedProcesses = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
$servicePid = (Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'" -ErrorAction SilentlyContinue).ProcessId
$userFiles = @('data\config.json','data\quick-guide.json','webview\marker','sensors-1.0.1\marker','game-monitor-2.6.0\marker','DeckShortcut.exe')
$historical = @('deck-studio.0.4.4.backup.exe','deck-studio.1.0.2-before-fix6.exe','uninstall.1.1.0-before-fix3.exe','deck-studio.1.2.1-before-1.2.1-rev1.exe','deck-studio.1.2.2-before-1.2.2-rev2.exe','uninstall.1.2.2-before-1.2.2-rev2.exe','deck-studio.1.2.3-before-1.2.3-rev2.exe','uninstall.1.2.3-before-1.2.3-rev2.exe','deck-studio.1.2.3-before-1.2.3-rev3.exe','uninstall.1.2.3-before-1.2.3-rev3.exe','deck-studio.1.2.3-before-1.2.4.exe','uninstall.1.2.3-before-1.2.4.exe','deck-studio.1.2.4-before-1.2.5.exe','uninstall.1.2.4-before-1.2.5.exe','deck-studio.1.2.5-before-1.2.6.exe','uninstall.1.2.5-before-1.2.6.exe')
function Prepare([string]$name,[string]$exe,[string[]]$more = @()) {
    $dir = Join-Path $testRoot $name
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    Copy-Item -LiteralPath $exe -Destination (Join-Path $dir 'deck-studio.exe')
    Copy-Item -LiteralPath $uninstallerFile -Destination $dir
    foreach ($n in ($historical + $more)) { [IO.File]::WriteAllText((Join-Path $dir $n),'historical backup') }
    foreach ($relative in $userFiles) {
        $target = Join-Path $dir $relative
        New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
        [IO.File]::WriteAllText($target,'unchanged ' + $relative)
    }
    return $dir
}
function Run-Patch([string]$dir,[int]$expected) {
    if (![IO.Path]::GetFullPath($dir).StartsWith($testRoot + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora do teste.' }
    $p = Start-Process -FilePath $patch -ArgumentList "/S /D=$dir" -WindowStyle Hidden -PassThru
    if (!$p.WaitForExit(90000) -or $p.ExitCode -ne $expected) { throw "Patch em $dir retornou $($p.ExitCode); esperado $expected." }
}
function Assert-Exe([string]$dir,[string]$expected) {
    if ((Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.exe')).Hash -ne $expected) { throw "Executavel inesperado em $dir." }
    if ((Get-FileHash -LiteralPath (Join-Path $dir 'uninstall.exe')).Hash -ne $uninstaller) { throw 'Desinstalador modificado.' }
}
function Test-Base([hashtable]$base,[string]$label) {
    $hist = $historical + $base.more
    $dir = Prepare "valid-$label" $base.exe $base.more
    # Executavel em uso: recusa sem alterar nada
    $busy = [IO.File]::Open((Join-Path $dir 'deck-studio.exe'),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
    try { Run-Patch $dir 2 } finally { $busy.Dispose() }
    Assert-Exe $dir $base.hash
    foreach ($n in $hist) { if (!(Test-Path -LiteralPath (Join-Path $dir $n))) { throw "Falha limpou backup antigo: $n" } }
    if (Test-Path -LiteralPath (Join-Path $dir $base.backupUn)) { throw 'Falha deixou par parcial.' }
    # Aplicacao valida
    Run-Patch $dir 0
    Assert-Exe $dir $candidate
    if ((Get-FileHash -LiteralPath (Join-Path $dir $base.backup)).Hash -ne $base.hash) { throw "Backup do executavel divergente ($label)." }
    if ((Get-FileHash -LiteralPath (Join-Path $dir $base.backupUn)).Hash -ne $uninstaller) { throw "Backup do desinstalador divergente ($label)." }
    foreach ($n in $hist) { if (Test-Path -LiteralPath (Join-Path $dir $n)) { throw "Backup antigo nao removido: $n" } }
    foreach ($relative in $userFiles) { if ([IO.File]::ReadAllText((Join-Path $dir $relative)) -ne ('unchanged ' + $relative)) { throw "Arquivo alterado: $relative" } }
    # Reaplicacao recusada
    Run-Patch $dir 2
    Assert-Exe $dir $candidate
    # Backup preexistente preservado
    $blocked = Prepare "existing-backup-$label" $base.exe $base.more
    [IO.File]::WriteAllText((Join-Path $blocked $base.backup),'existing backup')
    Run-Patch $blocked 2
    Assert-Exe $blocked $base.hash
    if ([IO.File]::ReadAllText((Join-Path $blocked $base.backup)) -ne 'existing backup') { throw 'Backup preexistente alterado.' }
    # Executavel adulterado
    $altered = Prepare "altered-$label" $base.exe $base.more
    $file = Join-Path $altered 'deck-studio.exe'
    $bytes = [IO.File]::ReadAllBytes($file); $bytes[$bytes.Length-1] = $bytes[$bytes.Length-1] -bxor 1; [IO.File]::WriteAllBytes($file,$bytes)
    $hash = (Get-FileHash -LiteralPath $file).Hash
    Run-Patch $altered 2
    Assert-Exe $altered $hash
}
Test-Base $baseA 'base-1.2.10'
$checks.Add('Base 1.2.10 (backup 1.2.11; remove o par antigo da 1.2.9 Rev. 3): bloqueio, aplicacao exata, backups, limpeza, dados preservados, reaplicacao, backup preexistente e adulteracao.')
# Bases desconhecidas: a propria candidata e os 1.2.2 do Codex sao recusados sem alteracao
$wrong = @{ 'ja-1211' = $candidateFile; 'v129-rev3' = (Join-Path $root 'releases\1.2.9-rev3\deck-studio.exe'); 'v129-rev2' = (Join-Path $root 'releases\1.2.9-rev2\deck-studio.exe'); 'v129' = (Join-Path $root 'releases\1.2.9\deck-studio.exe'); 'v128' = (Join-Path $root 'releases\1.2.8\deck-studio.exe'); 'v127' = (Join-Path $root 'releases\1.2.7\deck-studio.exe'); 'v126' = (Join-Path $root 'releases\1.2.6\deck-studio.exe'); 'v125' = (Join-Path $root 'releases\1.2.5\deck-studio.exe'); 'v124' = (Join-Path $root 'releases\1.2.4\deck-studio.exe'); 'rev3' = (Join-Path $root 'releases\1.2.3-rev3\deck-studio.exe'); 'rev2' = (Join-Path $root 'releases\1.2.3-rev2\deck-studio.exe'); 'primeiro-build-123' = (Join-Path $root 'releases\1.2.3\deck-studio.exe'); 'instalador-122' = (Join-Path $root 'releases\1.2.2-installer\deck-studio.exe') }
$i = 0; foreach ($p in $codexBases) { $wrong["codex-$i"] = $p; $i++ }
foreach ($key in $wrong.Keys) {
    $dir = Prepare "wrong-$key" $wrong[$key]
    $hash = (Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.exe')).Hash
    Run-Patch $dir 2
    Assert-Exe $dir $hash
}
$checks.Add("Bases desconhecidas recusadas sem alteracoes: a propria 1.2.11, as 1.2.9 (primeira, Rev. 2 e Rev. 3), a 1.2.8, a 1.2.7, a 1.2.6, a 1.2.5, a 1.2.4, a Revisao 3, a Revisao 2, o primeiro build da 1.2.3, o exe do instalador 1.2.2 e $($codexBases.Count) executavel(is) 1.2.2 do Codex.")
# Instalacao real intacta
if ((Get-FileHash -LiteralPath $installed).Hash -ne $installedHash) { throw 'Instalacao real modificada.' }
$current = @(Get-Process deck-studio -ErrorAction SilentlyContinue | Where-Object Path -eq $installed | Select-Object -ExpandProperty Id)
if (($installedProcesses -join ',') -ne ($current -join ',')) { throw 'Processos reais alterados.' }
if ((Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'" -ErrorAction SilentlyContinue).ProcessId -ne $servicePid) { throw 'Servico mudou.' }
$checks.Add('Instalacao real, processos e servico de sensores intactos.')
[ordered]@{passed=$true;testRoot=$testRoot;candidateSha256=$candidate;installedHash=$installedHash;checks=$checks} | ConvertTo-Json -Depth 4 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')
