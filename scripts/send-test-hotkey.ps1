param([int]$Key=0x44,[switch]$Shift)
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class DeckHotkeyInput {
 [DllImport("user32.dll")] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr extra);
 public static void Send(byte key,bool shift) {
  keybd_event(0x11,0,0,UIntPtr.Zero);keybd_event(0x12,0,0,UIntPtr.Zero);
  if(shift)keybd_event(0x10,0,0,UIntPtr.Zero);
  keybd_event(key,0,0,UIntPtr.Zero);keybd_event(key,0,2,UIntPtr.Zero);
  if(shift)keybd_event(0x10,0,2,UIntPtr.Zero);
  keybd_event(0x12,0,2,UIntPtr.Zero);keybd_event(0x11,0,2,UIntPtr.Zero);
 }
}
'@
[DeckHotkeyInput]::Send([byte]$Key,$Shift.IsPresent)
