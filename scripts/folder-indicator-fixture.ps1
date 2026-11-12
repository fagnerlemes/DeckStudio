param([ValidateSet('open','close')][string]$Mode,[string]$Path)
$ErrorActionPreference='Stop'
$testRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\test-results'))+'\'
$target=[IO.Path]::GetFullPath($Path)
if (!$target.StartsWith($testRoot,[StringComparison]::OrdinalIgnoreCase)) { throw 'Not an isolated test folder' }
$shell=New-Object -ComObject Shell.Application
if ($Mode -eq 'open') { $shell.Explore($target) }
for ($i=0;$i -lt 30;$i++) {
 $found=@($shell.Windows() | Where-Object { $_.LocationURL -and ([Uri]$_.LocationURL).IsFile -and ([Uri]$_.LocationURL).LocalPath.TrimEnd('\') -eq $target.TrimEnd('\') })
 if ($Mode -eq 'close') { foreach ($window in $found) { $window.Quit() }; break }
 if ($found.Count -gt 0) { Write-Output 'ready'; exit 0 }
 Start-Sleep -Milliseconds 100
}
if ($Mode -eq 'open') { throw 'Explorer did not expose the isolated folder' }
