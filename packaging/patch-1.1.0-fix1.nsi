Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
Name "Deck Studio 1.1.0 - Patch Fix 1"
OutFile "${PATCH_OUT}"
InstallDir "__DECK_PATCH_DEFAULT__"
BrandingText "Deck Studio · By Fagner Lemes"
VIProductVersion "1.1.0.0"
VIAddVersionKey "ProductName" "Deck Studio Patch Fix 1"
VIAddVersionKey "FileDescription" "Barra de perfis, atalho global, importacao e monitor de jogos"
VIAddVersionKey "FileVersion" "1.1.0.0"
VIAddVersionKey "LegalCopyright" "Fagner Lemes"
!define MUI_WELCOMEPAGE_TITLE "Deck Studio 1.1.0 · Patch Fix 1"
!define MUI_WELCOMEPAGE_TEXT "Corrige a personalização do Espaço reservado e os menus. Acrescenta perfis por ícones, reordenação, atalho Ctrl + Alt + D configurável, arraste de atalhos, ping, segundos no relógio e monitoramento de jogos.$\r$\n$\r$\nAtualiza somente a versão 1.1.0 original. Conclua ou cancele as edições antes de continuar. Se o Deck estiver aberto, será fechado e reaberto atualizado.$\r$\n$\r$\nPerfis, layouts, botões, configurações e a autorização dos sensores são preservados."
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
Var CreatedMonitor
Var Reopen
Var ChangedUninstaller
Section "Aplicar correções"
 StrCpy $ChangedExe 0
 StrCpy $CreatedMonitor 0
 StrCpy $Reopen 0
 StrCpy $ChangedUninstaller 0
 StrCpy $Failure "Esta pasta não contém a versão 1.1.0 original. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.exe" 0 failed
 IfFileExists "$INSTDIR\uninstall.exe" 0 failed
 ClearErrors
 GetDLLVersion "$INSTDIR\deck-studio.exe" $0 $1
 IfErrors failed
 IntCmp $0 65537 0 failed failed
 IntCmp $1 0 0 failed failed
 StrCpy $Failure "Esta atualização já foi aplicada ou seu backup já existe. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.1.1.0-before-fix1.exe" failed 0
 IfFileExists "$INSTDIR\uninstall.1.1.0-before-fix1.exe" failed 0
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
 StrCpy $Failure "O executável não corresponde à base 1.1.0 original ou já recebeu este Fix. Nenhum arquivo foi substituído."
 StrCmp $0 "OK" 0 cleanup
 ClearErrors
 GetDLLVersion "$Staged" $0 $1
 IfErrors cleanup
 IntCmp $0 65537 0 cleanup cleanup
 IntCmp $1 0 0 cleanup cleanup
 StrCpy $Failure "Não foi possível preparar o monitor de jogos."
 ClearErrors
 System::Call 'kernel32::GetFileAttributesW(w "$INSTDIR\game-monitor-2.6.0") i.r0'
 ${If} $0 == -1
 CreateDirectory "$INSTDIR\game-monitor-2.6.0"
 IfErrors cleanup
 StrCpy $CreatedMonitor 1
 SetOutPath "$INSTDIR\game-monitor-2.6.0"
 File "${GAME_DIR}\*.*"
 ${Else}
 StrCpy $Failure "A pasta do monitor de jogos já existe. Nenhum arquivo existente será sobrescrito."
 Goto cleanup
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
 Rename "$INSTDIR\deck-studio.exe" "$INSTDIR\deck-studio.1.1.0-before-fix1.exe"
 IfErrors cleanup
 StrCpy $ChangedExe 1
 Rename "$Staged" "$INSTDIR\deck-studio.exe"
 IfErrors cleanup
 Rename "$INSTDIR\uninstall.exe" "$INSTDIR\uninstall.1.1.0-before-fix1.exe"
 IfErrors cleanup
 StrCpy $ChangedUninstaller 1
 CopyFiles /SILENT "$PLUGINSDIR\uninstall-new.exe" "$INSTDIR\uninstall.exe"
 IfErrors cleanup
 ReadRegStr $0 HKCU "Software\fagnerlemes\Deck Studio" ""
 ${If} $0 == $INSTDIR
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Deck Studio" "DisplayVersion" "1.1.0"
 ${EndIf}
 DetailPrint "Patch Fix 1 aplicado à 1.1.0. Dados pessoais preservados."
 SetErrorLevel 0
 ${If} $Reopen == 1
  SetOutPath "$INSTDIR"
  Exec '"$INSTDIR\deck-studio.exe"'
 ${EndIf}
 Goto done
 cleanup:
 ${If} $ChangedUninstaller == 1
  Delete "$INSTDIR\uninstall.exe"
  Rename "$INSTDIR\uninstall.1.1.0-before-fix1.exe" "$INSTDIR\uninstall.exe"
 ${EndIf}
 ${If} $ChangedExe == 1
  Delete "$INSTDIR\deck-studio.exe"
  Rename "$INSTDIR\deck-studio.1.1.0-before-fix1.exe" "$INSTDIR\deck-studio.exe"
 ${EndIf}
 Delete "$Staged"
 ${If} $CreatedMonitor == 1
  SetOutPath "$TEMP"
  ; This fixed child directory did not exist before this patch run.
  RMDir /r "$INSTDIR\game-monitor-2.6.0"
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
