Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
Name "Deck Studio Atualização 1.0.2 para 1.1.0"
OutFile "${PATCH_OUT}"
InstallDir "__DECK_PATCH_DEFAULT__"
BrandingText "Deck Studio · By Fagner Lemes"
VIProductVersion "1.1.0.0"
VIAddVersionKey "ProductName" "Deck Studio Patch"
VIAddVersionKey "FileDescription" "Menu recolhível, reserva de espaço e lingueta lateral"
VIAddVersionKey "FileVersion" "1.1.0.0"
VIAddVersionKey "LegalCopyright" "Fagner Lemes"
!define MUI_WELCOMEPAGE_TITLE "Deck Studio 1.1.0 · Atualização"
!define MUI_WELCOMEPAGE_TEXT "Adiciona menu lateral recolhível, mais espaço para ícones, widget de reserva e lingueta para recolher o Deck com animação opcional.$\r$\n$\r$\nSe o Deck estiver aberto, o patch irá encerrá-lo e reabri-lo atualizado. Conclua ou cancele qualquer edição antes de continuar.$\r$\n$\r$\nAceita a versão 1.0.2 original ou com Fix 1/2/3/4/5/6 ou Patch Atual. Inclui as correções anteriores. Seus dados e a autorização dos sensores serão preservados."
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
Var Reopen
Var ChangedUninstaller
Section "Aplicar correções"
 StrCpy $ChangedExe 0
 StrCpy $CreatedSensors 0
 StrCpy $Reopen 0
 StrCpy $ChangedUninstaller 0
 StrCpy $Failure "Esta pasta não contém a versão 1.0.2 original ou Fix 1/2/3/4/5/6 ou Patch Atual. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.exe" 0 failed
 IfFileExists "$INSTDIR\uninstall.exe" 0 failed
 ClearErrors
 GetDLLVersion "$INSTDIR\deck-studio.exe" $0 $1
 IfErrors failed
 IntCmp $0 65536 0 failed failed
 IntCmp $1 131072 0 failed failed
 StrCpy $Failure "Esta atualização já foi aplicada ou seu backup já existe. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.1.0.2-before-1.1.0.exe" failed 0
 IfFileExists "$INSTDIR\uninstall.1.0.2-before-1.1.0.exe" failed 0
 InitPluginsDir
 File /oname=$PLUGINSDIR\uninstall-new.exe "${NEW_UNINSTALLER}"
 File /oname=$PLUGINSDIR\update.pat "${PATCH_DATA}"
 File /oname=$PLUGINSDIR\DeckPatchProcess.exe "${PROCESS_HELPER}"
 ClearErrors
 ; VPatch opens its source exclusively. Validate and prepare the delta from a
 ; private snapshot while the app is still running, before asking it to exit.
 CopyFiles /SILENT "$INSTDIR\deck-studio.exe" "$PLUGINSDIR\base.exe"
 IfErrors failed
 GetTempFileName $Staged $INSTDIR
 IfErrors failed
 vpatch::vpatchfile "$PLUGINSDIR\update.pat" "$PLUGINSDIR\base.exe" "$Staged"
 Pop $0
 StrCpy $Failure "O executável não corresponde à versão 1.0.2 original/Fix 1/Fix 2/Fix 3/Fix 4/Fix 5/Fix 6 /Patch Atual ou já recebeu a versão 1.1.0. Nenhum arquivo foi substituído."
 StrCmp $0 "OK" 0 cleanup
 ClearErrors
 GetDLLVersion "$Staged" $0 $1
 IfErrors cleanup
 IntCmp $0 65537 0 cleanup cleanup
 IntCmp $1 0 0 cleanup cleanup
 StrCpy $Failure "Não foi possível preparar o novo leitor de sensores."
 ClearErrors
 System::Call 'kernel32::GetFileAttributesW(w "$INSTDIR\sensors-1.0.1") i.r0'
 ${If} $0 == -1
 CreateDirectory "$INSTDIR\sensors-1.0.1"
 IfErrors cleanup
 StrCpy $CreatedSensors 1
 SetOutPath "$INSTDIR\sensors-1.0.1"
 File "${SENSOR_DIR}\*.*"
 ${Else}
 IntOp $0 $0 & 0x10
 ${If} $0 == 0
 Goto cleanup
 ${EndIf}
 ${EndIf}
 IfErrors cleanup
 prepare_close:
 ExecWait '"$PLUGINSDIR\DeckPatchProcess.exe" "$INSTDIR\deck-studio.exe"' $0
 ${If} $0 == 22
  StrCpy $Failure "Esta edição antiga precisa de confirmação para fechar. Abra o patch normalmente, sem o modo silencioso."
  IfSilent cleanup 0
  MessageBox MB_OKCANCEL|MB_ICONINFORMATION "O Deck Studio está aberto em uma edição anterior.$\r$\n$\r$\nConclua ou cancele as edições no Deck antes de continuar. Ao clicar em OK, o patch irá fechar o programa e reabri-lo atualizado." IDOK legacy_close IDCANCEL cleanup
  legacy_close:
  ExecWait '"$PLUGINSDIR\DeckPatchProcess.exe" "$INSTDIR\deck-studio.exe" --allow-legacy' $0
 ${EndIf}
 ${If} $0 == 20
  StrCpy $Failure "O Deck tem uma edição em andamento. Conclua ou cancele a edição antes de tentar novamente. Nenhum arquivo foi substituído."
  IfSilent cleanup 0
  MessageBox MB_RETRYCANCEL|MB_ICONINFORMATION "$Failure" IDRETRY prepare_close IDCANCEL cleanup
 ${EndIf}
 ${If} $0 == 10
  StrCpy $Reopen 1
 ${ElseIf} $0 != 0
  StrCpy $Failure "Não foi possível encerrar o Deck com segurança. Nenhum encerramento forçado foi realizado. Tente novamente após concluir as edições."
  Goto cleanup
 ${EndIf}
 StrCpy $Failure "O executável continua em uso. Nenhum arquivo foi substituído."
 System::Call 'kernel32::CreateFileW(w "$INSTDIR\deck-studio.exe", i 0x80000000, i 0, p 0, i 3, i 0x80, p 0) p.r2'
 ${If} $2 == -1
  Goto cleanup
 ${EndIf}
 System::Call 'kernel32::CloseHandle(p r2)'
 StrCpy $Failure "Não foi possível substituir o executável. A versão anterior será preservada."
 ClearErrors
 Rename "$INSTDIR\deck-studio.exe" "$INSTDIR\deck-studio.1.0.2-before-1.1.0.exe"
 IfErrors cleanup
 StrCpy $ChangedExe 1
 Rename "$Staged" "$INSTDIR\deck-studio.exe"
 IfErrors cleanup
 Rename "$INSTDIR\uninstall.exe" "$INSTDIR\uninstall.1.0.2-before-1.1.0.exe"
 IfErrors cleanup
 StrCpy $ChangedUninstaller 1
 CopyFiles /SILENT "$PLUGINSDIR\uninstall-new.exe" "$INSTDIR\uninstall.exe"
 IfErrors cleanup
 ReadRegStr $0 HKCU "Software\fagnerlemes\Deck Studio" ""
 ${If} $0 == $INSTDIR
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Deck Studio" "DisplayVersion" "1.1.0"
 ${EndIf}
 DetailPrint "Deck Studio atualizado para 1.1.0. Dados pessoais preservados."
 SetErrorLevel 0
 ${If} $Reopen == 1
  SetOutPath "$INSTDIR"
  Exec '"$INSTDIR\deck-studio.exe"'
 ${EndIf}
 Goto done
 cleanup:
 ${If} $ChangedUninstaller == 1
  Delete "$INSTDIR\uninstall.exe"
  Rename "$INSTDIR\uninstall.1.0.2-before-1.1.0.exe" "$INSTDIR\uninstall.exe"
 ${EndIf}
 ${If} $ChangedExe == 1
  Delete "$INSTDIR\deck-studio.exe"
  Rename "$INSTDIR\deck-studio.1.0.2-before-1.1.0.exe" "$INSTDIR\deck-studio.exe"
 ${EndIf}
 Delete "$Staged"
 ${If} $CreatedSensors == 1
  SetOutPath "$TEMP"
  ; This fixed child directory did not exist before this patch run.
  RMDir /r "$INSTDIR\sensors-1.0.1"
 ${EndIf}
 ${If} $Reopen == 1
  SetOutPath "$INSTDIR"
  Exec '"$INSTDIR\deck-studio.exe"'
 ${EndIf}
 failed:
 !ifdef PATCH_TEST_TRACE
 FileOpen $9 "$INSTDIR\patch-test.log" a
 FileWrite $9 "$Failure | helper=$0 | sourceVersion=$1$\r$\n"
 FileClose $9
 !endif
 DetailPrint "$Failure"
 IfSilent +2
 MessageBox MB_ICONSTOP|MB_OK "$Failure"
 SetErrorLevel 2
 Abort
 done:
SectionEnd
