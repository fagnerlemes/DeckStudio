# Fixture de scripts/native-overlay-shortcut.mjs: janela sempre no topo, sem foco, por tempo limitado.
# -ClickThrough imita a camada transparente de outros programas (tela virtual inteira, invisivel).
# Sem ela, abre um quadrado clicavel de 80 x 80 px em -X -Y, que de fato cobre o Deck.
param([switch]$ClickThrough, [int]$X = 0, [int]$Y = 0, [int]$Seconds = 25)
Add-Type -ReferencedAssemblies System.Windows.Forms,System.Drawing -TypeDefinition @'
using System;using System.Drawing;using System.Windows.Forms;using System.Runtime.InteropServices;
public class OverlayFixture:Form{
 bool through;
 [DllImport("user32.dll")]public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
 [DllImport("user32.dll")]static extern bool SetWindowPos(IntPtr h,IntPtr a,int x,int y,int w,int t,uint f);
 public OverlayFixture(bool t){through=t;FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=true;StartPosition=FormStartPosition.Manual;BackColor=Color.SteelBlue;Opacity=t?0.01:1;Text="Deck Studio - fixture de cobertura";}
 protected override bool ShowWithoutActivation{get{return true;}}
 protected override CreateParams CreateParams{get{var p=base.CreateParams;p.ExStyle|=0x08000008;if(through)p.ExStyle|=0x80020;return p;}}
 public void Place(int x,int y,int w,int h){SetWindowPos(Handle,new IntPtr(-1),x,y,w,h,0x10);}
}
'@
[OverlayFixture]::SetThreadDpiAwarenessContext([IntPtr]-4) | Out-Null
$form = New-Object OverlayFixture ([bool]$ClickThrough)
$form.Add_Shown({
  if ($ClickThrough) { $v = [Windows.Forms.SystemInformation]::VirtualScreen; $form.Place($v.X, $v.Y, $v.Width, $v.Height) }
  else { $form.Place($X, $Y, 80, 80) }
  [Console]::Out.WriteLine('ready'); [Console]::Out.Flush()
})
$timer = New-Object Windows.Forms.Timer
$timer.Interval = $Seconds * 1000
$timer.Add_Tick({ $form.Close() })
$timer.Start()
[Windows.Forms.Application]::Run($form)
