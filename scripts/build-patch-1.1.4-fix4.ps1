param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$baseHash = '3AFBF99401CB3C13ADA61970B8E1D02AFE9D947EFB59EB181DC3935056980846'
$base = Join-Path $root 'releases\1.1.4-fix3\deck-studio.exe'
if ((Get-FileHash -LiteralPath $base).Hash -ne $baseHash) { throw 'Base 1.1.4 divergente.' }
$release = Join-Path $root 'releases\1.1.4-fix4'
$output = Join-Path $root 'output\1.1.4-fix4'
if (Test-Path -LiteralPath (Join-Path $release 'BASE.json')) { throw 'Candidata ja arquivada. Preserve-a antes de criar outra.' }
$build = Join-Path $root ('test-results\patch114-fix4-build-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $release,$output,$build -Force | Out-Null
$generated = Join-Path $root 'src-tauri\target\release\nsis\x64'
$setup = Join-Path $root 'src-tauri\target\release\bundle\nsis\Deck Studio_1.1.4_x64-setup.exe'
$source = Join-Path $root 'src-tauri\target\release\deck-studio.exe'
if ((Get-Item -LiteralPath $source).VersionInfo.FileVersion -ne '1.1.4') { throw 'Versao inesperada.' }
# Extract the bundled binary only; never execute the full installer.
& 'C:\Program Files\7-Zip\7z.exe' e $setup 'deck-studio.exe' "-o$build" -y | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Falha ao extrair binario do instalador.' }
# Tauri restores UNK in its build output after putting NSS into the bundle.
# Compare every byte after applying only that documented three-byte marker.
$expectedBytes = [IO.File]::ReadAllBytes($source)
$marker = '__TAURI_BUNDLE_TYPE_VAR_UNK'
$positions = @([regex]::Matches([Text.Encoding]::ASCII.GetString($expectedBytes), [regex]::Escape($marker)))
if ($positions.Count -eq 1) {
    $replacement = [Text.Encoding]::ASCII.GetBytes('__TAURI_BUNDLE_TYPE_VAR_NSS')
    [Array]::Copy($replacement,0,$expectedBytes,$positions[0].Index,$replacement.Length)
} elseif ($positions.Count -ne 0) { throw 'Marcador de pacote inesperado.' }
$expectedFile = Join-Path $build 'expected.exe'
[IO.File]::WriteAllBytes($expectedFile,$expectedBytes)
if ((Get-FileHash -LiteralPath (Join-Path $build 'deck-studio.exe')).Hash -ne (Get-FileHash -LiteralPath $expectedFile).Hash) { throw 'Binario do instalador diverge da compilacao.' }
$candidate = Join-Path $release 'deck-studio.exe'
Copy-Item -LiteralPath (Join-Path $build 'deck-studio.exe') -Destination $candidate
# NSIS emits its uninstaller at runtime. Replace the entire startup callback
# with a fixed workspace-only writer and Quit before any install section.
# Keep the fresh uninstall section so new resources are removed on uninstall.
$template = [IO.File]::ReadAllText((Join-Path $generated 'installer.nsi'))
if ($template -notmatch 'DeckShortcut.exe') { throw 'Template sem recursos novos.' }
$writer = Join-Path $build 'write-uninstaller.exe'
$uninstaller = Join-Path $release 'uninstall.exe'
$template = $template.Replace('!define OUTFILE "nsis-output.exe"', ('!define OUTFILE "' + $writer + '"'))
$init = 'Function .onInit' + "`r`n" + '  ClearErrors' + "`r`n" + '  WriteUninstaller "' + $uninstaller + '"' + "`r`n" + '  IfErrors 0 +3' + "`r`n" + '  SetErrorLevel 2' + "`r`n" + '  Quit' + "`r`n" + '  SetErrorLevel 0' + "`r`n" + '  Quit' + "`r`n" + 'FunctionEnd'
if ([regex]::Matches($template,'(?m)^Function \.onInit\r?$').Count -ne 1) { throw 'Callback inesperado.' }
$template = [regex]::Replace($template,'(?ms)^Function \.onInit\r?\n.*?^FunctionEnd', [Text.RegularExpressions.MatchEvaluator]{ param($m) $init })
$template = $template.Replace('Function .onInstSuccess','Function UnusedInstallSuccess')
$writerScript = Join-Path $build 'write-uninstaller.nsi'
[IO.File]::WriteAllText($writerScript,$template,[Text.UTF8Encoding]::new($false))
Push-Location $generated
try { & (Join-Path $NsisRoot 'makensis.exe') /NOCD /V2 /INPUTCHARSET UTF8 $writerScript; if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar extrator.' } } finally { Pop-Location }
$p = Start-Process -FilePath $writer -ArgumentList '/S' -WindowStyle Hidden -PassThru
if (!$p.WaitForExit(30000) -or $p.ExitCode -ne 0 -or !(Test-Path -LiteralPath $uninstaller)) { throw 'Falha ao extrair desinstalador.' }
$helper = Join-Path $build 'DeckPatchProcess.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar auxiliar.' }
$delta = Join-Path $build 'update.pat'
& (Join-Path $NsisRoot 'Bin\GenPat.exe') $base $candidate $delta
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar delta.' }
$keyboard = Join-Path $root 'src-tauri\keyboard\DeckShortcut.exe'
Copy-Item -LiteralPath $keyboard -Destination $release
$cleanup = Join-Path $build 'DeckPatchCleanup.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$cleanup" (Join-Path $root 'packaging\patch-backup-cleanup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar limpeza' }
$uninstallerBaseHash = (Get-FileHash -LiteralPath (Join-Path $root 'releases\1.1.4-fix3\uninstall.exe')).Hash
$uninstallerHash = (Get-FileHash -LiteralPath $uninstaller).Hash
$candidateHash = (Get-FileHash -LiteralPath $candidate).Hash
$patch = Join-Path $output 'DeckStudio-1.1.4-Patch-Fix-4-x64.exe'
& (Join-Path $NsisRoot 'makensis.exe') /V2 /INPUTCHARSET UTF8 "/DNEW_UNINSTALLER=$uninstaller" "/DKEYBOARD_HELPER=$keyboard" "/DPROCESS_HELPER=$helper" "/DCLEANUP_HELPER=$cleanup" "/DCANDIDATE_HASH=$candidateHash" "/DBASE_HASH=$baseHash" "/DUNINSTALLER_HASH=$uninstallerBaseHash" "/DNEW_UNINSTALLER_HASH=$uninstallerHash" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.1.4-fix4.nsi')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar patch' }
[ordered]@{version='1.1.4';edition='Fix 4';baseVersion='1.1.4 Fix 3';baseSha256=$baseHash;candidateSha256=$candidateHash;uninstallerSha256=$uninstallerHash;keyboardSha256=(Get-FileHash -LiteralPath $keyboard).Hash;patchSha256=(Get-FileHash -LiteralPath $patch).Hash;build=$build} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $release 'BASE.json') -Encoding utf8
Get-Content -LiteralPath (Join-Path $release 'BASE.json')
