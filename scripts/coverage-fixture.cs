using System;
using System.Drawing;
using System.Windows.Forms;
class CoverageFixture {
 [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [System.Runtime.InteropServices.DllImport("user32.dll",SetLastError=true)] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int h2,uint flags);
 [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int command);
 [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out RectangleRect r);
 [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr GetWindowLongPtr(IntPtr h,int index);
 [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)] struct RectangleRect { public int l,t,r,b; }
 [STAThread] static void Main(string[] args) {
  SetProcessDPIAware();
  if(args[0]=="--inspect-test") {
   var p=System.Diagnostics.Process.GetProcessById(int.Parse(args[1]));var h=p.MainWindowHandle;RectangleRect r;GetWindowRect(h,out r);
   Console.WriteLine("HWND="+h+" visible="+IsWindowVisible(h)+" title="+p.MainWindowTitle+" style="+GetWindowLongPtr(h,-20)+" rect="+r.l+","+r.t+","+r.r+","+r.b);return;
  }
  if(args[0]=="--raise-test" || args[0]=="--lower-test") {
   var process=System.Diagnostics.Process.GetProcessById(int.Parse(args[1]));
   if(!process.MainModule.FileName.EndsWith("\\src-tauri\\target\\debug\\deck-studio.exe",StringComparison.OrdinalIgnoreCase) && !process.MainModule.FileName.EndsWith("\\test-results\\coverage-fixture.exe",StringComparison.OrdinalIgnoreCase)) throw new Exception("Not test binary");
   bool ok=SetWindowPos(process.MainWindowHandle,new IntPtr(args[0]=="--lower-test" ? -2 : -1),0,0,0,0,0x13);
   Console.WriteLine("raised="+ok+" error="+System.Runtime.InteropServices.Marshal.GetLastWin32Error()+" hwnd="+process.MainWindowHandle+" style="+GetWindowLongPtr(process.MainWindowHandle,-20));return;
  }
  var form = new Form { Text="Deck119CoverageFixture", StartPosition=FormStartPosition.Manual,
   Location=new Point(int.Parse(args[0]),int.Parse(args[1])), Size=new Size(280,180), ShowInTaskbar=true, TopMost=true };
  var timer = new Timer { Interval=150 };
  timer.Tick += delegate { timer.Stop(); ShowWindow(form.Handle,4); SetWindowPos(form.Handle,new IntPtr(-1),int.Parse(args[0]),int.Parse(args[1]),280,180,0x10); };
  timer.Start();
  Application.Run(form);
 }
}
