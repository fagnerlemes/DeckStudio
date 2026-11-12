$ErrorActionPreference='Stop'
$key='HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\com.deckstudio.tabs'
if(Test-Path -LiteralPath $key){Remove-Item -LiteralPath $key}
Write-Host 'Registro removido. Remova também a extensão em edge://extensions.'
