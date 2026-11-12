param([string]$NsisRoot = "$env:LOCALAPPDATA\tauri\NSIS")
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$dir = Join-Path $root ('test-results\patch115-restart-' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$install = Join-Path $dir 'install'
New-Item -ItemType Directory -Path $dir,$install -Force | Out-Null
$base = Join-Path $install 'deck-studio.exe'
Copy-Item -LiteralPath (Join-Path $root 'src-tauri\target\debug\deck-studio.exe') -Destination $base
Copy-Item -LiteralPath (Join-Path $root 'releases\1.1.4-fix3\uninstall.exe') -Destination $install
$candidate = Join-Path $dir 'candidate.exe'
# Debug-only private data paths survive the restart. The PE overlay identifies
# the test candidate; neither binary is a distribution or touches the real Deck.
$bytes = [IO.File]::ReadAllBytes($base) + [Text.Encoding]::ASCII.GetBytes('DeckPatch115RestartFixture')
[IO.File]::WriteAllBytes($candidate,$bytes)
$helper = Join-Path $dir 'DeckPatchProcess.exe'
$cleanup = Join-Path $dir 'DeckPatchCleanup.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$helper" (Join-Path $root 'packaging\patch-process-helper.cs')
if ($LASTEXITCODE -ne 0) { throw 'Process helper compile failed' }
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$cleanup" (Join-Path $root 'packaging\patch-backup-cleanup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Cleanup helper compile failed' }
$delta = Join-Path $dir 'update.pat'
$nsis = $NsisRoot
& (Join-Path $nsis 'Bin\GenPat.exe') $base $candidate $delta
if ($LASTEXITCODE -ne 0) { throw 'Delta failed' }
$fixtureNsi = Join-Path $dir 'fixture.nsi'
$nsiText = [IO.File]::ReadAllText((Join-Path $root 'packaging\patch-1.1.5.nsi')).Replace('IntCmp $1 262144 0 failed failed','IntCmp $1 327680 0 failed failed')
[IO.File]::WriteAllText($fixtureNsi,$nsiText,[Text.UTF8Encoding]::new($false))
$patch = Join-Path $dir 'patch.exe'
$candidateHash = (Get-FileHash -LiteralPath $candidate).Hash
$baseHash = (Get-FileHash -LiteralPath $base).Hash
$uninstallerHash = (Get-FileHash -LiteralPath (Join-Path $install 'uninstall.exe')).Hash
$newUninstaller = Join-Path $root 'releases\1.1.5\uninstall.exe'
$newUninstallerHash = (Get-FileHash -LiteralPath $newUninstaller).Hash
$keyboard = Join-Path $root 'releases\1.1.5\DeckShortcut.exe'
& (Join-Path $nsis 'makensis.exe') /V2 /INPUTCHARSET UTF8 /DPATCH_TEST_TRACE "/DNEW_UNINSTALLER=$newUninstaller" "/DNEW_UNINSTALLER_HASH=$newUninstallerHash" "/DKEYBOARD_HELPER=$keyboard" "/DPROCESS_HELPER=$helper" "/DCLEANUP_HELPER=$cleanup" "/DCANDIDATE_HASH=$candidateHash" "/DBASE_HASH=$baseHash" "/DUNINSTALLER_HASH=$uninstallerHash" "/DPATCH_DATA=$delta" "/DPATCH_OUT=$patch" $fixtureNsi
if ($LASTEXITCODE -ne 0) { throw 'Patch failed' }
$oldBackups = @('deck-studio.0.4.4.backup.exe','deck-studio.1.0.2-before-fix6.exe','uninstall.1.1.0-before-fix4.exe')
foreach ($name in $oldBackups) { [IO.File]::WriteAllText((Join-Path $install $name), 'Old backup fixture') }
[IO.File]::WriteAllText((Join-Path $install 'unrelated.exe'), 'Must remain')
@{dir=$dir;exe=$base;patch=$patch;helper=$helper;backupName='deck-studio.1.1.4-before-1.1.5.exe';candidateHash=$candidateHash;baseHash=$baseHash;cleanupBackupNames=$oldBackups;uninstallerBackupName='uninstall.1.1.4-before-1.1.5.exe';uninstallerHash=$uninstallerHash} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root 'test-results\patch-restart-fixture.json')
Get-Content -LiteralPath (Join-Path $root 'test-results\patch-restart-fixture.json')
