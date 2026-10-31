// Runs unelevated from the patch's private temporary directory. Only processes
// whose executable matches the installation path are registered with Windows.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

internal static class PatchProcessHelper {
    [StructLayout(LayoutKind.Sequential)] struct UniqueProcess { public uint Id; public System.Runtime.InteropServices.ComTypes.FILETIME Start; }
    [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)] static extern int RmStartSession(out uint session, uint flags, StringBuilder key);
    [DllImport("rstrtmgr.dll")] static extern int RmEndSession(uint session);
    [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)] static extern int RmRegisterResources(uint session, uint files, string[] names, uint apps, UniqueProcess[] processes, uint services, string[] serviceNames);
    [DllImport("rstrtmgr.dll")] static extern int RmShutdown(uint session, uint flags, IntPtr callback);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern uint RegisterWindowMessage(string name);
    delegate bool WindowVisitor(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowVisitor visitor, IntPtr data);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr window, uint message, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);

    // 0: already closed; 10: closed by us; 20: pending edit; 21: couldn't close;
    // 22: legacy app needs explicit interactive consent; 23: invalid arguments.
    static int Main(string[] args) {
        if (args.Length < 1 || args.Length > 2) return 23;
        bool allowLegacy = args.Length == 2 && args[1] == "--allow-legacy";
        bool checkOnly = args.Length == 2 && args[1] == "--check";
        if (args.Length == 2 && !allowLegacy && !checkOnly) return 23;
        uint session = 0;
        bool started = false;
        var matches = new List<Process>();
        try {
            string target = Path.GetFullPath(args[0]);
            if (!File.Exists(target) || !String.Equals(Path.GetFileName(target), "deck-studio.exe", StringComparison.OrdinalIgnoreCase)) return 23;
            foreach (Process process in Process.GetProcessesByName("deck-studio")) {
                try {
                    if (process.SessionId == Process.GetCurrentProcess().SessionId &&
                        String.Equals(Path.GetFullPath(process.MainModule.FileName), target, StringComparison.OrdinalIgnoreCase)) {
                        matches.Add(process);
                        continue;
                    }
                } catch { /* Other users / terminated processes are never targets. */ }
                process.Dispose();
            }
            if (matches.Count == 0) return 0;
            var identities = new List<UniqueProcess>();
            uint query = RegisterWindowMessage("DeckStudio.UpdateGuard.v1");
            foreach (Process process in matches) {
                long time = process.StartTime.ToFileTime();
                identities.Add(new UniqueProcess { Id = (uint)process.Id, Start = new System.Runtime.InteropServices.ComTypes.FILETIME { dwLowDateTime = (int)time, dwHighDateTime = (int)(time >> 32) } });
                int guard = 0;
                bool unresponsive = false;
                EnumWindows(delegate(IntPtr window, IntPtr data) {
                    uint pid; GetWindowThreadProcessId(window, out pid);
                    if (pid == process.Id) {
                        IntPtr result;
                        if (SendMessageTimeout(window, query, IntPtr.Zero, IntPtr.Zero, 2, 1500, out result) == IntPtr.Zero) unresponsive = true;
                        else if (result.ToInt64() == 2) guard = 2;
                        else if (result.ToInt64() == 1 && guard != 2) guard = 1;
                    }
                    return true;
                }, IntPtr.Zero);
                if (guard == 2) return 20;
                if (unresponsive) return 21;
                if (guard == 0 && !allowLegacy) return 22;
            }
            if (checkOnly) return 11;
            if (RmStartSession(out session, 0, new StringBuilder(33)) != 0) return 21;
            started = true;
            if (RmRegisterResources(session, 0, null, (uint)identities.Count, identities.ToArray(), 0, null) != 0) return 21;
            // No RmForceShutdown: a pending edit or unresponsive app must not be killed.
            int resultCode = RmShutdown(session, 0, IntPtr.Zero);
            bool allExited = true;
            foreach (Process process in matches) if (!process.WaitForExit(5000)) allExited = false;
            return allExited ? 10 : resultCode == 0 ? 21 : 20;
        } catch { return 21; }
        finally {
            if (started) RmEndSession(session);
            foreach (Process process in matches) process.Dispose();
        }
    }
}
