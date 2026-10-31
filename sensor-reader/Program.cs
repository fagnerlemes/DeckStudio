using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Reflection;
using System.Security.Principal;
using System.ServiceProcess;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using LibreHardwareMonitor.Hardware;
using LibreHardwareMonitor.PawnIo;

// The console bridge is unprivileged. Only the protected Windows service reads
// hardware as SYSTEM. Its local, read-only pipe only emits temperatures.
internal static class Program
{
    internal const string ServiceName = "DeckStudioSensors";
    internal const string PipeName = "DeckStudioSensors.ReadOnly.v1";
    private static void Main(string[] args)
    {
        if (args.Length == 1 && args[0] == "--service") { ServiceBase.Run(new SensorService()); return; }
        if (args.Length == 1 && args[0] == "--stop-service")
        {
            try { using (var service = new ServiceController(ServiceName)) {
                if (service.Status != ServiceControllerStatus.Stopped) service.Stop();
                service.WaitForStatus(ServiceControllerStatus.Stopped, TimeSpan.FromSeconds(20));
            } } catch { Environment.ExitCode = 2; }
            return;
        }
        Console.OutputEncoding = new UTF8Encoding(false);
        string setupError = null;
        if (args.Length == 1 && args[0] == "--request-admin") setupError = InstallService();
        else if (args.Length != 0) return;
        while (Console.ReadLine() == "sample")
        {
            var sample = ReadService();
            Console.WriteLine(sample ?? Status(setupError ?? (ServiceInstalled()
                ? "Serviço de sensores indisponível. Verifique Deck Studio Sensores nos Serviços do Windows."
                : "Autorize uma vez para manter a leitura após fechar o Deck ou reiniciar o computador."), ServiceInstalled()));
            Console.Out.Flush();
        }
    }
    internal static bool ServiceInstalled()
    {
        try { using (var service = new ServiceController(ServiceName)) { var status = service.Status; return true; } }
        catch { return false; }
    }
    private static string InstallService()
    {
        if (ReadService() != null) return null;
        try
        {
            var installer = Path.Combine(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location), "DeckSensors-Service-Setup.exe");
            var info = new ProcessStartInfo(installer) { UseShellExecute = true, Verb = "runas", WindowStyle = ProcessWindowStyle.Hidden };
            using (var process = Process.Start(info))
            {
                process.WaitForExit();
                if (process.ExitCode != 0) return "A configuração do serviço não foi concluída. Tente novamente.";
            }
            for (var i = 0; i < 15; i++) { if (ReadService() != null) return null; Thread.Sleep(500); }
            return "Serviço instalado; aguardando o Windows iniciar a leitura.";
        }
        catch (System.ComponentModel.Win32Exception ex) when (ex.NativeErrorCode == 1223)
        { return "Autorização cancelada. Você pode autorizar novamente quando desejar."; }
        catch { return "Não foi possível configurar o serviço de sensores."; }
    }
    private static string ReadService()
    {
        try
        {
            using (var pipe = new NamedPipeClientStream(".", PipeName, PipeDirection.In, PipeOptions.Asynchronous, TokenImpersonationLevel.Anonymous))
            {
                pipe.Connect(800);
                using (var buffer = new MemoryStream())
                {
                    var bytes = new byte[4096];
                    while (buffer.Length < 65536)
                    {
                        var pending = pipe.ReadAsync(bytes, 0, bytes.Length);
                        if (!pending.Wait(2500)) return null;
                        var read = pending.Result;
                        if (read == 0) break;
                        buffer.Write(bytes, 0, read);
                    }
                    if (buffer.Length >= 65536) return null;
                    var text = Encoding.UTF8.GetString(buffer.ToArray()).Trim();
                    var obj = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(text);
                    return obj != null && obj.ContainsKey("protocol") && Convert.ToInt32(obj["protocol"]) == 1 ? text : null;
                }
            }
        }
        catch { return null; }
    }
    internal static string Status(string error, bool installed)
    {
        return new JavaScriptSerializer().Serialize(new { protocol = 1, sensors = new object[0], driverInstalled = PawnIo.IsInstalled, serviceInstalled = installed, error });
    }
    internal static string Sample(Computer computer)
    {
        var sensors = new List<object>();
        foreach (var hardware in computer.Hardware) Read(hardware, sensors);
        return new JavaScriptSerializer().Serialize(new { protocol = 1, sensors, driverInstalled = PawnIo.IsInstalled, serviceInstalled = true, error = (string)null });
    }
    private static void Read(IHardware hardware, List<object> sensors)
    {
        hardware.Update();
        foreach (var sensor in hardware.Sensors)
            if (sensor.SensorType == SensorType.Temperature && sensor.Value.HasValue)
                sensors.Add(new { id = sensor.Identifier.ToString(), name = sensor.Name, value = sensor.Value.Value });
        foreach (var child in hardware.SubHardware) Read(child, sensors);
    }
}
