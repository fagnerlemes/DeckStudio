$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot = Join-Path $root ('test-results\patch110-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$patch = Join-Path $root 'output\1.1.0\DeckStudio-Patch-1.0.2-para-1.1.0-x64.exe'
$candidate = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.0\deck-studio.exe')).Hash
$base = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.0.2\deck-studio.exe')).Hash
$uninstaller = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.0.2\uninstall.exe')).Hash
function Prepare([string]$name, [string]$version) {
    $dir = Join-Path $testRoot $name
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $root "releases\$version\deck-studio.exe"),(Join-Path $root 'releases\1.0.2\uninstall.exe') -Destination $dir
    Copy-Item -LiteralPath (Join-Path $root 'src-tauri\sensors') -Destination (Join-Path $dir 'sensors-1.0.0') -Recurse
    Set-Content -LiteralPath (Join-Path $dir 'preserved.txt') -Value 'panel and webview data remain untouched' -NoNewline
    if ($version -in @('1.0.2-fix3','1.0.2-fix4','1.0.2-fix5','1.0.2-fix6','1.0.2-atual')) { Copy-Item -LiteralPath (Join-Path $root 'src-tauri\sensors') -Destination (Join-Path $dir 'sensors-1.0.1') -Recurse }
    return $dir
}
function Run-Patch([string]$dir, [int]$expected) {
    if (![IO.Path]::GetFullPath($dir).StartsWith($root + '\test-results\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora do teste.' }
    $p = Start-Process -FilePath $patch -ArgumentList "/S /D=$dir" -WindowStyle Hidden -PassThru
    if (!$p.WaitForExit(60000)) { throw 'Patch não concluiu.' }
    if ($p.ExitCode -ne $expected) { throw "Patch retornou $($p.ExitCode); esperado $expected." }
}
$checks = [Collections.Generic.List[string]]::new()
$servicePid = (Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId
foreach ($baseVersion in @('1.0.2','1.0.2-fix1','1.0.2-fix2','1.0.2-fix3','1.0.2-fix4','1.0.2-fix5','1.0.2-fix6','1.0.2-atual')) {
$base = (Get-FileHash -LiteralPath (Join-Path $root "releases\$baseVersion\deck-studio.exe")).Hash
$good = Prepare ('valid-' + $baseVersion) $baseVersion
$sensorHashes = @(Get-ChildItem -LiteralPath (Join-Path $good 'sensors-1.0.0') -File -Recurse | ForEach-Object { @{ path=$_.FullName; hash=(Get-FileHash -LiteralPath $_.FullName).Hash } })
$busy = [IO.File]::Open((Join-Path $good 'deck-studio.exe'), [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
try { Run-Patch $good 2 } finally { $busy.Dispose() }
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.exe')).Hash -ne $base) { throw 'Base em uso foi modificada.' }
$checks.Add('Executável em uso recusado sem modificações.')
Run-Patch $good 0
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.exe')).Hash -ne $candidate) { throw 'Delta divergente da candidata.' }
if ((Get-Item -LiteralPath (Join-Path $good 'deck-studio.exe')).VersionInfo.FileVersion -ne '1.1.0') { throw 'Versão de destino divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'uninstall.1.0.2-before-1.1.0.exe')).Hash -ne $uninstaller) { throw 'Backup do desinstalador divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'uninstall.exe')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $root 'releases/1.1.0/uninstall.exe')).Hash) { throw 'Desinstalador novo divergente.' }
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.1.0.2-before-1.1.0.exe')).Hash -ne $base) { throw 'Backup da versão anterior divergente.' }
if ((Get-Content -LiteralPath (Join-Path $good 'preserved.txt') -Raw) -ne 'panel and webview data remain untouched') { throw 'Marcador modificado.' }
foreach ($file in $sensorHashes) { if ((Get-FileHash -LiteralPath $file.path).Hash -ne $file.hash) { throw 'Sensores foram modificados.' } }
foreach ($file in Get-ChildItem -LiteralPath (Join-Path $root 'src-tauri\sensors') -File) {
 if ((Get-FileHash -LiteralPath (Join-Path $good ('sensors-1.0.1\' + $file.Name))).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) { throw "Novo leitor divergente: $($file.Name)" }
}
$checks.Add('Delta produz exatamente a candidata 1.1.0; backup, desinstalador, sensores e marcador de dados conferidos.')
Run-Patch $good 2
if ((Get-FileHash -LiteralPath (Join-Path $good 'deck-studio.exe')).Hash -ne $candidate) { throw 'Repetição alterou a candidata.' }
}
foreach ($version in @('1.0.1', '1.1.0')) {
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
$blocked = Prepare 'existing-reader' '1.0.2-fix2'
Set-Content -LiteralPath (Join-Path $blocked 'sensors-1.0.1') -Value 'existing content' -NoNewline
Run-Patch $blocked 2
if ((Get-Content -LiteralPath (Join-Path $blocked 'sensors-1.0.1') -Raw) -ne 'existing content') { throw 'Pasta preexistente alterada.' }
if ((Get-FileHash -LiteralPath (Join-Path $blocked 'deck-studio.exe')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $root 'releases/1.0.2-fix2/deck-studio.exe')).Hash) { throw 'Base da pasta bloqueada foi alterada.' }
if ((Get-CimInstance Win32_Service -Filter "Name='DeckStudioSensors'").ProcessId -ne $servicePid) { throw 'Patch alterou o serviço instalado.' }
$checks.Add('Arquivo bloqueando o diretório do leitor recusado sem alterações. O patch não instalou nem reiniciou o serviço de sensores.')
[ordered]@{passed=$true;testRoot=$testRoot;checks=$checks} | ConvertTo-Json -Depth 5 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')
