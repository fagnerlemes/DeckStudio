$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testRoot=Join-Path $root ('test-results\patch120-bases-'+[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
New-Item -ItemType Directory -Path $testRoot | Out-Null
$patch=Join-Path $root 'output\1.2.0\DeckStudio-1.2.0-Patch-Atual-x64.exe'
$candidate=(Get-FileHash -LiteralPath (Join-Path $root 'releases\1.2.0\deck-studio.exe')).Hash
$installed='C:\Users\Fagner Lemes\AppData\Local\Deck Studio\deck-studio.exe'
$before=(Get-FileHash -LiteralPath $installed).Hash
$reports=@()
foreach($version in @('1.1.5','1.1.6','1.1.7','1.1.8','1.1.8-rev2','1.1.8-rev3','1.1.8-rev4','1.1.8-rev5')) {
 $dir=Join-Path $testRoot $version
 if(![IO.Path]::GetFullPath($dir).StartsWith($testRoot+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Destino fora da fixture.'}
 New-Item -ItemType Directory -Path $dir | Out-Null
 $base=Join-Path $root "releases\$version\deck-studio.exe"
 $uninstall=Join-Path $root "releases\$version\uninstall.exe"
 $baseHash=(Get-FileHash -LiteralPath $base).Hash
 Copy-Item -LiteralPath $base,$uninstall -Destination $dir
 [IO.File]::WriteAllText((Join-Path $dir 'private-sentinel.txt'),'preserve this file')
 $proc=Start-Process -FilePath $patch -ArgumentList "/S /D=$dir" -WindowStyle Hidden -PassThru
 if(!$proc.WaitForExit(60000) -or $proc.ExitCode -ne 0){throw "Falha na base $version"}
 if((Get-FileHash -LiteralPath (Join-Path $dir 'deck-studio.exe')).Hash -ne $candidate){throw 'Candidata divergente'}
 $number=$version.Split('-')[0]
 if((Get-FileHash -LiteralPath (Join-Path $dir "deck-studio.$number-before-1.2.0.exe")).Hash -ne $baseHash){throw 'Backup divergente'}
 if((Get-FileHash -LiteralPath (Join-Path $dir 'uninstall.exe')).Hash -ne (Get-FileHash -LiteralPath $uninstall).Hash){throw 'Desinstalador alterado'}
 if([IO.File]::ReadAllText((Join-Path $dir 'private-sentinel.txt')) -ne 'preserve this file'){throw 'Sentinela alterada'}
 $reports+=@{base=$version;passed=$true;backupPreserved=$true}
 Write-Output "$version aprovada"
}
if((Get-FileHash -LiteralPath $installed).Hash -ne $before){throw 'Instalação pessoal divergente'}
@{passed=$true;testRoot=$testRoot;installedHash=$before;bases=$reports}|ConvertTo-Json -Depth 4|Set-Content -LiteralPath (Join-Path $testRoot 'report.json')
Write-Output $testRoot
