$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$dest = Join-Path $root 'src-tauri\keyboard'
New-Item -ItemType Directory -Path $dest -Force | Out-Null
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /r:System.Windows.Forms.dll "/out:$dest\DeckShortcut.exe" (Join-Path $root 'packaging\shortcut-host.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar auxiliar de teclado' }
