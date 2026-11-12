$ErrorActionPreference='Stop'
$source=$PSScriptRoot
$destination=Join-Path $env:LOCALAPPDATA 'DeckStudioEdge'
New-Item -ItemType Directory -Path $destination -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'DeckStudioEdge.exe') -Destination $destination
$id=(Get-Content -LiteralPath (Join-Path $source 'extension-id.txt') -Raw).Trim()
if($id -notmatch '^[a-p]{32}$'){throw 'Identificador inválido.'}
$manifest=Join-Path $destination 'com.deckstudio.tabs.json'
@{name='com.deckstudio.tabs';description='Deck Studio Edge bridge';path=(Join-Path $destination 'DeckStudioEdge.exe');type='stdio';allowed_origins=@("chrome-extension://$id/")} | ConvertTo-Json | Set-Content -LiteralPath $manifest -Encoding ascii
$key='HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\com.deckstudio.tabs'
New-Item -Path $key -Force | Out-Null
Set-Item -LiteralPath $key -Value $manifest
Write-Host 'Integração registrada. No Edge, carregue a pasta da extensão conforme LEIA-ME.'
