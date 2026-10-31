$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot = Join-Path $root ('test-results\patch102-fix2-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$patch = Join-Path $root 'output\1.0.2-fix2\DeckStudio-1.0.2-Patch-Fix-2-x64.exe'
$candidate = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.0.2-fix2\deck-studio.exe')).Hash
$base = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.0.2\deck-studio.exe')).Hash
$uninstaller = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.0.2\uninstall.exe')).Hash
function Prepare([string]$name, [string]$version) {
    $dir = Join-Path $testRoot $name
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $root "releases\$version\deck-studio.exe"),(Join-Path $root 'releases\1.0.2\uninstall.exe') -Destination $dir
    Copy-Item -LiteralPath (Join-Path $root 'src-tauri\sensors') -Destination (Join-Path $dir 'sensors-1.0.0') -Recurse
    Set-Content -LiteralPath (Join-Path $dir 'preserved.txt') -Value 'panel and webview data remain untouched' -NoNewline
    return $dir
}
function Run-Patch([string]$dir, [int]$expected) {
    if (![IO.Path]::GetFullPath($dir).StartsWith($root + '\test-results\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora do teste.' }
    $p = Start-Process -FilePath $patch -ArgumentList "/S /D=$dir" -WindowStyle Hidden -PassThru
    if (!$p.WaitForExit(60000)) { throw 'Patch não concluiu.' }
    if ($p.ExitCode -ne $expected) { throw "Patch retornou $($p.ExitCode); esperado $expected." }
}
$checks = [Collections.Generic.List[string]]::new()
foreach ($baseVersion in @('1.0.2','1.0.2-fix1')) {
$base = (Get-FileHash -LiteralPath (Join-Path $root "releases\$baseVersion\deck-studio.exe")).Hash
$good = Prepare ('valid-' + $baseVersion) $baseVersion
$sensorHashes = @(Get-ChildItem -LiteralPath (Join-Path $good 'sensors-1.0.0') -File -Recurse | ForEach-Object { @{ path=$_.FullName; hash=(Get-FileHash -LiteralPath $_.FullName).Hash } })
$busy = [IO.File]::Open((Join-Path $good 'deck-studio.exe'), [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
try { Run-Patch $good 2 } finally { $busy.Dispose() }
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.exe')).Hash -ne $base) { throw 'Base em uso foi modificada.' }
$checks.Add('Executável em uso recusado sem modificações.')
Run-Patch $good 0
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.exe')).Hash -ne $candidate) { throw 'Delta divergente da candidata.' }
if ((Get-Item -LiteralPath (Join-Path $good 'deck-studio.exe')).VersionInfo.FileVersion -ne '1.0.2') { throw 'Versão foi modificada.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'uninstall.exe')).Hash -ne $uninstaller) { throw 'Desinstalador foi modificado.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.1.0.2-before-fix2.exe')).Hash -ne $base) { throw 'Backup da versão anterior divergente.' }
if ((Get-Content -LiteralPath (Join-Path $good 'preserved.txt') -Raw) -ne 'panel and webview data remain untouched') { throw 'Marcador modificado.' }
foreach ($file in $sensorHashes) { if ((Get-FileHash -LiteralPath $file.path).Hash -ne $file.hash) { throw 'Sensores foram modificados.' } }
$checks.Add('Delta produz exatamente a candidata 1.0.2 Fix 2; backup, desinstalador, sensores e marcador de dados conferidos.')
Run-Patch $good 2
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.exe')).Hash -ne $candidate) { throw 'Repetição alterou a candidata.' }
}
foreach ($version in @('1.0.1', '1.0.2-fix2')) {
    $wrong = Prepare ('rejected-' + $version) $version
    $hash = (Get-FileHash -LiteralPath (Join-Path $wrong 'deck-studio.exe')).Hash
    Run-Patch $wrong 2
    if ((Get-FileHash -LiteralPath (Join-Path $wrong 'deck-studio.exe')).Hash -ne $hash) { throw 'Base incompatível foi modificada.' }
}
$wrong = Prepare 'altered-102' '1.0.2'
$file = Join-Path $wrong 'deck-studio.exe'
$bytes = [IO.File]::ReadAllBytes($file)
$bytes[$bytes.Length - 1] = $bytes[$bytes.Length - 1] -bxor 1
[IO.File]::WriteAllBytes($file, $bytes)
$hash = (Get-FileHash -LiteralPath $file).Hash
Run-Patch $wrong 2
if ((Get-FileHash -LiteralPath $file).Hash -ne $hash) { throw 'Base alterada foi modificada.' }
$checks.Add('Reaplicação com e sem backup, 1.0.1 e 1.0.2 com bytes alterados recusadas sem modificações.')
[ordered]@{passed=$true;testRoot=$testRoot;checks=$checks} | ConvertTo-Json -Depth 5 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')
