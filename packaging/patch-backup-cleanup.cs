// Run only after a successful patch. Keep its exact previous EXE/uninstaller
// pair; prune only historical Deck backup filenames in the installation root.
// No recursion, directory deletion, user data, services or running processes.
using System;
using System.IO;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

internal static class PatchBackupCleanup {
    static readonly Regex Backup = new Regex(@"\A(deck-studio|uninstall)\.\d+\.\d+\.\d+(\.backup|-before-(fix\d+|\d+\.\d+\.\d+(?:-rev\d+)?))\.exe\z", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    static bool Plain(string path) { return (File.GetAttributes(path) & FileAttributes.ReparsePoint) == 0; }
    static bool HashIs(string path, string expected) {
        if (!Regex.IsMatch(expected, @"\A[0-9a-fA-F]{64}\z") || !File.Exists(path) || !Plain(path)) return false;
        using (var file = File.OpenRead(path)) using (var hash = SHA256.Create())
            return String.Equals(BitConverter.ToString(hash.ComputeHash(file)).Replace("-", ""), expected, StringComparison.OrdinalIgnoreCase);
    }
    // 0: pruned; 23: invalid/mismatched installation, nothing removed;
    // 24: one or more old backups could not be removed (e.g. locked file).
    static int Main(string[] args) {
        if (args.Length != 6 && args.Length != 7) return 23;
        try {
            string dir = Path.GetFullPath(args[0]);
            if (!Path.IsPathRooted(args[0]) || !Directory.Exists(dir) || !Plain(dir) ||
                String.Equals(dir.TrimEnd('\\'), Path.GetPathRoot(dir).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) return 23;
            string keepExe = args[1], keepUninstaller = args[2];
            if (Path.GetFileName(keepExe) != keepExe || Path.GetFileName(keepUninstaller) != keepUninstaller ||
                !Backup.IsMatch(keepExe) || !Backup.IsMatch(keepUninstaller) ||
                !keepExe.StartsWith("deck-studio.", StringComparison.OrdinalIgnoreCase) ||
                !String.Equals(keepUninstaller, "uninstall." + keepExe.Substring("deck-studio.".Length), StringComparison.OrdinalIgnoreCase)) return 23;
            // Validate the newly installed executable AND the recovery pair before
            // deleting any earlier backup. A failed/partial patch cannot prune.
            if (!HashIs(Path.Combine(dir, "deck-studio.exe"), args[3]) ||
                !HashIsAny(Path.Combine(dir, keepExe), args[4]) ||
                !HashIs(Path.Combine(dir, "uninstall.exe"), args.Length == 7 ? args[6] : args[5]) ||
                !HashIs(Path.Combine(dir, keepUninstaller), args[5])) return 23;
            bool incomplete = false;
            foreach (string file in Directory.GetFiles(dir, "*.exe", SearchOption.TopDirectoryOnly)) {
                string name = Path.GetFileName(file);
                if (!Backup.IsMatch(name) || String.Equals(name, keepExe, StringComparison.OrdinalIgnoreCase) ||
                    String.Equals(name, keepUninstaller, StringComparison.OrdinalIgnoreCase)) continue;
                try { if (Plain(file)) File.Delete(file); }
                catch { incomplete = true; }
            }
            return incomplete ? 24 : 0;
        } catch { return 23; }
    }
    static bool HashIsAny(string path, string expected) {
        foreach (string hash in expected.Split('|')) if (HashIs(path, hash)) return true;
        return false;
    }
}

