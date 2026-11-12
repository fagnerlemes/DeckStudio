// Small per-user keyboard listener. No WebView, UI, elevation, or game capture.
// The same helper also applies settings transactionally and removes its Run entry.
using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Threading;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Windows.Forms;
using Microsoft.Win32;

static class DeckShortcut {
 const int WM_COPYDATA=0x4a, WM_HOTKEY=0x312, WM_CLOSE=0x10;
 const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run", RunName="Deck Studio - Atalho";
 static string exe=Process.GetCurrentProcess().MainModule.FileName, main=Path.Combine(Path.GetDirectoryName(exe),"deck-studio.exe"), dir, testRoot, title;
 static string StateFile {get{return Path.Combine(dir,"keyboard-launch.txt");}}
 static string TestArgs {get{return testRoot==null?"":" --test-root \""+testRoot+"\"";}}
 static string Startup {get{return "\""+exe+"\" --listen";}}
 [StructLayout(LayoutKind.Sequential)] struct CopyData {public IntPtr tag; public int size; public IntPtr data;}
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent,IntPtr after,string cls,string caption);
 [DllImport("user32.dll",SetLastError=true)] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint modifiers,uint key);
 [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
 [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr SendMessageTimeout(IntPtr hwnd,uint msg,IntPtr w,ref CopyData data,uint flags,uint timeout,out UIntPtr result);
 [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hwnd,uint msg,IntPtr w,IntPtr l);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
 static IntPtr Window {get{return FindWindowEx(new IntPtr(-3),IntPtr.Zero,null,title);}}
 static bool Parse(string value,out uint mods,out uint key) {
  mods=0;key=0;if(value=="")return true;
  string[] parts=value.Split('+');
  for(int i=0;i<parts.Length-1;i++) {uint bit=parts[i]=="Ctrl"?2u:parts[i]=="Alt"?1u:parts[i]=="Shift"?4u:parts[i]=="Win"?8u:0u;if(bit==0||(mods&bit)!=0)return false;mods|=bit;}
  string last=parts[parts.Length-1]; int number;
  if(last.Length==1&&((last[0]>='A'&&last[0]<='Z')||(last[0]>='0'&&last[0]<='9'))) key=last[0];
  else if(last.StartsWith("F")&&int.TryParse(last.Substring(1),out number)&&number>=1&&number<=11)key=(uint)(0x70+number-1);
  return (mods&11)!=0&&key!=0;
 }
 static void Write(string value) {
  Directory.CreateDirectory(dir);string temp=StateFile+".tmp";
  File.WriteAllText(temp,value,new UTF8Encoding(false));
  if(File.Exists(StateFile))File.Replace(temp,StateFile,null);else File.Move(temp,StateFile);
 }
 static void StartupEntry(bool enabled) {
  if(testRoot!=null)return;
  using(var key=Registry.CurrentUser.CreateSubKey(RunKey)) {
   if(enabled)key.SetValue(RunName,Startup,RegistryValueKind.String);
   else if((string)key.GetValue(RunName,"")==Startup)key.DeleteValue(RunName,false);
  }
 }
 static int Send(string value) {
  IntPtr text=Marshal.StringToHGlobalUni(value);
  try {var data=new CopyData {tag=new IntPtr(0x4445434b),size=(value.Length+1)*2,data=text};UIntPtr result;
   if(SendMessageTimeout(Window,WM_COPYDATA,IntPtr.Zero,ref data,2,2500,out result)==IntPtr.Zero)return 5;
   return (int)result.ToUInt32()-1;
  } finally {Marshal.FreeHGlobal(text);}
 }
 static int Stop() {
  IntPtr window=Window;if(window==IntPtr.Zero)return 0;
  uint pid;GetWindowThreadProcessId(window,out pid);
  try {using(var process=Process.GetProcessById((int)pid)) {
   if(!String.Equals(process.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase))return 5;
   int result=Send("!stop");if(result!=0)return result;
   return process.WaitForExit(3000)?0:5;
  }}catch(ArgumentException){return 0;}
 }
 static void Launch() {
  if(!File.Exists(main))return;
  var info=new ProcessStartInfo(main,"--toggle-from-shortcut") {UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=Path.GetDirectoryName(main)};
  if(testRoot!=null) {info.EnvironmentVariables["DECK_STUDIO_TEST_DATA_DIR"]=dir;info.EnvironmentVariables["DECK_STUDIO_TEST_SHORTCUT_ROOT"]=testRoot;}
  Process.Start(info);
 }
 class Listener:NativeWindow {
  string active=""; int registered=701; long last;
  public Listener(){CreateHandle(new CreateParams {Caption=title,Parent=new IntPtr(-3)});}
  public int Apply(string next) {
   uint mods,key;if(!Parse(next,out mods,out key))return 4;
   if(active==next) {try {Write(next);StartupEntry(next!="");return 0;}catch{return 3;}}
   int id=registered==701?702:701;
   if(next!=""&&!RegisterHotKey(Handle,id,mods|0x4000,key))return 2;
   try {Write(next);StartupEntry(next!="");}
   catch {if(next!="")UnregisterHotKey(Handle,id);try{Write(active);}catch{}return 3;}
   if(active!="")UnregisterHotKey(Handle,registered);
   registered=id;active=next;return 0;
  }
  public void Restore() {
   try {string saved=File.Exists(StateFile)?File.ReadAllText(StateFile):"";uint mods,key;
    if(Parse(saved,out mods,out key)&&saved!=""&&RegisterHotKey(Handle,registered,mods|0x4000,key))active=saved;
   } catch {}
  }
  protected override void WndProc(ref Message m) {
   if(m.Msg==WM_COPYDATA) {
    var data=(CopyData)Marshal.PtrToStructure(m.LParam,typeof(CopyData));
    if(data.tag.ToInt64()!=0x4445434b||data.size<2||data.size>256||data.size%2!=0){m.Result=new IntPtr(5);return;}
    string value=Marshal.PtrToStringUni(data.data,data.size/2-1);
    int code;
    if(value=="!stop") {code=0;PostMessage(Handle,WM_CLOSE,IntPtr.Zero,IntPtr.Zero);}
    else if(value=="!status")code=active!=""?0:2;
    else if(value=="!trigger"&&testRoot!=null) {PostMessage(Handle,WM_HOTKEY,new IntPtr(registered),IntPtr.Zero);code=0;}
    else code=Apply(value);
    m.Result=new IntPtr(code+1);return;
   }
   if(m.Msg==WM_HOTKEY&&m.WParam.ToInt32()==registered) {
    long now=DateTime.UtcNow.Ticks/TimeSpan.TicksPerMillisecond;
    if(now-last>350){last=now;try{Launch();}catch{}}
    return;
   }
   if(m.Msg==WM_CLOSE){if(active!="")UnregisterHotKey(Handle,registered);DestroyHandle();Application.ExitThread();return;}
   base.WndProc(ref m);
  }
 }
 [STAThread] static int Main(string[] args) {
  try {
   for(int i=0;i<args.Length-1;i++) if(args[i]=="--test-root")testRoot=Path.GetFullPath(args[i+1]).TrimEnd('\\');
   if(testRoot!=null&&!exe.StartsWith(testRoot+"\\",StringComparison.OrdinalIgnoreCase))return 4;
   dir=testRoot==null?Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"com.fagnerlemes.deckstudio"):Path.Combine(testRoot,"data");
   using(var hash=SHA256.Create()) title="DeckStudio.Keyboard."+BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(exe.ToLowerInvariant()))).Replace("-","");
   string op=args.Length>0?args[0]:"--listen";
   if(op=="--uninstall") {StartupEntry(false);return Stop();}
   if(op=="--stop") {return Stop();}
   if(op=="--status")return Window==IntPtr.Zero?5:Send("!status");
   if(op=="--test-trigger"&&testRoot!=null)return Send("!trigger");
   if(op=="--set"&&args.Length>=2) {
    uint mods,key;if(!Parse(args[1],out mods,out key))return 4;
    if(Window==IntPtr.Zero&&args[1]==""){Write("");StartupEntry(false);return 0;}
    if(Window==IntPtr.Zero) {
     var info=new ProcessStartInfo(exe,"--listen"+TestArgs){UseShellExecute=false,CreateNoWindow=true};Process.Start(info);
     for(int i=0;i<60&&Window==IntPtr.Zero;i++)Thread.Sleep(50);
    }
    int result=Window==IntPtr.Zero?5:Send(args[1]);
    if(result==0&&args[1]=="")Stop();
    return result;
   }
   if(op!="--listen")return 4;
   bool owned;using(var mutex=new Mutex(true,@"Local\"+title,out owned)) {
    if(!owned)return 0;
    var listener=new Listener();listener.Restore();Application.Run();mutex.ReleaseMutex();
   }
   return 0;
  } catch {return 3;}
 }
}
