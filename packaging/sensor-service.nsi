Unicode true
RequestExecutionLevel admin
ManifestDPIAware true
SilentInstall silent
SilentUnInstall silent
SetCompressor /SOLID lzma
!include LogicLib.nsh
Name "Deck Studio Sensores"
OutFile "${SERVICE_SETUP}"
VIProductVersion "1.0.1.0"
VIAddVersionKey "ProductName" "Deck Studio Sensores"
VIAddVersionKey "FileDescription" "Serviço de leitura de temperaturas do Deck Studio"
VIAddVersionKey "FileVersion" "1.0.1.0"
VIAddVersionKey "LegalCopyright" "Fagner Lemes"
Var Created
Var Registered
Function .onInit
 SetRegView 64
 SetShellVarContext all
 ; Fixed machine directory: never execute an elevated service from AppData.
 StrCpy $INSTDIR "$PROGRAMFILES64\Deck Studio Sensors"
FunctionEnd
Section
 StrCpy $Created 0
 StrCpy $Registered 0
 ReadRegStr $0 HKLM "SYSTEM\CurrentControlSet\Services\DeckStudioSensors" "ImagePath"
 ${If} $0 != ""
  ${If} $0 == '"$INSTDIR\DeckSensors.exe" --service'
   nsExec::ExecToStack '"$SYSDIR\sc.exe" start DeckStudioSensors'
   Pop $1
   Pop $2
   ${If} $1 == 0
    SetErrorLevel 0
    Quit
   ${ElseIf} $1 == 1056
    SetErrorLevel 0
    Quit
   ${EndIf}
  ${EndIf}
  Goto failed
 ${EndIf}
 ; Refuse pre-existing folders, including links; never overwrite unknown files.
 System::Call 'kernel32::GetFileAttributesW(w "$INSTDIR") i.r0'
 IntCmp $0 -1 0 failed failed
 ClearErrors
 CreateDirectory "$INSTDIR"
 IfErrors failed
 StrCpy $Created 1
 ; Remove inherited/creator write permissions before installing executable code.
 nsExec::ExecToStack '"$SYSDIR\icacls.exe" "$INSTDIR" /inheritance:r /grant:r *S-1-5-18:(OI)(CI)F *S-1-5-32-544:(OI)(CI)F *S-1-5-32-545:(OI)(CI)RX'
 Pop $0
 Pop $1
 IntCmp $0 0 0 rollback rollback
 SetOutPath "$INSTDIR"
 ClearErrors
 File "${SENSOR_DIR}\DeckSensors.exe"
 File "${SENSOR_DIR}\DeckSensors.exe.config"
 File "${SENSOR_DIR}\*.dll"
 File "${SENSOR_DIR}\*.txt"
 File "${SENSOR_DIR}\*.json"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 IfErrors rollback
 nsExec::ExecToStack '"$SYSDIR\icacls.exe" "$INSTDIR" /setowner *S-1-5-32-544 /T'
 Pop $0
 Pop $1
 IntCmp $0 0 0 rollback rollback
 nsExec::ExecToStack '"$SYSDIR\sc.exe" create DeckStudioSensors binPath= "\"$INSTDIR\DeckSensors.exe\" --service" start= auto obj= LocalSystem DisplayName= "Deck Studio Sensores"'
 Pop $0
 Pop $1
 IntCmp $0 0 0 rollback rollback
 StrCpy $Registered 1
 nsExec::ExecToStack '"$SYSDIR\sc.exe" description DeckStudioSensors "Leitura local de temperaturas para o Deck Studio. Suspende a coleta quando não há solicitações."'
 Pop $0
 Pop $1
 nsExec::ExecToStack '"$SYSDIR\sc.exe" failure DeckStudioSensors reset= 86400 actions= restart/60000/restart/60000/restart/60000'
 Pop $0
 Pop $1
 nsExec::ExecToStack '"$SYSDIR\sc.exe" start DeckStudioSensors'
 Pop $0
 Pop $1
 IntCmp $0 0 0 rollback rollback
 WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DeckStudioSensors" "DisplayName" "Deck Studio Sensores"
 WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DeckStudioSensors" "DisplayVersion" "1.0.1"
 WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DeckStudioSensors" "Publisher" "Fagner Lemes"
 WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DeckStudioSensors" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DeckStudioSensors" "InstallLocation" "$INSTDIR"
 WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DeckStudioSensors" "NoModify" 1
 WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DeckStudioSensors" "NoRepair" 1
 SetErrorLevel 0
 Goto done
 rollback:
 ${If} $Registered == 1
  nsExec::ExecToStack '"$SYSDIR\sc.exe" delete DeckStudioSensors'
  Pop $0
  Pop $1
 ${EndIf}
 ${If} $Created == 1
  ; INSTDIR is fixed in .onInit and this folder was created by this run.
  SetOutPath "$TEMP"
  RMDir /r "$INSTDIR"
 ${EndIf}
 failed:
 MessageBox MB_ICONSTOP|MB_OK "Não foi possível configurar Deck Studio Sensores. Se o componente já aparece nos aplicativos instalados do Windows, remova-o e tente autorizar novamente."
 SetErrorLevel 2
 done:
SectionEnd
Function un.onInit
 SetRegView 64
 SetShellVarContext all
 StrCmp $INSTDIR "$PROGRAMFILES64\Deck Studio Sensors" +2
 Abort
FunctionEnd
Section Uninstall
 ReadRegStr $0 HKLM "SYSTEM\CurrentControlSet\Services\DeckStudioSensors" "ImagePath"
 ${If} $0 != '"$INSTDIR\DeckSensors.exe" --service'
  SetErrorLevel 2
  Abort
 ${EndIf}
 ExecWait '"$INSTDIR\DeckSensors.exe" --stop-service' $0
 IntCmp $0 0 +3
 SetErrorLevel 2
 Abort
 nsExec::ExecToStack '"$SYSDIR\sc.exe" delete DeckStudioSensors'
 Pop $0
 Pop $1
 IntCmp $0 0 +3
 SetErrorLevel 2
 Abort
 DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DeckStudioSensors"
 SetOutPath "$TEMP"
 RMDir /r "$INSTDIR"
 SetErrorLevel 0
SectionEnd
