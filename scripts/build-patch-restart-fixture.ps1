$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$dir=Join-Path $root ('test-results\patch-restart-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$install=Join-Path $dir 'install'
New-Item -ItemType Directory -Path $dir,$install -Force | Out-Null
$base=Join-Path $install 'deck-studio.exe'
Copy-Item -LiteralPath (Join-Path $root 'src-tauri\target\debug\deck-studio.exe') -Destination $base
Copy-Item -LiteralPath (Join-Path $root 'releases\1.0.2\uninstall.exe') -Destination $install
$candidate=Join-Path $dir 'candidate.exe'
# A harmless PE overlay distinguishes the two debug binaries. Both retain the
# isolated-data support; a release binary must never be launched in this test.
$bytes=[IO.File]::ReadAllBytes($base) + [Text.Encoding]::ASCII.GetBytes('DeckPatchRestartFixture')
[IO.File]::WriteAllBytes($candidate,$bytes)
$helper=Join-Path $dir 'DeckPatchProcess.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if($LASTEXITCODE -ne 0){throw 'helper compile failed'}
$delta=Join-Path $dir 'update.pat'
$nsis="$env:LOCALAPPDATA\tauri\NSIS"
& (Join-Path $nsis 'Bin\GenPat.exe') $base $candidate $delta
if($LASTEXITCODE -ne 0){throw 'delta failed'}
$patch=Join-Path $dir 'patch.exe'
& (Join-Path $nsis 'makensis.exe') /INPUTCHARSET UTF8 /DPATCH_TEST_TRACE "/DPROCESS_HELPER=$helper" "/DSENSOR_DIR=$root\src-tauri\sensors" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" (Join-Path $root 'packaging\patch-1.0.2-fix6.nsi')
if($LASTEXITCODE -ne 0){throw 'patch failed'}
@{dir=$dir;exe=$base;patch=$patch;helper=$helper;candidateHash=(Get-FileHash $candidate).Hash;baseHash=(Get-FileHash $base).Hash} | ConvertTo-Json | Set-Content (Join-Path $root 'test-results\patch-restart-fixture.json')
Get-Content (Join-Path $root 'test-results\patch-restart-fixture.json')
