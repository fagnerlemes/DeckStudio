using System;
using System.IO;
using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
class EdgeHost {
 static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
 static readonly object Gate = new object();
 static readonly AutoResetEvent Ready = new AutoResetEvent(false);
 static string Pending, Reply;
 static Stream Output;
 static byte[] ReadExact(Stream stream, int count) {
   var bytes=new byte[count]; int offset=0;
   while(offset<count){int n=stream.Read(bytes,offset,count-offset);if(n==0)throw new EndOfStreamException();offset+=n;}
   return bytes;
 }
 static void Main() {
  Output=Console.OpenStandardOutput();
  var thread=new Thread(Serve);thread.IsBackground=true;thread.Start();
  var input=Console.OpenStandardInput();
  try { while(true) {
   int length=BitConverter.ToInt32(ReadExact(input,4),0);
   if(length<=0 || length>65536)return;
   string body=Encoding.UTF8.GetString(ReadExact(input,length));
   var data=Json.Deserialize<System.Collections.Generic.Dictionary<string,object>>(body);
   lock(Gate) { if(data.ContainsKey("id") && (string)data["id"]==Pending){Reply=body;Ready.Set();} }
  }}catch { }
 }
 static void Serve() {
  var security=new PipeSecurity();
  security.SetAccessRuleProtection(true,false);
  security.AddAccessRule(new PipeAccessRule(WindowsIdentity.GetCurrent().User,PipeAccessRights.FullControl,AccessControlType.Allow));
  while(true)try {
   using(var pipe=new NamedPipeServerStream("DeckStudio.EdgeBridge",PipeDirection.InOut,1,PipeTransmissionMode.Message,PipeOptions.Asynchronous,8192,8192,security)) {
    pipe.WaitForConnection();
    var buffer=new byte[8192];int length=pipe.Read(buffer,0,buffer.Length);
    if(!pipe.IsMessageComplete)continue;
    var request=Json.Deserialize<System.Collections.Generic.Dictionary<string,object>>(Encoding.UTF8.GetString(buffer,0,length));
    Uri url;
    if(!request.ContainsKey("url") || !Uri.TryCreate((string)request["url"],UriKind.Absolute,out url) || (url.Scheme!="http" && url.Scheme!="https"))continue;
    string id=Guid.NewGuid().ToString("N");
    byte[] message=Encoding.UTF8.GetBytes(Json.Serialize(new {id=id,url=url.AbsoluteUri}));
    lock(Gate){Pending=id;Reply=null;Ready.Reset();}
    Output.Write(BitConverter.GetBytes(message.Length),0,4);Output.Write(message,0,message.Length);Output.Flush();
    bool completed=Ready.WaitOne(4000);
    string response;
    lock(Gate){response=completed?Reply:null;Pending=null;}
    byte[] result=Encoding.UTF8.GetBytes(response??"{\"ok\":false,\"error\":\"O Edge não respondeu. Tente novamente.\"}");
    pipe.Write(result,0,result.Length);
   }
  }catch {Thread.Sleep(500);}
 }
}
