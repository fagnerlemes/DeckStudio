param([string]$Label = 'before-release-1.0.0')
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$sourceRoot = Join-Path $projectRoot 'maintenance\preview-1.1'
if ($Label -notmatch '^[a-zA-Z0-9.-]+$') { throw 'Identificador de backup inválido.' }
$running = @(Get-CimInstance Win32_Process -Filter "Name = 'deck-studio.exe'")
if ($running.Count) { throw 'Feche o Deck Studio pela bandeja antes de copiar o painel e as sessões.' }
$configPath = Join-Path $sourceRoot 'data\config.json'
if (!(Test-Path -LiteralPath $configPath)) { throw 'Painel salvo da prévia não encontrado.' }
$snapshot = Join-Path $projectRoot ('maintenance\private\backups\' + $Label + '-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
if (Test-Path -LiteralPath $snapshot) { throw 'Destino já existe.' }
New-Item -ItemType Directory -Path $snapshot | Out-Null
$manifest = [Collections.Generic.List[object]]::new()
foreach ($folder in @('data', 'webview')) {
    $source = Join-Path $sourceRoot $folder
    if (!(Test-Path -LiteralPath $source)) { continue }
    $entries = @(Get-ChildItem -LiteralPath $source -Recurse -Force)
    if (@($entries | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count) {
        throw 'O backup contém links de sistema de arquivos; revisar antes de continuar.'
    }
    foreach ($file in @($entries | Where-Object { !$_.PSIsContainer })) {
        $relative = $file.FullName.Substring($sourceRoot.TrimEnd('\').Length + 1)
        $target = Join-Path $snapshot $relative
        New-Item -ItemType Directory -Path (Split-Path $target) -Force | Out-Null
        $before = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
        Copy-Item -LiteralPath $file.FullName -Destination $target
        $copied = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
        $after = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
        if ($before -ne $copied -or $before -ne $after) { throw "Arquivo alterado durante o backup: $relative" }
        $manifest.Add([pscustomobject][ordered]@{ path = $relative; bytes = $file.Length; sha256 = $copied })
    }
}
if (@(Get-CimInstance Win32_Process -Filter "Name = 'deck-studio.exe'").Count) {
    throw 'O Deck foi aberto durante a cópia. Refaça o backup com ele fechado.'
}
$config = Get-Content -LiteralPath (Join-Path $snapshot 'data\config.json') -Raw | ConvertFrom-Json
$pages = @($config.profiles | ForEach-Object { $_.pages })
$report = [ordered]@{
    createdAt = (Get-Date).ToUniversalTime().ToString('o')
    source = $sourceRoot
    destination = $snapshot
    verified = $true
    profiles = @($config.profiles).Count
    pages = $pages.Count
    buttons = @($pages | ForEach-Object { $_.buttons }).Count
    widgets = @($pages | ForEach-Object { $_.widgets }).Count
    files = $manifest.Count
    bytes = ($manifest | Measure-Object -Property bytes -Sum).Sum
    manifest = $manifest
}
$report | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $snapshot 'backup-manifest.json') -Encoding utf8
[pscustomobject]$report | Select-Object destination,verified,profiles,pages,buttons,widgets,files,bytes | ConvertTo-Json
