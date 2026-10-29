using System;
using System.Collections.Generic;
using System.Text;
using System.Web.Script.Serialization;
using System.IO;
using System.IO.Pipes;
using System.Diagnostics;
using System.Reflection;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using LibreHardwareMonitor.Hardware;
using LibreHardwareMonitor.PawnIo;

// A read-only child of Deck Studio. No network listener, arbitrary commands,
// file output or fan/voltage controls. EOF closes all hardware handles.
internal static class Program
{
    private static void Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        if (args.Length == 3 && args[0] == "--pipe") { Elevated(args[1], args[2]); return; }
        if (args.Length == 1 && args[0] == "--request-admin") { Broker(); return; }
        Serve(Console.In, Console.Out);
    }
    private static void Broker()
    {
        var name = "DeckStudioSensors-" + Guid.NewGuid().ToString("N");
        var secretBytes = new byte[32];
        using (var random = RandomNumberGenerator.Create()) random.GetBytes(secretBytes);
        var secret = BitConverter.ToString(secretBytes).Replace("-", "");
        var acl = new PipeSecurity();
        acl.SetAccessRuleProtection(true, false);
        acl.AddAccessRule(new PipeAccessRule(WindowsIdentity.GetCurrent().User, PipeAccessRights.FullControl, AccessControlType.Allow));
        acl.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.BuiltinAdministratorsSid, null), PipeAccessRights.FullControl, AccessControlType.Allow));
        try
        {
            using (var pipe = new NamedPipeServerStream(name, PipeDirection.InOut, 1, PipeTransmissionMode.Byte, PipeOptions.Asynchronous, 4096, 4096, acl))
            {
                // Only this executable and fixed sensor protocol run elevated.
                var info = new ProcessStartInfo(Assembly.GetExecutingAssembly().Location, "--pipe " + name + " " + secret) { UseShellExecute = true, Verb = "runas", WindowStyle = ProcessWindowStyle.Hidden };
                using (var process = Process.Start(info))
                {
                    if (!pipe.WaitForConnectionAsync().Wait(45000)) return;
                    using (var input = new StreamReader(pipe, Encoding.UTF8))
                    using (var output = new StreamWriter(pipe, new UTF8Encoding(false)) { AutoFlush = true })
                    {
                        if (input.ReadLine() != secret) return;
                        string command;
                        while ((command = Console.ReadLine()) == "sample")
                        {
                            output.WriteLine("sample");
                            var result = input.ReadLine();
                            if (result == null || result.Length > 65536) break;
                            Console.WriteLine(result); Console.Out.Flush();
                        }
                        output.WriteLine("close");
                    }
                }
            }
        }
        catch (Exception)
        {
            Console.WriteLine(new JavaScriptSerializer().Serialize(new { sensors = new object[0], driverInstalled = PawnIo.IsInstalled, error = "Autorização do leitor cancelada ou indisponível." }));
            Console.Out.Flush();
        }
    }
    private static void Elevated(string name, string secret)
    {
        if (!Regex.IsMatch(name, "^DeckStudioSensors-[a-f0-9]{32}$") || !Regex.IsMatch(secret, "^[A-F0-9]{64}$")) return;
        // Identification prevents the unelevated server from impersonating an
        // administrator. This endpoint only emits sensor data, never file paths.
        using (var pipe = new NamedPipeClientStream(".", name, PipeDirection.InOut, PipeOptions.None, TokenImpersonationLevel.Identification))
        {
            pipe.Connect(15000);
            using (var input = new StreamReader(pipe, Encoding.UTF8))
            using (var output = new StreamWriter(pipe, new UTF8Encoding(false)) { AutoFlush = true })
            { output.WriteLine(secret); Serve(input, output); }
        }
    }
    private static void Serve(TextReader input, TextWriter output)
    {
        var json = new JavaScriptSerializer();
        Computer computer = null;
        try
        {
            while (input.ReadLine() == "sample")
            {
                var sensors = new List<object>();
                string error = null;
                try
                {
                    if (computer == null)
                    {
                        computer = new Computer { IsCpuEnabled = true, IsGpuEnabled = true };
                        computer.Open();
                    }
                    foreach (var hardware in computer.Hardware) Read(hardware, sensors);
                }
                catch (Exception ex) { error = ex.GetType().Name; }
                output.WriteLine(json.Serialize(new { sensors, driverInstalled = PawnIo.IsInstalled, error }));
                output.Flush();
            }
        }
        finally { if (computer != null) computer.Close(); }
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
