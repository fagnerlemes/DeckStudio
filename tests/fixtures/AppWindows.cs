// Test-only owned windows. No user applications or documents are controlled.
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

class AppWindows {
  [StructLayout(LayoutKind.Sequential)] struct Key { public Guid format; public uint id; }
  [StructLayout(LayoutKind.Explicit, Size=24)] struct Value {
    [FieldOffset(0)] public ushort type;
    [FieldOffset(8)] public IntPtr text;
  }
  [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface Store {
    void GetCount(out uint count);
    void GetAt(uint index, out Key key);
    void GetValue(ref Key key, out Value value);
    void SetValue(ref Key key, ref Value value);
    void Commit();
  }
  [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr hwnd, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out Store store);
  static readonly List<Form> forms = new List<Form>();
  static void Add(string title, string identity=null) {
    var form = new Form { Text=title, Width=480, Height=280, StartPosition=FormStartPosition.CenterScreen };
    form.Controls.Add(new Label { Text="Deck Studio: isolated native test window", Dock=DockStyle.Fill });
    form.Show();
    if (identity != null) {
      var iid=typeof(Store).GUID; Store store;
      if(SHGetPropertyStoreForWindow(form.Handle,ref iid,out store)==0) {
        var key=new Key {format=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), id=5};
        var value=new Value {type=31,text=Marshal.StringToCoTaskMemUni(identity)};
        try { store.SetValue(ref key,ref value); store.Commit(); } finally { Marshal.FreeCoTaskMem(value.text); Marshal.ReleaseComObject(store); }
      }
    }
    forms.Add(form);
  }
  [STAThread] static void Main() {
    Application.EnableVisualStyles();
    Add("Deck Test One");
    var timer=new Timer {Interval=80};
    var file=Path.ChangeExtension(Application.ExecutablePath,".command");
    timer.Tick += delegate {
      if(!File.Exists(file)) return;
      string command;
      try { command=File.ReadAllText(file); File.Delete(file); } catch { return; }
      if(command=="two") Add("Deck Test Two");
      if(command=="pwa") { Add("Deck Test Web One","DeckStudio.Test.Web.One"); Add("Deck Test Web Two","DeckStudio.Test.Web.Two"); }
      if(command=="close-two" && forms.Count>1) forms[1].Close();
      if(command=="focus") { forms[0].Show(); forms[0].WindowState=FormWindowState.Normal; forms[0].Activate(); }
      if(command=="hide") foreach(var form in forms) if(!form.IsDisposed) form.Hide();
      if(command=="exit") Application.Exit();
      File.WriteAllText(Path.ChangeExtension(Application.ExecutablePath,".ack"),command);
    };
    timer.Start();
    Application.Run();
  }
}
