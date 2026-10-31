param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$bases = @(
    @{version='1.0.2';hash='29E1A262D3E485E4A2FCA205FD4E409A7B31E65C6FE95960244AB9B519C00710'},
    @{version='1.0.2-fix1';hash='13A9453AFA4588B697A45704E5041A01E5D08223B656CC2190D7B26D598A82D2'},
    @{version='1.0.2-fix2';hash='FCA5ADD9CDCB6CE8EC0536A0CD96B8E5E86118A0089CB0B3778A7BB410846AB1'},
    @{version='1.0.2-fix3';hash='F24A580F3BC067D2CE116DDC07D913780CF1B8F6B03418375A49DC48744059F6'},
    @{version='1.0.2-fix4';hash='A1E5697527044DE9A0195F9249FC46F684E1FC351ABACED4DA637E7E07731275'},
    @{version='1.0.2-fix5';hash='E0D48C499B55BBACB22E9D3D4D821D912D2298317AE9AEE8539C55F5C9B32EE6'},
    @{version='1.0.2-fix6';hash='C97D0ED6F6B958B8394F9659D63AF4D0BC5EB73751DCB82277D17AE0A2F4ACD7'}
)
$source = Join-Path $root 'src-tauri\target\release\deck-studio.exe'
foreach ($base in $bases) {
    $base.path = Join-Path $root ('releases\' + $base.version + '\deck-studio.exe')
    if ((Get-FileHash -LiteralPath $base.path).Hash -ne $base.hash) { throw "Base divergente: $($base.version)" }
}
if ((Get-Item -LiteralPath $source).VersionInfo.FileVersion -ne '1.0.2') { throw 'Build deve permanecer em 1.0.2.' }
$release = Join-Path $root 'releases\1.0.2-atual'
$output = Join-Path $root 'output\1.0.2-atual'
New-Item -ItemType Directory -Path $release,$output -Force | Out-Null
$candidate = Join-Path $release 'deck-studio.exe'
# Match Tauri's NSIS bundle marker without creating a full installer. Its updater
# reads this marker to select the Windows installer type for future updates.
$bytes = [IO.File]::ReadAllBytes($source)
$text = [Text.Encoding]::Latin1.GetString($bytes)
$unknown = '__TAURI_BUNDLE_TYPE_VAR_UNK'
$nsis = '__TAURI_BUNDLE_TYPE_VAR_NSS'
$positions = @([regex]::Matches($text, [regex]::Escape($unknown)))
if ($positions.Count -ne 1) { throw "Marcador de pacote inesperado: $($positions.Count). Compile com --no-bundle antes de preparar o patch." }
[Array]::Copy([Text.Encoding]::ASCII.GetBytes($nsis), 0, $bytes, $positions[0].Index, $nsis.Length)
[IO.File]::WriteAllBytes($candidate, $bytes)
$build = Join-Path $root ('test-results\patch102-atual-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $build -Force | Out-Null
$delta = Join-Path $build 'update.pat'
$helper = Join-Path $build 'DeckPatchProcess.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o auxiliar de fechamento do Deck.' }
# VPatch stores multiple source checksums in one delta file.
foreach ($base in $bases) {
    & (Join-Path $NsisRoot 'Bin\GenPat.exe') $base.path $candidate $delta
    if ($LASTEXITCODE -ne 0) { throw "Falha ao gerar delta para $($base.version)." }
}
$patch = Join-Path $output 'DeckStudio-1.0.2-Patch-Atual-x64.exe'
$sensors = Join-Path $root 'src-tauri\sensors'
if (!(Test-Path -LiteralPath (Join-Path $sensors 'DeckSensors-Service-Setup.exe'))) { throw 'Compile o instalador do serviço antes do patch.' }
& (Join-Path $NsisRoot 'makensis.exe') /INPUTCHARSET UTF8 "/DPROCESS_HELPER=$helper" "/DSENSOR_DIR=$sensors" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.0.2-atual.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch.' }
[ordered]@{version='1.0.2';edition='atual-20261031';bases=@($bases | ForEach-Object { @{version=$_.version;sha256=$_.hash} });candidateSha256=(Get-FileHash -LiteralPath $candidate).Hash;patchSha256=(Get-FileHash -LiteralPath $patch).Hash} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $release 'BASE.json') -Encoding utf8
Get-FileHash -LiteralPath $patch -Algorithm SHA256
