$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
try {
    if (Get-Process -Name 'deck-studio' -ErrorAction SilentlyContinue) { throw 'Feche o Deck Studio pela bandeja antes de continuar.' }
    $release = Get-Content -LiteralPath (Join-Path $root 'maintenance\private\personal-release-1.0.0.json') -Raw | ConvertFrom-Json
    if ((Get-FileHash -LiteralPath $release.installer).Hash -ne $release.installerSha256) { throw 'O instalador não confere com a versão validada.' }
    $backup = $release.backup
    if (Test-Path -LiteralPath (Join-Path $root 'maintenance\preview-1.1\data\config.json')) {
        Write-Host 'Guardando e conferindo o painel mais recente da prévia...'
        $fresh = (& (Join-Path $PSScriptRoot 'backup-preview.ps1') -Label 'before-personal-install-1.0.0') | ConvertFrom-Json
        $backup = $fresh.destination
    }
    Write-Host 'Instalando Deck Studio 1.0.0...'
    $process = Start-Process -FilePath $release.installer -ArgumentList '/S /NS' -WindowStyle Hidden -PassThru -Wait
    if ($process.ExitCode -ne 0) { throw "O instalador retornou $($process.ExitCode). O backup está preservado em $backup" }
    $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Software\fagnerlemes\Deck Studio')
    if (!$key) { throw 'Não foi possível confirmar a pasta de instalação.' }
    $install = [string]$key.GetValue(''); $key.Close()
    $exe = Join-Path $install 'deck-studio.exe'
    if ((Get-FileHash -LiteralPath $exe).Hash -ne $release.installedExeSha256) { throw 'O executável instalado não confere com a versão validada.' }
    Write-Host 'Restaurando seu painel e o perfil local do mini navegador...'
    & (Join-Path $PSScriptRoot 'restore-preview-panel.ps1') -BackupDirectory $backup
    Write-Host 'Concluído. O painel anterior também ficou guardado em uma pasta de segurança no AppData.'
    Start-Process -FilePath $exe
} catch {
    Write-Host ('Não foi possível concluir: ' + $_.Exception.Message) -ForegroundColor Red
    Read-Host 'Pressione Enter para fechar'
    exit 1
}
