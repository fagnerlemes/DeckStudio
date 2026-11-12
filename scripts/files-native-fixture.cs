using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
class Fixture {
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int mode);
 [DllImport("user32.dll")] static extern bool MoveWindow(IntPtr h,int x,int y,int w,int z,bool repaint);
 [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h,ref Point p);
 [StructLayout(LayoutKind.Sequential)] struct Rect {public int left,top,right,bottom;}
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out Rect rect);
 [DllImport("user32.dll")] static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
 [DllImport("user32.dll")] static extern void mouse_event(uint flags,uint x,uint y,uint data,UIntPtr extra);
 [DllImport("user32.dll")] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr extra);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [STAThread] static void Main(string[] args) {
  SetProcessDPIAware();
  if(args[0]=="receive") {
   Application.EnableVisualStyles(); var f=new Form {Text="Deck file drop validation",StartPosition=FormStartPosition.Manual,Location=new Point(40,100),Size=new Size(500,400),AllowDrop=true};
   f.Controls.Add(new Label {Text="Destino de teste isolado",Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,Enabled=false});
   f.DragEnter+=(s,e)=>{if(e.Data.GetDataPresent(DataFormats.FileDrop))e.Effect=DragDropEffects.Copy;};
   f.DragDrop+=(s,e)=>File.WriteAllLines(args[1],(string[])e.Data.GetData(DataFormats.FileDrop));
   var show=new System.Windows.Forms.Timer {Interval=150};show.Tick+=(s,e)=>{ShowWindow(f.Handle,5);File.WriteAllText(args[1]+".hwnd",f.Handle.ToInt64().ToString());show.Stop();};show.Start();Application.Run(f);return;
  }
  if(args[0]=="drag") {
   int x=int.Parse(args[1]),y=int.Parse(args[2]),ex=int.Parse(args[3]),ey=int.Parse(args[4]);
   uint pid;GetWindowThreadProcessId(WindowFromPoint(new Point(x,y)),out pid);Console.WriteLine("Source PID "+pid);SetCursorPos(x,y);Thread.Sleep(200);mouse_event(2,0,0,0,UIntPtr.Zero);Thread.Sleep(100);
   for(int i=1;i<=40;i++){SetCursorPos(x+(ex-x)*i/40,y+(ey-y)*i/40);Thread.Sleep(30);}Thread.Sleep(200);mouse_event(4,0,0,0,UIntPtr.Zero);return;
  }
  if(args[0]=="foreground"){uint pid;GetWindowThreadProcessId(GetForegroundWindow(),out pid);Console.WriteLine(pid);return;}
  if(args[0]=="rect-hwnd"){Rect r;GetWindowRect(new IntPtr(long.Parse(args[1])),out r);Console.WriteLine(r.left+","+r.top+","+r.right+","+r.bottom);return;}
  if(args[0]=="focus-hwnd") {var target=new IntPtr(long.Parse(args[1]));ShowWindow(target,5);keybd_event(0x12,0,0,UIntPtr.Zero);keybd_event(0x12,0,2,UIntPtr.Zero);SetForegroundWindow(target);return;}
  var h=Process.GetProcessById(int.Parse(args[1])).MainWindowHandle;
  if(args[0]=="place")MoveWindow(h,40,100,1050,720,true);
  if(args[0]=="focus"||args[0]=="place") { keybd_event(0x12,0,0,UIntPtr.Zero); keybd_event(0x12,0,2,UIntPtr.Zero); SetForegroundWindow(h); Rect r; if(Process.GetProcessById(int.Parse(args[1])).ProcessName == "FileFixture" && GetWindowRect(h,out r)) {SetCursorPos(r.left+100,r.top+15); mouse_event(2,0,0,0,UIntPtr.Zero);Thread.Sleep(150);mouse_event(4,0,0,0,UIntPtr.Zero);Thread.Sleep(200);} }
  if(args[0]=="origin"){var p=new Point();ClientToScreen(h,ref p);Console.WriteLine(p.X+","+p.Y);}
 }
}
