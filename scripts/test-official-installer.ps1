param([string]$Root = (Split-Path $PSScriptRoot -Parent), [string]$BaseVersion = '1.0.0', [string]$SensorDirectory = 'sensors-1.0.0')
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath $Root).Path
$version = (Get-Content -LiteralPath (Join-Path $Root 'package.json') -Raw | ConvertFrom-Json).version
$runningDeck = @(Get-CimInstance Win32_Process -Filter "Name='deck-studio.exe'")
if ($runningDeck.Count) { throw 'Há uma instância do Deck aberta. Teste de instalador cancelado para preservá-la.' }
if ($version -notmatch '^\d+\.\d+\.\d+$' -or $BaseVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Versão inválida.' }
if ($SensorDirectory -notmatch '^sensors-\d+\.\d+\.\d+$') { throw 'Diretório de sensores inválido.' }
$testRoot = Join-Path $Root ('test-results\official' + $version.Replace('.', '') + '-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$install = Join-Path $testRoot 'installation'
if (![IO.Path]::GetFullPath($install).StartsWith($Root + '\test-results\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Destino de teste inválido.' }
New-Item -ItemType Directory -Path $install -Force | Out-Null
$hive = [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]::CurrentUser, [Microsoft.Win32.RegistryView]::Registry64)
$keyNames = @('Software\fagnerlemes\Deck Studio', 'Software\Microsoft\Windows\CurrentVersion\Uninstall\Deck Studio')
$snapshots = @()
foreach ($name in $keyNames) {
    $key = $hive.OpenSubKey($name)
    $values = @()
    if ($key) {
        if ($key.SubKeyCount -gt 0) { $key.Close(); throw 'Subchaves inesperadas no registro; teste cancelado.' }
        foreach ($valueName in $key.GetValueNames()) { $values += @{Name=$valueName;Value=$key.GetValue($valueName,$null,[Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames);Kind=$key.GetValueKind($valueName)} }
    }
    $snapshots += @{Path=$name;Exists=($null -ne $key);Values=$values}
    if ($key) { $key.Close() }
}
$snapshots | Export-Clixml -LiteralPath (Join-Path $testRoot 'registry-before.xml')
$oldInstall = ($snapshots[0].Values | Where-Object Name -eq '').Value
$protectedFiles = @((Join-Path $env:LOCALAPPDATA 'com.fagnerlemes.deckstudio\config.json'))
if ($oldInstall) { $protectedFiles += Join-Path $oldInstall 'deck-studio.exe' }
$protected = @($protectedFiles | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object { [pscustomobject]@{path=$_;hash=(Get-FileHash -LiteralPath $_).Hash} })
$installer = Join-Path $Root "src-tauri\target\release\bundle\nsis\Deck Studio_${version}_x64-setup.exe"
$checks = [Collections.Generic.List[string]]::new()
function Wait-IsolatedInstaller {
    $deadline = [DateTime]::UtcNow.AddSeconds(120)
    do {
        $owned = @(Get-CimInstance Win32_Process | Where-Object {
            $_.ProcessId -ne $PID -and $_.CommandLine -and
            $_.CommandLine.IndexOf("/D=$install", [StringComparison]::OrdinalIgnoreCase) -ge 0
        })
        if ($owned.Count -eq 0) { return }
        if ([DateTime]::UtcNow -ge $deadline) { throw 'O instalador isolado ainda está em execução; conferir o teste antes de restaurar o registro.' }
        Start-Sleep -Milliseconds 250
    } while ($true)
}
try {
    $process = Start-Process -FilePath $installer -ArgumentList "/S /NS /D=$install" -WindowStyle Hidden -PassThru
    if (!$process.WaitForExit(120000)) { throw 'Instalador não concluiu no tempo esperado.' }
    if ($process.ExitCode -ne 0) { throw "Instalador retornou $($process.ExitCode)." }
    $exe = Join-Path $install 'deck-studio.exe'
    if ((Get-Item -LiteralPath $exe).VersionInfo.FileVersion -ne $version) { throw 'Versão do executável instalada divergente.' }
    if (!(Test-Path -LiteralPath (Join-Path $install 'uninstall.exe'))) { throw 'Desinstalador ausente.' }
    foreach ($sensor in Get-ChildItem -LiteralPath (Join-Path $Root 'src-tauri\sensors') -File) {
        if ((Get-FileHash -LiteralPath (Join-Path $install ($SensorDirectory + '\' + $sensor.Name))).Hash -ne (Get-FileHash -LiteralPath $sensor.FullName).Hash) { throw 'Leitor integrado divergente.' }
    }
    $candidateHash = (Get-FileHash -LiteralPath $exe).Hash
    $checks.Add('Instalador completo executado em diretório isolado; versão, desinstalador e componentes de sensores conferidos.')
    $staging = Join-Path $testRoot 'installed-candidate'
    New-Item -ItemType Directory -Path $staging | Out-Null
    Copy-Item -LiteralPath $exe,(Join-Path $install 'uninstall.exe') -Destination $staging
    # Use the preserved old binary as an isolated update base, never the user's installation.
    Copy-Item -LiteralPath (Join-Path $Root "releases\$BaseVersion\deck-studio.exe") -Destination $exe -Force
    $key = $hive.OpenSubKey($keyNames[1], $true)
    $key.SetValue('DisplayVersion', $BaseVersion); $key.Close()
    Set-Content -LiteralPath (Join-Path $install 'preserve-marker.txt') -Value 'user-data-preserved' -NoNewline
    $env:DECK_UPDATE_TEST_INSTALL = $install
    $env:DECK_UPDATE_TEST_INSTALLER = $installer
    node (Join-Path $PSScriptRoot 'test-installer-handoff.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'Falha na passagem do atualizador para o instalador.' }
    Wait-IsolatedInstaller
    if ((Get-FileHash -LiteralPath $exe).Hash -ne $candidateHash) { throw 'A atualização não produziu o executável esperado.' }
    if ((Get-Content -LiteralPath (Join-Path $install 'preserve-marker.txt') -Raw) -ne 'user-data-preserved') { throw 'Dado de teste foi alterado.' }
    $checks.Add('Motor real do atualizador baixou e verificou o instalador assinado, executou a substituição da cópia antiga e preservou o arquivo de dados de teste.')
} finally {
    Wait-IsolatedInstaller
    foreach ($snapshot in $snapshots) {
        if ($snapshot.Exists) {
            $key = $hive.CreateSubKey($snapshot.Path)
            foreach ($valueName in $key.GetValueNames()) { $key.DeleteValue($valueName, $false) }
            foreach ($value in $snapshot.Values) { $key.SetValue($value.Name, $value.Value, $value.Kind) }
            $key.Close()
        } else { $hive.DeleteSubKey($snapshot.Path, $false) }
    }
    $hive.Close()
    Remove-Item Env:DECK_UPDATE_TEST_INSTALL,Env:DECK_UPDATE_TEST_INSTALLER -ErrorAction SilentlyContinue
}
foreach ($file in $protected) { if ((Get-FileHash -LiteralPath $file.path).Hash -ne $file.hash) { throw 'Instalação ou configuração real foi modificada.' } }
$checks.Add('Registro original restaurado; instalação e configuração reais preservadas por hash.')
[ordered]@{passed=$true;version=$version;baseVersion=$BaseVersion;testRoot=$testRoot;installedExeSha256=$candidateHash;checks=$checks} | ConvertTo-Json -Depth 5 | Tee-Object -FilePath (Join-Path $testRoot 'report.json')
