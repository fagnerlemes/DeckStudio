$ErrorActionPreference = 'Stop'
$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$previewExe = Join-Path $projectRoot 'src-tauri\target\debug\deck-studio.exe'
if (-not (Test-Path -LiteralPath $previewExe)) {
    throw 'Compile a prévia com npm run tauri -- build --debug --no-bundle antes de abrir.'
}
# Only the debug executable accepts the isolated-data flag. Never use a release binary here.
$previewRoot = Join-Path $projectRoot 'maintenance\preview-1.1'
$env:DECK_STUDIO_TEST_DATA_DIR = Join-Path $previewRoot 'data'
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $previewRoot 'webview'
New-Item -ItemType Directory -Path $env:DECK_STUDIO_TEST_DATA_DIR -Force | Out-Null
Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
Start-Process -FilePath $previewExe -WorkingDirectory $projectRoot -WindowStyle Hidden
