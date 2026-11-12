$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$dir=Join-Path $root 'test-results\fixtures'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$framework=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
& (Join-Path $framework 'csc.exe') /nologo /target:winexe /platform:x64 /codepage:65001 "/out:$dir\wpf-tray-fixture.exe" "/reference:$framework\WPF\PresentationFramework.dll" "/reference:$framework\WPF\PresentationCore.dll" "/reference:$framework\WPF\WindowsBase.dll" "/reference:$framework\System.Xaml.dll" (Join-Path $PSScriptRoot 'wpf-tray-fixture.cs')
if($LASTEXITCODE -ne 0){throw 'WPF fixture compilation failed'}
