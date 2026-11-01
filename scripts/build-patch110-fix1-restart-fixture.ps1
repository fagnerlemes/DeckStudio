$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$dir=Join-Path $root ('test-results\patch110-fix1-restart-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$install=Join-Path $dir 'install'
New-Item -ItemType Directory -Path $dir,$install -Force | Out-Null
$base=Join-Path $install 'deck-studio.exe'
Copy-Item -LiteralPath (Join-Path $root 'src-tauri\target\debug\deck-studio.exe') -Destination $base
Copy-Item -LiteralPath (Join-Path $root 'releases\1.1.0\uninstall.exe') -Destination $install
$candidate=Join-Path $dir 'candidate.exe'
# Both binaries are debug builds and retain isolated test data directories.
# The harmless PE overlay makes the applied delta and restart verifiable.
$bytes=[IO.File]::ReadAllBytes($base) + [Text.Encoding]::ASCII.GetBytes('DeckPatch110Fix1RestartFixture')
[IO.File]::WriteAllBytes($candidate,$bytes)
$helper=Join-Path $dir 'DeckPatchProcess.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if($LASTEXITCODE -ne 0){throw 'Helper compile failed'}
$delta=Join-Path $dir 'update.pat'
$nsis="$env:LOCALAPPDATA\tauri\NSIS"
& (Join-Path $nsis 'Bin\GenPat.exe') $base $candidate $delta
if($LASTEXITCODE -ne 0){throw 'Delta failed'}
$patch=Join-Path $dir 'patch.exe'
& (Join-Path $nsis 'makensis.exe') /V2 /INPUTCHARSET UTF8 /DPATCH_TEST_TRACE "/DNEW_UNINSTALLER=$root\releases\1.1.0-fix1\uninstall.exe" "/DPROCESS_HELPER=$helper" "/DGAME_DIR=$root\src-tauri\game-monitor" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.1.0-fix1.nsi')
if($LASTEXITCODE -ne 0){throw 'Patch failed'}
@{dir=$dir;exe=$base;patch=$patch;helper=$helper;backupName='deck-studio.1.1.0-before-fix1.exe';candidateHash=(Get-FileHash -LiteralPath $candidate).Hash;baseHash=(Get-FileHash -LiteralPath $base).Hash} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root 'test-results\patch-restart-fixture.json')
Get-Content -LiteralPath (Join-Path $root 'test-results\patch-restart-fixture.json')
