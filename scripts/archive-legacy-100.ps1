param([switch]$IncludeDrive)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$parents = @((Join-Path $root 'output'), (Join-Path $root 'releases'))
if ($IncludeDrive) { $parents += 'G:\Meu Drive\PROGRAMAS\Deck Studio' }
$reports = @()
foreach ($parent in $parents) {
    $allowed = [IO.Path]::GetFullPath($parent).TrimEnd('\') + '\'
    $from = [IO.Path]::GetFullPath((Join-Path $parent '1.0.0'))
    $to = [IO.Path]::GetFullPath((Join-Path $parent '1.0.0-legado-20261029'))
    if (!$from.StartsWith($allowed, [StringComparison]::OrdinalIgnoreCase) -or !$to.StartsWith($allowed, [StringComparison]::OrdinalIgnoreCase)) { throw 'Destino fora da pasta autorizada.' }
    if (!(Test-Path -LiteralPath $from)) { continue }
    if (Test-Path -LiteralPath $to) { throw "Arquivo histórico já existe; não sobrescrever: $to" }
    $items = @(Get-Item -LiteralPath $from) + @(Get-ChildItem -LiteralPath $from -Recurse -Force)
    if (@($items | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count) { throw 'Link detectado; revisar antes de mover.' }
    $hashes = @($items | Where-Object { !$_.PSIsContainer } | ForEach-Object {
        [pscustomobject]@{ path = [IO.Path]::GetRelativePath($from, $_.FullName); sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash }
    })
    Move-Item -LiteralPath $from -Destination $to
    foreach ($file in $hashes) {
        if ((Get-FileHash -LiteralPath (Join-Path $to $file.path) -Algorithm SHA256).Hash -ne $file.sha256) { throw 'Arquivo histórico divergente após organização.' }
    }
    $reports += [pscustomobject]@{ original = $from; archived = $to; verifiedFiles = $hashes.Count; files = $hashes }
}
$reportPath = Join-Path $root ('maintenance\archive-legacy-100-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.json')
$reports | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $reportPath -Encoding utf8
$reports | Select-Object original,archived,verifiedFiles | ConvertTo-Json
