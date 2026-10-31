Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
Name "Deck Studio 1.0.2 - Patch Fix 3"
OutFile "${PATCH_OUT}"
InstallDir "__DECK_PATCH_DEFAULT__"
BrandingText "Deck Studio · By Fagner Lemes"
VIProductVersion "1.0.2.0"
VIAddVersionKey "ProductName" "Deck Studio Patch Fix 3"
VIAddVersionKey "FileDescription" "Encaixe de widgets e autorização persistente dos sensores"
VIAddVersionKey "FileVersion" "1.0.2.0"
VIAddVersionKey "LegalCopyright" "Fagner Lemes"
!define MUI_WELCOMEPAGE_TITLE "Deck Studio 1.0.2 · Patch Fix 3"
!define MUI_WELCOMEPAGE_TEXT "Encaixa widgets em espaços menores durante o arraste, com prévia do tamanho. Prepara a autorização permanente dos sensores.$\r$\n$\r$\nEncerre o Deck Studio pela bandeja antes de continuar. Depois, use Autorizar uma vez no widget de CPU para configurar o serviço do Windows.$\r$\n$\r$\nAceita a versão 1.0.2 original ou com Fix 1/2. Inclui as correções anteriores. A versão permanece 1.0.2 e seus dados serão preservados."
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
Var ChangedExe
Var CreatedSensors
Section "Aplicar correções"
 StrCpy $ChangedExe 0
 StrCpy $CreatedSensors 0
 StrCpy $Failure "Esta pasta não contém a versão 1.0.2 original ou Fix 1/2. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.exe" 0 failed
 IfFileExists "$INSTDIR\uninstall.exe" 0 failed
 ClearErrors
 GetDLLVersion "$INSTDIR\deck-studio.exe" $0 $1
 IfErrors failed
 IntCmp $0 65536 0 failed failed
 IntCmp $1 131072 0 failed failed
 StrCpy $Failure "Encerre o Deck Studio pela bandeja e tente novamente."
 System::Call 'kernel32::CreateFileW(w "$INSTDIR\deck-studio.exe", i 0x80000000, i 0, p 0, i 3, i 0x80, p 0) p.r2'
 ${If} $2 == -1
  Goto failed
 ${EndIf}
 System::Call 'kernel32::CloseHandle(p r2)'
 StrCpy $Failure "Este Patch Fix já foi aplicado ou seu backup já existe. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.1.0.2-before-fix3.exe" failed 0
 StrCpy $Failure "A pasta do novo leitor já existe. Nenhum arquivo foi substituído."
 System::Call 'kernel32::GetFileAttributesW(w "$INSTDIR\sensors-1.0.1") i.r0'
 IntCmp $0 -1 0 failed failed
 InitPluginsDir
 File /oname=$PLUGINSDIR\update.pat "${PATCH_DATA}"
 ClearErrors
 GetTempFileName $Staged $INSTDIR
 IfErrors failed
 vpatch::vpatchfile "$PLUGINSDIR\update.pat" "$INSTDIR\deck-studio.exe" "$Staged"
 Pop $0
 StrCpy $Failure "O executável não corresponde à versão 1.0.2 original/Fix 1/Fix 2 ou já recebeu o Fix 3. Nenhum arquivo foi substituído."
 StrCmp $0 "OK" 0 cleanup
 ClearErrors
 GetDLLVersion "$Staged" $0 $1
 IfErrors cleanup
 IntCmp $0 65536 0 cleanup cleanup
 IntCmp $1 131072 0 cleanup cleanup
 StrCpy $Failure "Não foi possível preparar o novo leitor de sensores."
 ClearErrors
 CreateDirectory "$INSTDIR\sensors-1.0.1"
 IfErrors cleanup
 StrCpy $CreatedSensors 1
 SetOutPath "$INSTDIR\sensors-1.0.1"
 File "${SENSOR_DIR}\*.*"
 IfErrors cleanup
 StrCpy $Failure "Não foi possível substituir o executável. Encerre o Deck Studio pela bandeja e tente novamente."
 ClearErrors
 Rename "$INSTDIR\deck-studio.exe" "$INSTDIR\deck-studio.1.0.2-before-fix3.exe"
 IfErrors cleanup
 StrCpy $ChangedExe 1
 Rename "$Staged" "$INSTDIR\deck-studio.exe"
 IfErrors cleanup
 DetailPrint "Patch Fix 3 aplicado. Versão 1.0.2 e dados pessoais preservados."
 SetErrorLevel 0
 Goto done
 cleanup:
 ${If} $ChangedExe == 1
  Rename "$INSTDIR\deck-studio.1.0.2-before-fix3.exe" "$INSTDIR\deck-studio.exe"
 ${EndIf}
 Delete "$Staged"
 ${If} $CreatedSensors == 1
  SetOutPath "$TEMP"
  ; This fixed child directory did not exist before this patch run.
  RMDir /r "$INSTDIR\sensors-1.0.1"
 ${EndIf}
 failed:
 DetailPrint "$Failure"
 IfSilent +2
 MessageBox MB_ICONSTOP|MB_OK "$Failure"
 SetErrorLevel 2
 Abort
 done:
SectionEnd
