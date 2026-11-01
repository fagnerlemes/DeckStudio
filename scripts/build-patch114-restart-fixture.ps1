$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$dir = Join-Path $root ('test-results\patch114-restart-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$install = Join-Path $dir 'install'
New-Item -ItemType Directory -Path $install -Force | Out-Null
$base = Join-Path $install 'deck-studio.exe'
Copy-Item -LiteralPath (Join-Path $root 'src-tauri\target\debug\deck-studio.exe') -Destination $base
if ((Get-Item -LiteralPath $base).VersionInfo.FileVersion -ne '1.1.4') { throw 'Compile o debug 1.1.4 primeiro.' }
Copy-Item -LiteralPath (Join-Path $root 'releases\1.1.3\uninstall.exe') -Destination $install
$candidate = Join-Path $dir 'candidate.exe'
# Both executables are private-data debug binaries. Only this fixture adjusts
# the production version guard from 1.1.3 to 1.1.4 for its debug base.
[IO.File]::WriteAllBytes($candidate, ([IO.File]::ReadAllBytes($base) + [Text.Encoding]::ASCII.GetBytes('DeckPatch114RestartFixture')))
$helper = Join-Path $dir 'DeckPatchProcess.exe'
$cleanup = Join-Path $dir 'DeckPatchCleanup.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if ($LASTEXITCODE -ne 0) { throw 'Process helper compile failed' }
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$cleanup" (Join-Path $root 'packaging\patch-backup-cleanup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Cleanup helper compile failed' }
$delta = Join-Path $dir 'update.pat'
$nsis = "$env:LOCALAPPDATA\tauri\NSIS"
& (Join-Path $nsis 'Bin\GenPat.exe') $base $candidate $delta
if ($LASTEXITCODE -ne 0) { throw 'Delta failed' }
$patch = Join-Path $dir 'patch.exe'
$candidateHash = (Get-FileHash -LiteralPath $candidate).Hash
$baseHash = (Get-FileHash -LiteralPath $base).Hash
$uninstallerHash = (Get-FileHash -LiteralPath (Join-Path $install 'uninstall.exe')).Hash
$newUninstaller = Join-Path $root 'releases\1.1.4\uninstall.exe'
$newUninstallerHash = (Get-FileHash -LiteralPath $newUninstaller).Hash
$script = Join-Path $dir 'fixture.nsi'
$template = [IO.File]::ReadAllText((Join-Path $root 'packaging\patch-1.1.4.nsi'))
if (!$template.Contains('IntCmp $1 196608 0 failed failed')) { throw 'Unexpected production guard' }
[IO.File]::WriteAllText($script,$template.Replace('IntCmp $1 196608 0 failed failed','IntCmp $1 262144 0 failed failed'),[Text.UTF8Encoding]::new($false))
& (Join-Path $nsis 'makensis.exe') /V2 /INPUTCHARSET UTF8 /DPATCH_TEST_TRACE "/DNEW_UNINSTALLER=$newUninstaller" "/DNEW_UNINSTALLER_HASH=$newUninstallerHash" "/DPROCESS_HELPER=$helper" "/DCLEANUP_HELPER=$cleanup" "/DCANDIDATE_HASH=$candidateHash" "/DBASE_HASH=$baseHash" "/DUNINSTALLER_HASH=$uninstallerHash" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" $script
if ($LASTEXITCODE -ne 0) { throw 'Patch failed' }
$oldBackups = @('deck-studio.0.4.4.backup.exe','deck-studio.1.1.0-before-1.1.3.exe','uninstall.1.1.0-before-1.1.3.exe')
foreach ($name in $oldBackups) { [IO.File]::WriteAllText((Join-Path $install $name), 'Old backup fixture') }
[IO.File]::WriteAllText((Join-Path $install 'unrelated.exe'), 'Must remain')
@{dir=$dir;exe=$base;patch=$patch;helper=$helper;backupName='deck-studio.1.1.3-before-1.1.4.exe';candidateHash=$candidateHash;baseHash=$baseHash;cleanupBackupNames=$oldBackups;uninstallerBackupName='uninstall.1.1.3-before-1.1.4.exe';uninstallerHash=$uninstallerHash} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root 'test-results\patch-restart-fixture.json')
Get-Content -LiteralPath (Join-Path $root 'test-results\patch-restart-fixture.json')
