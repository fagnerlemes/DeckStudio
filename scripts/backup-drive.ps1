# Backup do codigo-fonte atual do Deck Studio para o Google Drive.
# Gera UM zip (versao atual) e substitui o zip anterior deste script.
# Uso:  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup-drive.ps1
# Arquivo em ASCII de proposito: o PowerShell 5.1 le .ps1 sem BOM como ANSI.

param(
  [string]$Root = (Split-Path -Parent $PSScriptRoot),
  [string]$DriveBase = 'G:\Meu Drive\PROGRAMAS\Deck Studio'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$o = [string][char]0x00F3
$Dest = Join-Path $DriveBase ("C" + $o + "digo-fonte atual")

if (-not (Test-Path -LiteralPath $DriveBase)) { throw "Drive indisponivel: $DriveBase" }
$pkg = Get-Content -LiteralPath (Join-Path $Root 'package.json') -Raw | ConvertFrom-Json
$version = $pkg.version
$zipName = "DeckStudio-fonte-$version.zip"

# 1) Prepara uma copia limpa em pasta temporaria
$stage = Join-Path $env:TEMP ("deckstudio-backup-" + [guid]::NewGuid().ToString('N'))
$stageSrc = Join-Path $stage 'DeckStudio'
New-Item -ItemType Directory -Path $stageSrc -Force | Out-Null
try {
  $xd = 'node_modules','target','dist','output','releases','test-results','maintenance','tools','.git','.codex-attachments','.codex-remote-attachments'
  $xf = '*.tsbuildinfo','*.zip','*.7z','*.exe','*.msi','*.key','*.pem','*.pfx','*.p12','*.snk','.mcp.json','.env','.env.*','settings.local.json'
  robocopy $Root $stageSrc /E /COPY:DT /R:1 /W:1 /NFL /NDL /NP /NJH /NJS /XD $xd /XF $xf | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy falhou ($LASTEXITCODE)" }

  # 2) Trava de seguranca: nada de chave privada no pacote
  $secrets = Get-ChildItem -LiteralPath $stageSrc -Recurse -File -Force |
    Where-Object { $_.Name -match '(?i)(private|secret|signing).*\.(key|pem|json|txt)$' -or $_.Name -match '(?i)^(\.mcp\.json|\.env.*|settings\.local\.json)$' -or $_.FullName -match '(?i)\\private\\' }
  if ($secrets) { throw ("Possivel segredo no pacote: " + ($secrets.FullName -join '; ')) }

  # 3) Gera o zip em temp e confere
  $tmpZip = Join-Path $stage $zipName
  # Entradas com "/" (o CreateFromDirectory do PS 5.1 grava "\", ruim fora do Windows)
  $fs = [System.IO.File]::Open($tmpZip, 'Create')
  $za = New-Object System.IO.Compression.ZipArchive($fs, [System.IO.Compression.ZipArchiveMode]::Create)
  # O TEMP pode vir em forma curta (FAGNER~1); por isso o relativo e calculado pelo marcador, nao pelo tamanho.
  $marker = '\' + (Split-Path -Leaf $stage) + '\DeckStudio\'
  foreach ($f in Get-ChildItem -LiteralPath $stageSrc -Recurse -File -Force) {
    $i = $f.FullName.IndexOf($marker, [System.StringComparison]::OrdinalIgnoreCase)
    if ($i -lt 0) { throw "Caminho inesperado: $($f.FullName)" }
    $rel = $f.FullName.Substring($i + $marker.Length).Replace('\', '/')
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($za, $f.FullName, "DeckStudio/$rel", [System.IO.Compression.CompressionLevel]::Optimal)
  }
  $za.Dispose(); $fs.Dispose()
  $zip = [System.IO.Compression.ZipFile]::OpenRead($tmpZip)
  $entries = ($zip.Entries | Where-Object { $_.Name }).Count
  $zip.Dispose()
  if ($entries -lt 100) { throw "Zip suspeito: so $entries arquivos" }
  $hash = (Get-FileHash -LiteralPath $tmpZip -Algorithm SHA256).Hash
  $sizeMB = [math]::Round((Get-Item -LiteralPath $tmpZip).Length / 1MB, 1)

  # 4) Grava no Drive
  New-Item -ItemType Directory -Path $Dest -Force | Out-Null
  $old7z = Get-ChildItem -LiteralPath $Dest -File -Filter '*.7z' -ErrorAction SilentlyContinue
  if ($old7z) {
    $antigo = Join-Path $Dest 'antigo'
    New-Item -ItemType Directory -Path $antigo -Force | Out-Null
    $old7z | ForEach-Object { Move-Item -LiteralPath $_.FullName -Destination (Join-Path $antigo $_.Name) -Force }
  }
  $target = Join-Path $Dest $zipName
  Copy-Item -LiteralPath $tmpZip -Destination $target -Force
  $driveHash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
  if ($driveHash -ne $hash) { throw "Hash diferente apos copiar para o Drive" }

  # remove zips de versoes anteriores gerados por este script
  Get-ChildItem -LiteralPath $Dest -File -Filter 'DeckStudio-fonte-*.zip' |
    Where-Object { $_.Name -ne $zipName } | Remove-Item -Force

  Copy-Item -LiteralPath (Join-Path $Root 'CONTEXTO.md') -Destination (Join-Path $Dest 'CONTEXTO.md') -Force

  $info = [ordered]@{
    versao = $version
    geradoEm = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
    arquivo = $zipName
    sha256 = $hash
    arquivosNoZip = $entries
    tamanhoMB = $sizeMB
    observacao = 'Gravado na pasta sincronizada; a confirmacao de upload para a nuvem e feita pelo app do Google Drive.'
  }
  $info | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $Dest 'DeckStudio-fonte-atual.json') -Encoding UTF8

  Write-Output "OK: $target"
  Write-Output "Versao $version | $entries arquivos | $sizeMB MB | SHA256 $hash"
}
finally {
  Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
}
