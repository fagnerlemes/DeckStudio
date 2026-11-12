// Diagnostic only. Operates solely on the return-tab window belonging to the supplied private test PID.
using System;
using System.Text;
using System.Runtime.InteropServices;
class Probe {
 delegate bool EnumProc(IntPtr h,IntPtr p);
 [StructLayout(LayoutKind.Sequential)]struct Rect { public int L,T,R,B; }
 [DllImport("user32.dll")]static extern bool EnumWindows(EnumProc c,IntPtr p);
 [DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")]static extern bool GetWindowRect(IntPtr h,out Rect r);
 [DllImport("user32.dll")]static extern bool GetClientRect(IntPtr h,out Rect r);
 [DllImport("user32.dll")]static extern uint GetDpiForWindow(IntPtr h);
 [DllImport("user32.dll")]static extern bool SetProcessDpiAwarenessContext(IntPtr c);
 [DllImport("user32.dll")]static extern bool SetWindowPos(IntPtr h,IntPtr z,int x,int y,int w,int t,uint f);
 static int Main(string[] a) {
  SetProcessDpiAwarenessContext(new IntPtr(-4));
  uint pid=uint.Parse(a[0]);IntPtr tab=IntPtr.Zero;
  EnumWindows((h,p)=>{uint found;GetWindowThreadProcessId(h,out found);var s=new StringBuilder(256);GetWindowText(h,s,256);if(found==pid&&s.ToString()=="Restaurar Deck Studio")tab=h;return true;},IntPtr.Zero);
  if(tab==IntPtr.Zero)return 2;
  if(a.Length==3&&!SetWindowPos(tab,IntPtr.Zero,int.Parse(a[1]),int.Parse(a[2]),0,0,0x15))return 3;
  Rect r,c;GetWindowRect(tab,out r);GetClientRect(tab,out c);
  Console.WriteLine("{\"x\":"+r.L+",\"y\":"+r.T+",\"width\":"+(c.R-c.L)+",\"height\":"+(c.B-c.T)+",\"dpi\":"+GetDpiForWindow(tab)+"}");return 0;
 }
}
