param(
  [ValidateSet('History','Generated')][string]$Phase = 'History',
  [switch]$Apply
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Split-Path $PSScriptRoot -Parent)).Path
$drive = 'G:\Meu Drive\PROGRAMAS\Deck Studio\1.0.0'
if ((Get-Item -LiteralPath $root).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Raiz com link: operação cancelada.' }

function Assert-Manifest([string]$directory) {
  $entries = Get-Content -LiteralPath (Join-Path $directory 'SHA256.json') -Raw | ConvertFrom-Json
  if (!$entries -or $entries.Count -lt 10) { throw "Manifesto incompleto: $directory" }
  foreach ($entry in $entries) {
    $path = [IO.Path]::GetFullPath((Join-Path $directory $entry.file))
    if (!$path.StartsWith($directory+'\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Manifesto fora da pasta.' }
    if ((Get-Item -LiteralPath $path).Length -ne $entry.bytes -or (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $entry.sha256) { throw "Arquivo divergente: $path" }
  }
}
Assert-Manifest (Join-Path $root 'output\0.5.0')
Assert-Manifest (Join-Path $root 'output\1.0.0')
Assert-Manifest $drive
if ((Get-FileHash -LiteralPath (Join-Path $root 'output\1.0.0\SHA256.json')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $drive 'SHA256.json')).Hash) { throw 'Cópia no Drive não corresponde ao manifesto local.' }
foreach ($required in @('src\App.tsx','src-tauri\Cargo.toml','src-tauri\vendor','sensor-reader\Program.cs','tools\dotnet\dotnet.exe','.git','output\0.5.0\DeckStudio-0.5.0-source.zip','output\0.5.0\DeckStudio-0.5.0-git.bundle','output\1.0.0\Deck Studio_1.0.0_x64-setup.exe','output\1.0.0\DeckStudio-Patch-0.5.0-para-1.0.0-x64.exe','releases\0.5.0\deck-studio.exe','releases\1.0.0\deck-studio.exe')) {
  if (!(Test-Path -LiteralPath (Join-Path $root $required))) { throw "Arquivo protegido ausente: $required" }
}
if ($Phase -eq 'Generated') {
  foreach ($required in @('DeckStudio-1.0.0-source.zip','DeckStudio-1.0.0-git.bundle')) {
    if (!(Test-Path -LiteralPath (Join-Path $drive $required))) { throw 'Fontes oficiais ainda não copiados.' }
  }
  $relativePaths = @('src-tauri\target','src-tauri\gen','test-results','dist','node_modules','sensor-reader\bin','sensor-reader\obj','tools\nuget','tools\sensor-packages','tools\dotnet-home','tsconfig.tsbuildinfo','playwright-report')
} else {
  $relativePaths = @(
    'output\0.1.0','output\0.2.0','output\0.3.0','output\0.4.0','output\0.4.1','output\0.4.2','output\0.4.3','output\0.4.4',
    'releases\0.3.0','releases\0.4.0','releases\0.4.1','releases\0.4.2','releases\0.4.3','releases\0.4.4',
    'docs\evidence','docs\VALIDATION.md','docs\VALIDATION-0.2.0.md','docs\VALIDATION-0.3.0.md','docs\VALIDATION-0.4.0.md','docs\VALIDATION-0.4.1.md','docs\VALIDATION-0.4.2.md','docs\VALIDATION-0.4.3.md','docs\VALIDATION-0.4.4.md',
    'docs\RELEASE-0.4.0.md','docs\RELEASE-0.4.1.md','docs\RELEASE-0.4.2.md','docs\RELEASE-0.4.3.md','docs\RELEASE-0.4.4.md',
    'scripts\test-release.ps1','scripts\test-release-0.4.1.ps1','scripts\test-release-0.4.2.ps1','scripts\test-release-0.4.3.ps1','scripts\test-release-0.4.4.ps1',
    'scripts\build-patch.ps1','scripts\build-patch-0.4.1.ps1','scripts\build-patch-0.4.2.ps1','scripts\build-patch-0.4.3.ps1','scripts\build-patch-0.4.4.ps1','scripts\preview-glass.mjs',
    'packaging\patch-0.3.0-0.4.0.nsi','packaging\patch-0.4.0-0.4.1.nsi','packaging\patch-0.4.1-0.4.2.nsi','packaging\patch-0.4.2-0.4.3.nsi','packaging\patch-0.4.3-0.4.4.nsi'
  )
}
$plan = @()
foreach ($relative in $relativePaths) {
  $path = [IO.Path]::GetFullPath((Join-Path $root $relative))
  if (!$path.StartsWith($root+'\', [StringComparison]::OrdinalIgnoreCase)) { throw "Destino fora da raiz: $path" }
  # Check every ancestor as well as children, before any removal occurs.
  $ancestor = $path
  while ($ancestor -ne $root) {
    if ((Test-Path -LiteralPath $ancestor) -and ((Get-Item -LiteralPath $ancestor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "Link encontrado: $ancestor" }
    $ancestor = Split-Path $ancestor -Parent
  }
  if (!(Test-Path -LiteralPath $path)) { continue }
  $item = Get-Item -LiteralPath $path -Force
  $children = if ($item.PSIsContainer) { @(Get-ChildItem -LiteralPath $path -Recurse -Force) } else { @($item) }
  if (@($children | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count) { throw "Link dentro de $path" }
  $files = @($children | Where-Object { !$_.PSIsContainer })
  $plan += [pscustomobject]@{ path=$path; bytes=[long](($files | Measure-Object Length -Sum).Sum); files=$files.Count }
}
$report = [ordered]@{ phase=$Phase; applied=[bool]$Apply; root=$root; drive=$drive; utc=[DateTime]::UtcNow.ToString('o'); bytes=[long](($plan | Measure-Object bytes -Sum).Sum); targets=$plan; removed=@() }
$reportPath = Join-Path $root ('maintenance\cleanup-'+$Phase.ToLower()+'.json')
$report | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $reportPath
if ($Apply) {
  foreach ($target in $plan) {
    Remove-Item -LiteralPath $target.path -Recurse -Force
    if (Test-Path -LiteralPath $target.path) { throw "Destino ainda existe: $($target.path)" }
    $report.removed += $target.path
    $report | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $reportPath
  }
}
[pscustomobject]@{ phase=$Phase; applied=[bool]$Apply; targets=$plan.Count; bytes=$report.bytes; report=$reportPath } | ConvertTo-Json
