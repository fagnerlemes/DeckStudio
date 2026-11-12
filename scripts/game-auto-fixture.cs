// Non-elevated test adapter for the existing collector pipe protocol.
using System;using System.IO;using System.IO.Pipes;using System.Text;using System.Threading;using System.Diagnostics;
class Fixture {
 static int Main(string[] args) {
  try {
   string dir=AppDomain.CurrentDomain.BaseDirectory;
   File.AppendAllText(Path.Combine(dir,"starts.txt"),"started\n");
   using(var parent=Process.GetProcessById(int.Parse(args[1])))
   using(var pipe=new NamedPipeClientStream(".","DeckStudioGame-"+args[0],PipeDirection.Out)) {
    pipe.Connect(10000);using(var writer=new StreamWriter(pipe,new UTF8Encoding(false))){writer.AutoFlush=true;
     writer.WriteLine("READY");writer.WriteLine("Application,ProcessID,SwapChainAddress,msBetweenPresents,msUntilRenderComplete");
     while(!parent.HasExited){writer.WriteLine("FixtureGame.exe,42424,0x1,10,4");Thread.Sleep(100);}
    }
   }return 0;
  }catch{return 1;}
 }
}
