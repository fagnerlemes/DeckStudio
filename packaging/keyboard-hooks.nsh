!macro NSIS_HOOK_PREINSTALL
  IfFileExists "$INSTDIR\DeckShortcut.exe" 0 +2
    ExecWait '"$INSTDIR\DeckShortcut.exe" --stop'
!macroend
!macro NSIS_HOOK_PREUNINSTALL
  IfFileExists "$INSTDIR\DeckShortcut.exe" 0 +2
    ExecWait '"$INSTDIR\DeckShortcut.exe" --uninstall'
!macroend
