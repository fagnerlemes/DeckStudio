Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
!include MUI2.nsh
!include LogicLib.nsh
Name "Deck Studio 1.2.8 - Patch"
OutFile "${PATCH_OUT}"
InstallDir "__DECK_PATCH_DEFAULT__"
BrandingText "Deck Studio · By Fagner Lemes"
VIProductVersion "1.2.8.0"
VIAddVersionKey "ProductName" "Deck Studio Patch de atualização"
VIAddVersionKey "FileDescription" "Nova aba com sites padrão, abas que rolam com o dedo e o mouse, e abas mantidas ao trocar de perfil"
VIAddVersionKey "FileVersion" "1.2.8.0"
VIAddVersionKey "LegalCopyright" "Fagner Lemes"
!define MUI_WELCOMEPAGE_TITLE "Deck Studio 1.2.8"
!define MUI_WELCOMEPAGE_TEXT "Novidades: o navegador abre na nova aba com sites já fixados (Google, YouTube, WhatsApp, Instagram, Facebook, Discord, GitHub, Gmail, Google Drive, Claude, ChatGPT e Spotify; os seus fixados continuam), a barra de abas rola arrastando com o dedo ou o mouse, e (se ainda não estiver na 1.2.7) as abas ficam como estavam ao trocar de perfil e há Configurações > Navegador para limpar dados.$\r$\n$\r$\nRequer o Deck Studio 1.2.6 ou 1.2.7. O formato do painel passa para a versão 21 (uma cópia do painel anterior é guardada); atualize também o outro PC antes de sincronizar. Se o Deck estiver aberto, conclua suas edições; ele será fechado com segurança e reaberto atualizado. Seus perfis, layouts e dados são preservados.$\r$\n$\r$\nPacote para validação: v1.2.8."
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
Var BaseVersion
Var BackupName
Var Staged
Var Failure
Var ChangedExe
Var CreatedRecoveryPair
Var Reopen
Section "Aplicar atualização"
 StrCpy $ChangedExe 0
 StrCpy $CreatedRecoveryPair 0
 StrCpy $Reopen 0
 StrCpy $Failure "Esta pasta não contém o Deck Studio 1.2.6 nem o 1.2.7. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.exe" 0 failed
 IfFileExists "$INSTDIR\uninstall.exe" 0 failed
 ClearErrors
 GetDLLVersion "$INSTDIR\deck-studio.exe" $0 $1
 IfErrors failed
 IntCmp $0 65538 0 failed failed
 ; Base 1.2.6.0 (0x00060000 = 393216): o backup mantém o nome da 1.2.7 (BASE_126 em rollback.rs).
 ; Base 1.2.7.0 (0x00070000 = 458752): o backup recebe o sufixo 1.2.8.
 ${If} $1 == 393216
  StrCpy $BaseVersion "1.2.6"
  StrCpy $BackupName "1.2.7"
 ${ElseIf} $1 == 458752
  StrCpy $BaseVersion "1.2.7"
  StrCpy $BackupName "1.2.8"
 ${Else}
  Goto failed
 ${EndIf}
 StrCpy $Failure "Este patch já foi aplicado ou seu backup já existe. Nenhum arquivo foi substituído."
 IfFileExists "$INSTDIR\deck-studio.$BaseVersion-before-$BackupName.exe" failed 0
 IfFileExists "$INSTDIR\uninstall.$BaseVersion-before-$BackupName.exe" failed 0
 InitPluginsDir
 File /oname=$PLUGINSDIR\update.pat "${PATCH_DATA}"
 File /oname=$PLUGINSDIR\DeckPatchProcess.exe "${PROCESS_HELPER}"
 File /oname=$PLUGINSDIR\DeckPatchCleanup.exe "${CLEANUP_HELPER}"
 ClearErrors
 CopyFiles /SILENT "$INSTDIR\deck-studio.exe" "$PLUGINSDIR\base.exe"
 IfErrors failed
 GetTempFileName $Staged $INSTDIR
 IfErrors failed
 vpatch::vpatchfile "$PLUGINSDIR\update.pat" "$PLUGINSDIR\base.exe" "$Staged"
 Pop $0
 StrCpy $Failure "O executável não corresponde a uma base conhecida. Nenhum arquivo foi substituído."
 StrCmp $0 "OK" 0 cleanup
 ClearErrors
 GetDLLVersion "$Staged" $0 $1
 IfErrors cleanup
 ; Resultado: 1.2.8.0 = 0x00010002 / 0x00080000
 IntCmp $0 65538 0 cleanup cleanup
 IntCmp $1 524288 0 cleanup cleanup
 prepare_close:
 ExecWait '"$PLUGINSDIR\DeckPatchProcess.exe" "$INSTDIR\deck-studio.exe"' $0
 ${If} $0 == 20
  StrCpy $Failure "O Deck tem uma edição ou janela aberta. Conclua ou feche antes de tentar novamente. Nenhum arquivo foi substituído."
  IfSilent cleanup 0
  MessageBox MB_RETRYCANCEL|MB_ICONINFORMATION "$Failure" IDRETRY prepare_close IDCANCEL cleanup
 ${EndIf}
 ${If} $0 == 10
  StrCpy $Reopen 1
 ${ElseIf} $0 != 0
  StrCpy $Failure "Não foi possível encerrar o Deck com segurança. Nenhum encerramento forçado foi realizado."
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
 StrCpy $CreatedRecoveryPair 1
 CopyFiles /SILENT "$INSTDIR\uninstall.exe" "$INSTDIR\uninstall.$BaseVersion-before-$BackupName.exe"
 IfErrors cleanup
 Rename "$INSTDIR\deck-studio.exe" "$INSTDIR\deck-studio.$BaseVersion-before-$BackupName.exe"
 IfErrors cleanup
 StrCpy $ChangedExe 1
 Rename "$Staged" "$INSTDIR\deck-studio.exe"
 IfErrors cleanup
 DetailPrint "Patch de atualização aplicado. Dados e sensores preservados."
 ; Prune only after successful replacement, verified hashes and a complete
 ; recovery pair. Cleanup failure never rolls back a successfully applied patch.
 ExecWait '"$PLUGINSDIR\DeckPatchCleanup.exe" "$INSTDIR" "deck-studio.$BaseVersion-before-$BackupName.exe" "uninstall.$BaseVersion-before-$BackupName.exe" "${CANDIDATE_HASH}" "${BASE_HASH}" "${UNINSTALLER_HASH}"' $0
 ${If} $0 == 0
  DetailPrint "Backups antigos removidos. A cópia anterior mais recente foi preservada."
 ${Else}
  DetailPrint "Atualização concluída. Alguns backups antigos foram preservados; a limpeza poderá ocorrer no próximo patch."
 ${EndIf}
 ReadRegStr $3 HKCU "Software\fagnerlemes\Deck Studio" ""
 ${If} $3 == $INSTDIR
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Deck Studio" "DisplayVersion" "1.2.8"
 ${EndIf}
 SetErrorLevel 0
 ${If} $Reopen == 1
  SetOutPath "$INSTDIR"
  Exec '"$INSTDIR\deck-studio.exe"'
 ${EndIf}
 Goto done
 cleanup:
 ${If} $ChangedExe == 1
  Delete "$INSTDIR\deck-studio.exe"
  Rename "$INSTDIR\deck-studio.$BaseVersion-before-$BackupName.exe" "$INSTDIR\deck-studio.exe"
 ${EndIf}
 ${If} $CreatedRecoveryPair == 1
  Delete "$INSTDIR\uninstall.$BaseVersion-before-$BackupName.exe"
 ${EndIf}
 Delete "$Staged"
 ${If} $Reopen == 1
  SetOutPath "$INSTDIR"
  Exec '"$INSTDIR\deck-studio.exe"'
 ${EndIf}
 failed:
 !ifdef PATCH_TEST_TRACE
 FileOpen $9 "$INSTDIR\patch-test.log" a
 FileWrite $9 "$Failure | helper=$0$\r$\n"
 FileClose $9
 !endif
 DetailPrint "$Failure"
 IfSilent +2
 MessageBox MB_ICONSTOP|MB_OK "$Failure"
 SetErrorLevel 2
 Abort
 done:
SectionEnd
