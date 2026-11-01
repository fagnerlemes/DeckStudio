// Elevated, session-only capture. No installation, services, files or arbitrary commands.
using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

static class GameMonitorHelper {
    const string Hash="B2A706BC6AD475749E3B7E3409263AA1E6906D45BDCF993F6DBC0F660188F1AF";
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a,string n);
    [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr j,int c,ref Limits v,uint s);
    [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr j,IntPtr p);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [StructLayout(LayoutKind.Sequential)] struct Basic { public long a,b;public uint flags;public UIntPtr min,max;public uint active;public UIntPtr affinity;public uint priority,schedule; }
    [StructLayout(LayoutKind.Sequential)] struct Io { public ulong a,b,c,d,e,f; }
    [StructLayout(LayoutKind.Sequential)] struct Limits { public Basic basic;public Io io;public UIntPtr processMemory,jobMemory,peakProcess,peakJob; }
    static Process Start(string exe,string args) {
        return Process.Start(new ProcessStartInfo(exe,args) {UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true,WorkingDirectory=AppDomain.CurrentDomain.BaseDirectory});
    }
    static int Main(string[] args) {
        Guid token;int parentId;
        if(args.Length!=2 || !Guid.TryParseExact(args[0],"N",out token) || !int.TryParse(args[1],out parentId))return 2;
        string name="DeckStudioGame-"+token.ToString("N"), exe=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"PresentMon.exe");
        Process capture=null;IntPtr job=IntPtr.Zero;
        try {
            using(var parent=Process.GetProcessById(parentId))
            using(var pipe=new NamedPipeClientStream(".",name,PipeDirection.Out)) {
                pipe.Connect(15000);
                using(var writer=new StreamWriter(pipe,new UTF8Encoding(false),65536)) {
                    writer.AutoFlush=true;
                    using(var hash=SHA256.Create())using(var stream=File.OpenRead(exe)) {
                        if(BitConverter.ToString(hash.ComputeHash(stream)).Replace("-","")!=Hash) {writer.WriteLine("ERROR\tO coletor de jogos precisa ser reparado pelo patch.");return 3;}
                    }
                    var queue=new ConcurrentQueue<string>();string error="";
                    job=CreateJobObject(IntPtr.Zero,null);var limits=new Limits();limits.basic.flags=0x2000;
                    if(job==IntPtr.Zero || !SetInformationJobObject(job,9,ref limits,(uint)Marshal.SizeOf(typeof(Limits))))throw new Exception("Não foi possível limitar a sessão de captura.");
                    capture=Start(exe,"--output_stdout --no_console_stats --v1_metrics --session_name "+name+" --exclude deck-studio.exe --exclude msedgewebview2.exe --exclude dwm.exe --exclude explorer.exe --exclude msedge.exe --exclude chrome.exe --exclude firefox.exe --exclude steamwebhelper.exe --exclude Discord.exe");
                    if(!AssignProcessToJobObject(job,capture.Handle))throw new Exception("Não foi possível proteger a sessão de captura.");
                    capture.OutputDataReceived+=(s,e)=>{if(e.Data!=null && e.Data.Length<65536 && queue.Count<8192)queue.Enqueue(e.Data);};
                    capture.ErrorDataReceived+=(s,e)=>{if(e.Data!=null)error=e.Data.Length>1000?e.Data.Substring(0,1000):e.Data;};
                    capture.BeginOutputReadLine();capture.BeginErrorReadLine();
                    writer.WriteLine("READY");var heartbeat=Stopwatch.StartNew();
                    while(!parent.HasExited && !capture.HasExited) {
                        string line;int n=0;while(n++<2048 && queue.TryDequeue(out line))writer.WriteLine(line);
                        if(heartbeat.ElapsedMilliseconds>1000) {writer.WriteLine("");heartbeat.Restart();}
                        Thread.Sleep(16);
                    }
                    if(capture.HasExited && capture.ExitCode!=0)writer.WriteLine("ERROR\tNão foi possível capturar quadros: "+error);
                }
            }
            return 0;
        } catch {return 1;}
        finally {
            // Stop only this randomly named ETW session, leaving overlays/captures from other apps alone.
            if(capture!=null) {
                try { using(var stop=Start(exe,"--terminate_existing_session --session_name "+name)) {stop.BeginOutputReadLine();stop.BeginErrorReadLine();if(!stop.WaitForExit(3000))stop.Kill();} } catch {}
                try {if(!capture.WaitForExit(1500))capture.Kill();}catch{}
                capture.Dispose();
            }
            if(job!=IntPtr.Zero)CloseHandle(job);
        }
    }
}
