using System;
using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Principal;
using System.ServiceProcess;
using System.Text;
using System.Threading;
using LibreHardwareMonitor.Hardware;

internal sealed class SensorService : ServiceBase
{
    private readonly ManualResetEvent stop = new ManualResetEvent(false);
    private readonly object gate = new object();
    private readonly NamedPipeServerStream[] pipes = new NamedPipeServerStream[4];
    private Thread worker;
    private long requested;
    private string snapshot;
    public SensorService() { ServiceName = Program.ServiceName; CanStop = true; CanShutdown = true; AutoLog = false; }
    protected override void OnStart(string[] args)
    {
        snapshot = Program.Status("Aguardando a primeira leitura…", true);
        worker = new Thread(Collect) { IsBackground = true }; worker.Start();
        for (var i = 0; i < pipes.Length; i++)
        {
            var index = i;
            new Thread(() => Listen(index)) { IsBackground = true }.Start();
        }
    }
    private void Listen(int index)
    {
        var acl = new PipeSecurity();
        acl.SetAccessRuleProtection(true, false);
        acl.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.NetworkSid, null), PipeAccessRights.FullControl, AccessControlType.Deny));
        acl.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.LocalSystemSid, null), PipeAccessRights.FullControl, AccessControlType.Allow));
        acl.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.BuiltinAdministratorsSid, null), PipeAccessRights.FullControl, AccessControlType.Allow));
        acl.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.BuiltinUsersSid, null), PipeAccessRights.Read, AccessControlType.Allow));
        while (!stop.WaitOne(0))
        {
            try
            {
                using (var pipe = new NamedPipeServerStream(Program.PipeName, PipeDirection.Out, 4, PipeTransmissionMode.Byte, PipeOptions.Asynchronous, 4096, 4096, acl))
                {
                    lock (gate) { if (stop.WaitOne(0)) return; pipes[index] = pipe; }
                    pipe.WaitForConnection();
                    Interlocked.Exchange(ref requested, DateTime.UtcNow.Ticks);
                    string current; lock (gate) current = snapshot;
                    var bytes = Encoding.UTF8.GetBytes(current + "\n");
                    pipe.WriteAsync(bytes, 0, bytes.Length).Wait(2000);
                }
            }
            catch { if (stop.WaitOne(250)) return; }
            finally { lock (gate) pipes[index] = null; }
        }
    }
    private void Collect()
    {
        Computer computer = null;
        try
        {
            while (!stop.WaitOne(2000))
            {
                if (DateTime.UtcNow.Ticks - Interlocked.Read(ref requested) > TimeSpan.FromSeconds(30).Ticks)
                {
                    if (computer != null) { computer.Close(); computer = null; }
                    lock (gate) snapshot = Program.Status("Retomando a leitura…", true);
                    continue;
                }
                string value;
                try
                {
                    if (computer == null) { computer = new Computer { IsCpuEnabled = true, IsGpuEnabled = true }; computer.Open(); }
                    value = Program.Sample(computer);
                }
                catch { value = Program.Status("Sensor indisponível neste equipamento ou driver.", true); }
                lock (gate) snapshot = value;
            }
        }
        finally { if (computer != null) computer.Close(); }
    }
    protected override void OnStop()
    {
        stop.Set();
        lock (gate) foreach (var pipe in pipes) { try { if (pipe != null) pipe.Dispose(); } catch { } }
        if (worker != null) worker.Join(4000);
    }
    protected override void OnShutdown() { OnStop(); }
}
