// Read-only Win32 verification of native WebView container clipping.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
class NativeRegionProbe {
  delegate bool EnumProc(IntPtr window, IntPtr parameter);
  [StructLayout(LayoutKind.Sequential)] struct Rect { public int left, top, right, bottom; }
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, EnumProc callback, IntPtr parameter);
  [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr window, out Rect rect);
  [DllImport("user32.dll")] static extern int GetWindowRgn(IntPtr window, IntPtr region);
  [DllImport("gdi32.dll")] static extern IntPtr CreateRectRgn(int l, int t, int r, int b);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr region);
  [DllImport("gdi32.dll")] static extern bool PtInRegion(IntPtr region, int x, int y);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int length);
  static void Main(string[] args) {
    var process = Process.GetProcessById(int.Parse(args[0]));
    var results = new List<string>();
    EnumChildWindows(process.MainWindowHandle, (w, p) => {
      var region = CreateRectRgn(0,0,0,0);
      try {
        int kind = GetWindowRgn(w, region);
        if (kind <= 1) return true;
        Rect r; GetClientRect(w, out r);
        var name = new StringBuilder(256); GetClassName(w, name, 256);
        results.Add(string.Format("{{\"class\":\"{0}\",\"width\":{1},\"height\":{2},\"kind\":{3},\"corner\":{4},\"center\":{5},\"rightCorner\":{6}}}", name,
          r.right, r.bottom, kind, PtInRegion(region,0,0).ToString().ToLower(),
          PtInRegion(region,r.right/2,r.bottom/2).ToString().ToLower(),
          PtInRegion(region,r.right-1,r.bottom-1).ToString().ToLower()));
      } finally { DeleteObject(region); }
      return true;
    }, IntPtr.Zero);
    Console.WriteLine("[" + string.Join(",", results) + "]");
  }
}
