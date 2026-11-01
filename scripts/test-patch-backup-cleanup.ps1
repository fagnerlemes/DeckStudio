$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot = Join-Path $root ('test-results\backup-cleanup-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $testRoot | Out-Null
$helper = Join-Path $testRoot 'DeckPatchCleanup.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-backup-cleanup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar limpeza.' }
$keepExe = 'deck-studio.1.1.0-before-fix3.exe'
$keepUninstaller = 'uninstall.1.1.0-before-fix3.exe'
$legacy = @('deck-studio.0.3.0.backup.exe','deck-studio.1.0.2-before-fix6.exe','deck-studio.1.0.2-before-1.1.0.exe','uninstall.0.4.4.backup.exe','uninstall.1.1.0-before-fix1.exe')
$protected = @('my-backup.exe','deck-studio.backup.exe','deck-studio.1.1.0-before-fix3.exe.bak','deck-studio.1.0.0.backup-copy.exe','sensors-1.0.1\deck-studio.0.3.0.backup.exe','data\config.json','webview\marker','game-monitor-2.6.0\marker')
$checks = [Collections.Generic.List[string]]::new()
function Prepare([string]$name) {
    $dir = Join-Path $testRoot $name
    New-Item -ItemType Directory -Path $dir | Out-Null
    foreach ($file in @('deck-studio.exe','uninstall.exe',$keepExe,$keepUninstaller) + $legacy + $protected) {
        $target = Join-Path $dir $file
        New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
        [IO.File]::WriteAllText($target, $(if ($file -eq $keepUninstaller) { 'uninstall.exe' } else { $file }))
    }
    return $dir
}
function Run-Cleanup([string]$dir,[int]$expected,[string]$newHash='', [string]$keepName=$keepExe) {
    $resolved = (Resolve-Path -LiteralPath $dir).Path
    if (!$resolved.StartsWith($testRoot + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Fora da area de teste.' }
    if (!$newHash) { $newHash = (Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.exe')).Hash }
    $oldHash = (Get-FileHash -LiteralPath (Join-Path $dir $keepExe)).Hash
    $uninstallHash = (Get-FileHash -LiteralPath (Join-Path $dir 'uninstall.exe')).Hash
    $argsLine = '"{0}" "{1}" "{2}" {3} {4} {5}' -f $dir,$keepName,$keepUninstaller,$newHash,$oldHash,$uninstallHash
    $p = Start-Process -FilePath $helper -ArgumentList $argsLine -WindowStyle Hidden -PassThru
    if (!$p.WaitForExit(10000) -or $p.ExitCode -ne $expected) { throw "Limpeza retornou $($p.ExitCode), esperado $expected" }
}
function Assert-Protected([string]$dir) {
    foreach ($file in @('deck-studio.exe','uninstall.exe',$keepExe,$keepUninstaller) + $protected) {
        $expected = if ($file -eq $keepUninstaller) { 'uninstall.exe' } else { $file }
        if ([IO.File]::ReadAllText((Join-Path $dir $file)) -ne $expected) { throw "Arquivo alterado: $file" }
    }
}
$valid = Prepare 'valid'
Run-Cleanup $valid 0
Assert-Protected $valid
foreach ($file in $legacy) { if (Test-Path -LiteralPath (Join-Path $valid $file)) { throw "Backup antigo sobrou: $file" } }
Run-Cleanup $valid 0
$checks.Add('Retem par anterior e remove somente nomes historicos conhecidos, sem recursao; execucao repetida segura.')
$invalid = Prepare 'invalid-hash'
Run-Cleanup $invalid 23 ('0' * 64)
Assert-Protected $invalid
foreach ($file in $legacy) { if (!(Test-Path -LiteralPath (Join-Path $invalid $file))) { throw 'Limpeza ocorreu com hash invalido.' } }
Run-Cleanup $invalid 23 '' ('..\' + $keepExe)
$checks.Add('Hash invalido e caminho de backup fora da raiz recusados antes de remover arquivos.')
$partial = Prepare 'partial-backup'
Remove-Item -LiteralPath (Join-Path $partial $keepUninstaller)
Run-Cleanup $partial 23
foreach ($file in $legacy) { if (!(Test-Path -LiteralPath (Join-Path $partial $file))) { throw 'Limpeza ocorreu sem recuperacao completa.' } }
$checks.Add('Sem par de recuperacao completo, todos os historicos sao preservados.')
$locked = Prepare 'locked'
$handle = [IO.File]::Open((Join-Path $locked $legacy[0]),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
try { Run-Cleanup $locked 24 } finally { $handle.Dispose() }
Assert-Protected $locked
if (!(Test-Path -LiteralPath (Join-Path $locked $legacy[0]))) { throw 'Arquivo bloqueado perdido.' }
Run-Cleanup $locked 0
$checks.Add('Arquivo antigo em uso e preservado sem prejudicar executavel atual, recuperacao ou dados.')
[ordered]@{passed=$true;testRoot=$testRoot;checks=$checks} | ConvertTo-Json -Depth 4 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')
