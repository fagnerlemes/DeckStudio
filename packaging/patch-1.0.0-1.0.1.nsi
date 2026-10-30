Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
Name "Deck Studio - Atualização 1.0.0 para 1.0.1"
OutFile "${PATCH_OUT}"
InstallDir "__DECK_PATCH_DEFAULT__"
BrandingText "Deck Studio · By Fagner Lemes"
VIProductVersion "1.0.1.0"
VIAddVersionKey "ProductName" "Deck Studio Patch"
VIAddVersionKey "FileDescription" "Atualização Deck Studio 1.0.0 para 1.0.1"
VIAddVersionKey "FileVersion" "1.0.1.0"
VIAddVersionKey "LegalCopyright" "Fagner Lemes"
!define MUI_WELCOMEPAGE_TITLE "Atualizar Deck Studio para 1.0.1"
!define MUI_WELCOMEPAGE_TEXT "Atualiza a nova edição 1.0.0 de 30/10/2026.$\r$\n$\r$\nEncerre o Deck Studio pela bandeja antes de continuar. Perfis, imagens, sensores e dados do navegador serão preservados.$\r$\n$\r$\nA edição histórica de mesmo número não é uma base compatível: nesse caso, use o instalador completo."
!insertmacro MUI_PAGE_WELCOME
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
Var HadUninstaller
Var ChangedExe
Section "Atualizar"
 StrCpy $HadUninstaller 0
 StrCpy $ChangedExe 0
 StrCpy $Failure "A pasta não contém a nova edição oficial 1.0.0. Use o instalador completo."
 IfFileExists "$INSTDIR\deck-studio.exe" 0 failed
 IfFileExists "$INSTDIR\uninstall.exe" 0 failed
 IfFileExists "$INSTDIR\sensors-1.0.0\DeckSensors.exe" 0 failed
 ClearErrors
 GetDLLVersion "$INSTDIR\deck-studio.exe" $0 $1
 IfErrors failed
 IntCmp $0 65536 0 failed failed
 IntCmp $1 0 0 failed failed
 StrCpy $Failure "Encerre o Deck Studio pela bandeja e tente novamente."
 System::Call 'kernel32::CreateFileW(w "$INSTDIR\deck-studio.exe", i 0x80000000, i 0, p 0, i 3, i 0x80, p 0) p.r2'
 ${If} $2 == -1
  Goto failed
 ${EndIf}
 System::Call 'kernel32::CloseHandle(p r2)'
 StrCpy $Failure "Já existe um backup deste patch. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.1.0.0.backup.exe" failed 0
 IfFileExists "$INSTDIR\uninstall.1.0.0.backup.exe" failed 0
 InitPluginsDir
 File /oname=$PLUGINSDIR\uninstall-new.exe "${NEW_UNINSTALLER}"
 File /oname=$PLUGINSDIR\update.pat "${PATCH_DATA}"
 ClearErrors
 GetTempFileName $Staged $INSTDIR
 IfErrors failed
 vpatch::vpatchfile "$PLUGINSDIR\update.pat" "$INSTDIR\deck-studio.exe" "$Staged"
 Pop $0
 StrCpy $Failure "O executável não corresponde à base oficial 1.0.0 de 30/10/2026 ou o patch está danificado. Nenhum arquivo foi substituído."
 StrCmp $0 "OK" 0 cleanup
 ClearErrors
 GetDLLVersion "$Staged" $0 $1
 IfErrors cleanup
 IntCmp $0 65536 0 cleanup cleanup
 IntCmp $1 65536 0 cleanup cleanup
 StrCpy $Failure "Não foi possível substituir os arquivos. Encerre o Deck Studio pela bandeja e tente novamente."
 ClearErrors
 Rename "$INSTDIR\uninstall.exe" "$INSTDIR\uninstall.1.0.0.backup.exe"
 IfErrors cleanup
 StrCpy $HadUninstaller 1
 CopyFiles /SILENT "$PLUGINSDIR\uninstall-new.exe" "$INSTDIR\uninstall.exe"
 IfErrors cleanup
 ClearErrors
 Rename "$INSTDIR\deck-studio.exe" "$INSTDIR\deck-studio.1.0.0.backup.exe"
 IfErrors cleanup
 StrCpy $ChangedExe 1
 Rename "$Staged" "$INSTDIR\deck-studio.exe"
 IfErrors cleanup
 ReadRegStr $0 HKCU "Software\fagnerlemes\Deck Studio" ""
 ${If} $0 == $INSTDIR
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Deck Studio" "DisplayVersion" "1.0.1"
 ${EndIf}
 DetailPrint "Deck Studio atualizado para 1.0.1. Dados pessoais preservados."
 SetErrorLevel 0
 Goto done
 cleanup:
 ${If} $ChangedExe == 1
  Rename "$INSTDIR\deck-studio.1.0.0.backup.exe" "$INSTDIR\deck-studio.exe"
 ${EndIf}
 ${If} $HadUninstaller == 1
  Delete "$INSTDIR\uninstall.exe"
  Rename "$INSTDIR\uninstall.1.0.0.backup.exe" "$INSTDIR\uninstall.exe"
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
