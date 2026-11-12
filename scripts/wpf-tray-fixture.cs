// Isolated WPF regression fixture: launching again restores via the app's own dispatcher.
using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Threading;
class WpfTrayFixture {
  [STAThread] static void Main(string[] args) {
    string ready = args.Length > 0 ? args[0] : Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "ready.txt");
    string id;
    using(var sha = SHA256.Create()) id = BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(ready))).Replace("-", "");
    bool first;
    using(var signal = new EventWaitHandle(false, EventResetMode.AutoReset, "Local\\DeckWpfFixture-" + id + "-activate"))
    using(var mutex = new Mutex(true, "Local\\DeckWpfFixture-" + id, out first)) {
      if(!first) { signal.Set(); return; }
      var app = new Application();
      var label = new TextBlock { Text = "Conteúdo WPF restaurado", FontSize = 26, Margin = new Thickness(24) };
      var window = new Window { Title = "Deck isolated WPF tray test", Width = 440, Height = 260, Content = label, ShowActivated = false };
      window.SourceInitialized += (s,e) => {
        var handle = new WindowInteropHelper(window).Handle;
        HwndSource.FromHwnd(handle).AddHook((IntPtr hwnd, int msg, IntPtr wp, IntPtr lp, ref bool handled) => {
          if(msg == 0x8001) { handled = true; app.Shutdown(); }
          return IntPtr.Zero;
        });
      };
      window.Closing += (s,e) => { if(!app.Dispatcher.HasShutdownStarted) { e.Cancel = true; window.Hide(); } };
      window.ContentRendered += (s,e) => File.WriteAllText(ready, new WindowInteropHelper(window).Handle.ToInt64() + ":" + System.Diagnostics.Process.GetCurrentProcess().Id);
      var timer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(60) };
      timer.Tick += (s,e) => {
        if(signal.WaitOne(0)) { window.Show(); window.WindowState = WindowState.Normal; window.Activate(); }
        File.WriteAllText(Path.ChangeExtension(ready,"managed"), (window.IsVisible && label.IsVisible).ToString());
      };
      timer.Start();
      app.Run(window);
    }
  }
}
