param([string]$Root = (Split-Path $PSScriptRoot -Parent), [switch]$StageOnly)
$ErrorActionPreference='Stop'
$Root=(Resolve-Path -LiteralPath $Root).Path
$testRoot=Join-Path $Root ('test-results\release-'+[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$install=Join-Path $testRoot 'installation'
if(-not [IO.Path]::GetFullPath($install).StartsWith($Root+'\test-results\',[StringComparison]::OrdinalIgnoreCase)){throw 'Destino de teste fora do projeto.'}
New-Item -ItemType Directory -Path $install -Force | Out-Null
$hive=[Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]::CurrentUser,[Microsoft.Win32.RegistryView]::Registry64)
$keyNames=@('Software\fagnerlemes\Deck Studio','Software\Microsoft\Windows\CurrentVersion\Uninstall\Deck Studio')
$snapshots=@()
foreach($name in $keyNames){
 $key=$hive.OpenSubKey($name);$values=@()
 if($key){if($key.SubKeyCount -gt 0){$key.Close();throw 'Registro tem subchaves inesperadas; teste cancelado antes de alterar.'};foreach($valueName in $key.GetValueNames()){$values+=@{Name=$valueName;Value=$key.GetValue($valueName,$null,[Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames);Kind=$key.GetValueKind($valueName)}}}
 $snapshots+=@{Path=$name;Exists=($null-ne$key);Values=$values};if($key){$key.Close()}
}
$snapshots | Export-Clixml -LiteralPath (Join-Path $testRoot 'registry-before.xml')
$oldInstall=($snapshots[0].Values|Where-Object Name -eq '').Value
$oldExe=if($oldInstall){Join-Path $oldInstall 'deck-studio.exe'}else{''}
$oldHash=if($oldExe -and (Test-Path -LiteralPath $oldExe)){(Get-FileHash -LiteralPath $oldExe -Algorithm SHA256).Hash}else{''}
$userConfig=Join-Path 'C:\Users\Fagner Lemes\AppData\Local\com.fagnerlemes.deckstudio' 'config.json'
$configHash=if(Test-Path -LiteralPath $userConfig){(Get-FileHash -LiteralPath $userConfig -Algorithm SHA256).Hash}else{''}
$checks=[Collections.Generic.List[string]]::new()
function Run-Package([string]$path,[int]$expected=0){
 $process=Start-Process -FilePath $path -ArgumentList "/S /NS /D=$install" -WindowStyle Hidden -PassThru -Wait
 if($process.ExitCode -ne $expected){throw "Pacote retornou $($process.ExitCode), esperado $expected."}
}
try{
 $installer=Join-Path $Root 'src-tauri\target\release\bundle\nsis\Deck Studio_1.0.0_x64-setup.exe'
 $patch=Join-Path $Root 'output\1.0.0\DeckStudio-Patch-0.5.0-para-1.0.0-x64.exe'
 if($StageOnly){
  Run-Package $installer
  New-Item -ItemType Directory -Path (Join-Path $Root 'output\1.0.0'),(Join-Path $Root 'releases\0.5.0') -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $install 'deck-studio.exe') -Destination (Join-Path $Root 'output\1.0.0\DeckStudio.exe')
  New-Item -ItemType Directory -Force (Join-Path $Root 'releases\1.0.0') | Out-Null
  Copy-Item -LiteralPath (Join-Path $install 'uninstall.exe') -Destination (Join-Path $Root 'releases\1.0.0\uninstall.exe')
  $baseInstaller=Join-Path $Root 'output\0.5.0\Deck Studio_0.5.0_x64-setup.exe'
  if((Get-FileHash -LiteralPath $baseInstaller -Algorithm SHA256).Hash -ne '65E8F03F3E55FB293B2758B8392E067D26C00436CD231336EE733CA7D4D7F76D'){throw 'Instalador base foi alterado.'}
  Run-Package $baseInstaller
  Copy-Item -LiteralPath (Join-Path $install 'deck-studio.exe') -Destination (Join-Path $Root 'releases\0.5.0\deck-studio.exe')
  Copy-Item -LiteralPath (Join-Path $install 'uninstall.exe') -Destination (Join-Path $Root 'releases\0.5.0\uninstall.exe')
  $checks.Add('Bases extraídas executando os instaladores oficiais 1.0.0 e 0.5.0 em diretório isolado.')
 }else{
 $expectedSensors=Get-ChildItem -LiteralPath (Join-Path $Root 'src-tauri\sensors') -File
 function Check-Sensors {
   foreach($file in $expectedSensors){
     $actual=Join-Path $install ('sensors-1.0.0\'+$file.Name)
     if(!(Test-Path -LiteralPath $actual) -or (Get-FileHash -LiteralPath $actual).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash){throw "Componente de sensores divergente: $($file.Name)"}
   }
   $helper=Join-Path $install 'sensors-1.0.0\DeckSensors.exe'
   if((Get-Item -LiteralPath $helper).VersionInfo.FileVersion -ne '1.0.0.0'){throw 'Versão do leitor integrado divergente.'}
 }
 $releaseHash=(Get-FileHash -LiteralPath (Join-Path $Root 'output\1.0.0\DeckStudio.exe') -Algorithm SHA256).Hash
 Run-Package $installer
 if((Get-FileHash -LiteralPath (Join-Path $install 'deck-studio.exe') -Algorithm SHA256).Hash -ne $releaseHash){throw 'Instalador não produziu o binário esperado.'}
 if(-not (Test-Path -LiteralPath (Join-Path $install 'uninstall.exe'))){throw 'Desinstalador ausente.'}
 Check-Sensors
 $sensorDir=(Resolve-Path -LiteralPath (Join-Path $install 'sensors-1.0.0')).Path
 if(!$sensorDir.StartsWith($testRoot+'\')){throw 'Pasta de teste inesperada'}
 Remove-Item -LiteralPath $sensorDir -Recurse -Force
 $checks.Add('Instalador completo real executado silenciosamente em pasta isolada; executável idêntico ao release e desinstalador presente.')
 Copy-Item -LiteralPath (Join-Path $Root 'releases\0.5.0\deck-studio.exe') -Destination (Join-Path $install 'deck-studio.exe')
 Copy-Item -LiteralPath (Join-Path $Root 'releases\0.5.0\uninstall.exe') -Destination (Join-Path $install 'uninstall.exe')
 # Mark the isolated installed copy as the old version; all registration restored in finally.
 $key=$hive.OpenSubKey($keyNames[1],$true);$key.SetValue('DisplayVersion','0.5.0');$key.Close()
 $marker=Join-Path $install 'preserve-marker.txt';[IO.File]::WriteAllText($marker,'preserved')
 Run-Package $patch
 if((Get-FileHash -LiteralPath (Join-Path $install 'deck-studio.exe') -Algorithm SHA256).Hash -ne $releaseHash){throw 'Patch não produziu o binário esperado.'}
 if((Get-FileHash -LiteralPath (Join-Path $install 'deck-studio.0.5.0.backup.exe') -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath (Join-Path $Root 'releases\0.5.0\deck-studio.exe') -Algorithm SHA256).Hash){throw 'Base de rollback foi alterada.'}
 if([IO.File]::ReadAllText($marker)-ne'preserved'){throw 'Arquivo extra foi alterado.'}
 $key=$hive.OpenSubKey($keyNames[1]);$v=$key.GetValue('DisplayVersion');$key.Close();if($v-ne'1.0.0'){throw 'Versão do registro não atualizada.'}
 Check-Sensors
 if((Get-FileHash -LiteralPath (Join-Path $install 'uninstall.exe')).Hash -ne (Get-FileHash -LiteralPath (Join-Path $Root 'releases\1.0.0\uninstall.exe')).Hash){throw 'Desinstalador não atualizado pelo patch.'}
 $checks.Add('Patch binário sobre cópia oficial 0.5.0 produziu exatamente 1.0.0; base de rollback, arquivo extra e registro verificados.')
 Run-Package $patch 2
 if((Get-FileHash -LiteralPath (Join-Path $install 'deck-studio.exe') -Algorithm SHA256).Hash -ne $releaseHash){throw 'Reaplicação modificou o binário.'}
 $checks.Add('Patch recusa versão 1.0.0 sem modificar arquivos.')
 $install=Join-Path $testRoot 'portable-and-rejection'
 New-Item -ItemType Directory -Path $install -Force | Out-Null
 $portableBase=Join-Path $Root 'output\0.5.0\DeckStudio.exe'
 $candidate=Join-Path $install 'deck-studio.exe'
 Copy-Item -LiteralPath $portableBase -Destination $candidate
 $bytes=[IO.File]::ReadAllBytes($candidate);$bytes[$bytes.Length-1]=$bytes[$bytes.Length-1]-bxor 1;[IO.File]::WriteAllBytes($candidate,$bytes)
 $corruptHash=(Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash
 Run-Package $patch 2
 if((Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash-ne$corruptHash){throw 'Base incompatível modificada.'}
 Copy-Item -LiteralPath $portableBase -Destination $candidate -Force
 $lock=[IO.File]::Open($candidate,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::None)
 try{Run-Package $patch 2}finally{$lock.Dispose()}
 if((Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash-ne'392C0E5A88A69761D4CAFB47595E10C4F76B7A9F331F38825F3632E2D6BEDF47'){throw 'Base bloqueada modificada.'}
 Run-Package $patch
 if((Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash-ne$releaseHash){throw 'Patch da versão avulsa inválido.'}
 Check-Sensors
 $checks.Add('Base adulterada e arquivo bloqueado são recusados sem alteração; base avulsa oficial também atualiza para o mesmo executável final.')
 }
}finally{
 foreach($snapshot in $snapshots){
  if($snapshot.Exists){$key=$hive.CreateSubKey($snapshot.Path);foreach($valueName in $key.GetValueNames()){$key.DeleteValue($valueName,$false)};foreach($value in $snapshot.Values){$key.SetValue($value.Name,$value.Value,$value.Kind)};$key.Close()}
  else{$hive.DeleteSubKey($snapshot.Path,$false)}
 }
 $hive.Close()
}
if($oldHash -and (Get-FileHash -LiteralPath $oldExe -Algorithm SHA256).Hash -ne $oldHash){throw 'Instalação original foi modificada.'}
if($configHash -and (Get-FileHash -LiteralPath $userConfig -Algorithm SHA256).Hash -ne $configHash){throw 'Configuração original foi modificada durante o teste.'}
$checks.Add('Registro original restaurado; executável instalado do usuário e config.json permanecem idênticos.')
@{passed=$true;testRoot=$testRoot;checks=$checks}|ConvertTo-Json -Depth 5|Tee-Object -FilePath (Join-Path $testRoot 'report.json')
