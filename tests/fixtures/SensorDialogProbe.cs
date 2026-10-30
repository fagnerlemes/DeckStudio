// Controls only windows owned by the explicitly supplied isolated Deck test PID.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
class SensorDialogProbe {
  delegate bool EnumProc(IntPtr window, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, EnumProc callback, IntPtr data);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int max);
  [DllImport("user32.dll", SetLastError=true)] static extern IntPtr SendMessageTimeout(IntPtr window, uint msg, UIntPtr wp, IntPtr lp, uint flags, uint timeout, out UIntPtr result);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint msg, IntPtr wp, IntPtr lp);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr order, int x, int y, int width, int height, uint flags);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
  static string Text(IntPtr window) { var text=new StringBuilder(1024); GetWindowText(window,text,text.Capacity); return text.ToString(); }
  static List<IntPtr> Windows(uint pid) {
    var windows=new List<IntPtr>();
    EnumWindows((window,data)=>{uint owner; GetWindowThreadProcessId(window,out owner); if(owner==pid) windows.Add(window); return true;},IntPtr.Zero);
    return windows;
  }
  static int Main(string[] args) {
    var pid=uint.Parse(args[0]); var action=args[1];
    var deadline=DateTime.UtcNow.AddSeconds(20);
    do {
      var windows=Windows(pid);
      var main=windows.Find(w=>Text(w)=="Deck Studio");
      if(main==IntPtr.Zero) {Thread.Sleep(100); continue;}
      if(action=="move") {if(!SetWindowPos(main,IntPtr.Zero,110,90,1200,760,0x14)) return 4; return 0;}
      if(action=="maximize") {ShowWindow(main,3); return 0;}
      if(action=="restore") {ShowWindow(main,9); return 0;}
      var dialog=windows.Find(w=>Text(w)=="Ativar sensores de temperatura");
      if(dialog==IntPtr.Zero) {Thread.Sleep(100); continue;}
      UIntPtr result;
      if(SendMessageTimeout(main,0,UIntPtr.Zero,IntPtr.Zero,2,1500,out result)==IntPtr.Zero) {Console.Error.WriteLine("Deck event loop is unresponsive while the dialog is open"); return 5;}
      IntPtr button=IntPtr.Zero;
      var label=action=="cancel"?"Cancelar":"Abrir instalador do driver";
      EnumChildWindows(dialog,(w,data)=>{if(Text(w).Replace("&","")==label) button=w; return true;},IntPtr.Zero);
      if(button==IntPtr.Zero) {Console.Error.WriteLine("Native confirmation button missing"); return 6;}
      if(!PostMessage(button,0xF5,IntPtr.Zero,IntPtr.Zero)) return 7;
      Console.WriteLine("Native dialog responsive; "+action+" clicked"); return 0;
    } while(DateTime.UtcNow<deadline);
    Console.Error.WriteLine("Owned test window/dialog not found"); return 8;
  }
}
