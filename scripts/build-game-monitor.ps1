$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$dir=Join-Path $root 'src-tauri\game-monitor'
$exe=Join-Path $dir 'PresentMon.exe'
$hash='B2A706BC6AD475749E3B7E3409263AA1E6906D45BDCF993F6DBC0F660188F1AF'
if (!(Test-Path -LiteralPath $exe) -or (Get-FileHash -LiteralPath $exe).Hash -ne $hash) {throw 'Colete e verifique o PresentMon 2.6.0 oficial antes de compilar.'}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$dir\DeckGameMonitor.exe" (Join-Path $root 'packaging\game-monitor-helper.cs')
if($LASTEXITCODE -ne 0){throw 'Falha ao compilar monitor de jogos.'}
