param([Parameter(Mandatory)][string]$BackupDirectory, [string]$TestDestination)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if (@(Get-CimInstance Win32_Process -Filter "Name = 'deck-studio.exe'").Count) {
    throw 'Feche o Deck Studio pela bandeja antes de restaurar o painel.'
}
$backup = (Resolve-Path -LiteralPath $BackupDirectory).Path
$manifest = Get-Content -LiteralPath (Join-Path $backup 'backup-manifest.json') -Raw | ConvertFrom-Json
if (!$manifest.verified -or !$manifest.manifest.Count) { throw 'Backup não verificado.' }
foreach ($file in $manifest.manifest) {
    $path = [IO.Path]::GetFullPath((Join-Path $backup $file.path))
    if (!$path.StartsWith($backup.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Caminho inválido no backup.' }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $file.sha256) { throw "Backup alterado: $($file.path)" }
}
$destination = Join-Path $env:LOCALAPPDATA 'com.fagnerlemes.deckstudio'
if ($TestDestination) {
    $destination = [IO.Path]::GetFullPath($TestDestination)
    $allowed = (Join-Path $projectRoot 'test-results').TrimEnd('\') + '\'
    if (!$destination.StartsWith($allowed, [StringComparison]::OrdinalIgnoreCase)) { throw 'Restauração de teste deve ficar em test-results.' }
}
$destination = [IO.Path]::GetFullPath($destination)
$parent = (Split-Path $destination).TrimEnd('\') + '\'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$staging = $destination + '.restore-' + $stamp
$previous = $destination + '.before-new100-' + $stamp
foreach ($candidate in @($destination, $staging, $previous)) {
    if (![IO.Path]::GetFullPath($candidate).StartsWith($parent, [StringComparison]::OrdinalIgnoreCase)) { throw 'Destino inválido.' }
    if (Test-Path -LiteralPath $candidate) {
        $entries = @(Get-Item -LiteralPath $candidate) + @(Get-ChildItem -LiteralPath $candidate -Recurse -Force)
        if (@($entries | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count) { throw 'Link detectado no destino; restauração cancelada.' }
    }
}
if ((Test-Path -LiteralPath $staging) -or (Test-Path -LiteralPath $previous)) { throw 'Destino de restauração já existe.' }
New-Item -ItemType Directory -Path $staging -Force | Out-Null
Get-ChildItem -LiteralPath (Join-Path $backup 'data') -Force | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $staging -Recurse
}
# The preview's WEBVIEW2_USER_DATA_FOLDER overrides the child browser's directory.
# The installed mini browser uses its own browser-data folder, on this same Windows user.
$previewProfile = Join-Path $backup 'webview\EBWebView'
if (Test-Path -LiteralPath $previewProfile) {
    $browserData = Join-Path $staging 'browser-data'
    New-Item -ItemType Directory -Path $browserData -Force | Out-Null
    if (Test-Path -LiteralPath (Join-Path $browserData 'EBWebView')) { throw 'Há dois perfis de navegador no backup; revisar antes de mesclar.' }
    Copy-Item -LiteralPath $previewProfile -Destination (Join-Path $browserData 'EBWebView') -Recurse
    foreach ($file in $manifest.manifest | Where-Object { $_.path.StartsWith('webview\EBWebView\') }) {
        $relative = $file.path.Substring('webview\'.Length)
        if ((Get-FileHash -LiteralPath (Join-Path $browserData $relative)).Hash -ne $file.sha256) { throw 'Perfil do navegador não confere.' }
    }
}
foreach ($file in $manifest.manifest | Where-Object { $_.path.StartsWith('data\') }) {
    if ((Get-FileHash -LiteralPath (Join-Path $staging $file.path.Substring(5))).Hash -ne $file.sha256) { throw 'Painel restaurado não confere.' }
}
$config = Get-Content -LiteralPath (Join-Path $staging 'config.json') -Raw | ConvertFrom-Json
if ($config.schemaVersion -ne 10 -or !$config.profiles.Count) { throw 'Configuração do painel incompatível.' }
$hadPrevious = Test-Path -LiteralPath $destination
if ($hadPrevious) { Move-Item -LiteralPath $destination -Destination $previous }
try { Move-Item -LiteralPath $staging -Destination $destination }
catch {
    if ($hadPrevious -and !(Test-Path -LiteralPath $destination)) { Move-Item -LiteralPath $previous -Destination $destination }
    throw
}
[pscustomobject]@{ restored=$true; destination=$destination; previousBackup= $(if ($hadPrevious) {$previous} else {$null}); profiles=$config.profiles.Count; browserFilesCopied=(Test-Path -LiteralPath $previewProfile) } | ConvertTo-Json
