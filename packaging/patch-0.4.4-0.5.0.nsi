Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
!ifndef PATCH_DATA
 !error "Defina PATCH_DATA"
!endif
!ifndef PATCH_OUT
 !error "Defina PATCH_OUT"
!endif
Name "Deck Studio - Atualização 0.4.4 para 0.5.0"
OutFile "${PATCH_OUT}"
InstallDir "__DECK_PATCH_DEFAULT__"

BrandingText "Deck Studio · By Fagner Lemes"
VIProductVersion "0.5.0.0"
VIAddVersionKey "ProductName" "Deck Studio Patch"
VIAddVersionKey "FileDescription" "Atualização Deck Studio 0.4.4 para 0.5.0"
VIAddVersionKey "FileVersion" "0.5.0.0"
VIAddVersionKey "LegalCopyright" "Fagner Lemes"
!define MUI_WELCOMEPAGE_TITLE "Atualizar Deck Studio para 0.5.0"
!define MUI_WELCOMEPAGE_TEXT "Este patch atualiza somente a versão oficial 0.4.4.$\r$\n$\r$\nEncerre o Deck Studio pelo ícone da bandeja antes de continuar.$\r$\n$\r$\nSeus perfis, imagens e dados do navegador serão preservados. O executável anterior ficará guardado na pasta de instalação."
!insertmacro MUI_PAGE_WELCOME
!define MUI_DIRECTORYPAGE_TEXT_TOP "Selecione a pasta em que o Deck Studio 0.4.4 está instalado."
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "PortugueseBR"
Function .onInit
 SetRegView 64
 SetShellVarContext current
 ${If} $INSTDIR == "__DECK_PATCH_DEFAULT__"
  ReadRegStr $INSTDIR HKCU "Software\fagnerlemes\Deck Studio" ""
  ${If} $INSTDIR == ""
   StrCpy $INSTDIR "$LOCALAPPDATA\Deck Studio"
  ${EndIf}
 ${EndIf}
FunctionEnd
Var Staged
Var Failure
Var SensorCreated
Var HadUninstaller
Section "Atualizar"
 StrCpy $SensorCreated 0
 StrCpy $HadUninstaller 0
 StrCpy $Failure "A pasta escolhida não contém a versão 0.4.4 do Deck Studio. Use o instalador completo para outras versões."
 IfFileExists "$INSTDIR\deck-studio.exe" 0 failed
 ClearErrors
 GetDLLVersion "$INSTDIR\deck-studio.exe" $0 $1
 IfErrors failed
 IntCmp $0 4 0 failed failed
 IntCmp $1 262144 0 failed failed
 StrCpy $Failure "Encerre o Deck Studio pela bandeja e tente novamente. Não foi possível acessar o executável para atualização."
 System::Call 'kernel32::CreateFileW(w "$INSTDIR\deck-studio.exe", i 0x80000000, i 0, p 0, i 3, i 0x80, p 0) p.r2'
 ${If} $2 == -1
  Goto failed
 ${EndIf}
 System::Call 'kernel32::CloseHandle(p r2)'
 StrCpy $Failure "Já existe um backup 0.4.4 nesta pasta. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.0.4.4.backup.exe" failed 0
 StrCpy $Failure "A pasta de sensores desta versão já existe. Use o instalador completo para reparar a instalação."
 IfFileExists "$INSTDIR\sensors-0.5.0\*" failed 0
 IfFileExists "$INSTDIR\uninstall.0.4.4.backup.exe" failed 0
 InitPluginsDir
 File /oname=$PLUGINSDIR\uninstall-new.exe "${NEW_UNINSTALLER}"
 File /oname=$PLUGINSDIR\update.pat "${PATCH_DATA}"
 ClearErrors
 GetTempFileName $Staged $INSTDIR
 IfErrors failed
 vpatch::vpatchfile "$PLUGINSDIR\update.pat" "$INSTDIR\deck-studio.exe" "$Staged"
 Pop $0
 StrCpy $Failure "O executável não corresponde à base oficial 0.4.4 ou o patch está danificado. Nenhum arquivo foi substituído."
 StrCmp $0 "OK" 0 cleanup
 GetDLLVersion "$Staged" $0 $1
 IntCmp $0 5 0 cleanup cleanup
 IntCmp $1 0 0 cleanup cleanup
 StrCpy $Failure "Não foi possível preparar o leitor de sensores. Nenhum arquivo anterior foi substituído."
 ClearErrors
 SetOutPath "$INSTDIR\sensors-0.5.0"
 StrCpy $SensorCreated 1
 File /r "${SENSOR_DATA}\*"
 IfErrors cleanup
 SetOutPath "$INSTDIR"
 IfFileExists "$INSTDIR\uninstall.exe" 0 skip_uninstaller
 ClearErrors
 Rename "$INSTDIR\uninstall.exe" "$INSTDIR\uninstall.0.4.4.backup.exe"
 IfErrors cleanup
 StrCpy $HadUninstaller 1
 CopyFiles /SILENT "$PLUGINSDIR\uninstall-new.exe" "$INSTDIR\uninstall.exe"
 IfErrors cleanup
 skip_uninstaller:
 ClearErrors
 Rename "$INSTDIR\deck-studio.exe" "$INSTDIR\deck-studio.0.4.4.backup.exe"
 StrCpy $Failure "Não foi possível substituir o aplicativo. Encerre-o pela bandeja e tente novamente."
 IfErrors cleanup
 ClearErrors
 Rename "$Staged" "$INSTDIR\deck-studio.exe"
 IfErrors rollback
 ; Update registration only when this is the registered installation.
 ReadRegStr $0 HKCU "Software\fagnerlemes\Deck Studio" ""
 ${If} $0 == $INSTDIR
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Deck Studio" "DisplayVersion" "0.5.0"
 ${EndIf}
 DetailPrint "Deck Studio atualizado para 0.5.0. Dados pessoais preservados."
 SetErrorLevel 0
 Goto done
 rollback:
 ClearErrors
 Rename "$INSTDIR\deck-studio.0.4.4.backup.exe" "$INSTDIR\deck-studio.exe"
 ${If} ${Errors}
  StrCpy $Failure "Não foi possível concluir. O executável anterior está em deck-studio.0.4.4.backup.exe. Feche o aplicativo e restaure esse arquivo."
 ${EndIf}
 cleanup:
 SetOutPath "$INSTDIR"
 ${If} $HadUninstaller == 1
  Delete "$INSTDIR\uninstall.exe"
  Rename "$INSTDIR\uninstall.0.4.4.backup.exe" "$INSTDIR\uninstall.exe"
 ${EndIf}
 ${If} $SensorCreated == 1
  RMDir /r "$INSTDIR\sensors-0.5.0"
 ${EndIf}
 Delete "$Staged"
 failed:
 DetailPrint "$Failure"
 IfSilent +2
 MessageBox MB_ICONSTOP|MB_OK "$Failure"
 SetErrorLevel 2
 Abort
 done:
SectionEnd
