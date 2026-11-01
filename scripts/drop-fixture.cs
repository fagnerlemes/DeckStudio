using System;
using System.Drawing;
using System.Threading;
using System.Windows.Forms;
using System.Runtime.InteropServices;
public static class DeckDropFixture {
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] static extern void mouse_event(uint flags,uint x,uint y,uint data,UIntPtr extra);
 [STAThread]public static void Main(string[] args){
  SetProcessDPIAware();
  if(args.Length!=3)return;int x,y;if(!int.TryParse(args[1],out x)||!int.TryParse(args[2],out y))return;
  var form=new Form{Text="Teste de arraste do Deck",StartPosition=FormStartPosition.Manual,Location=new Point(24,24),ClientSize=new Size(190,70),TopMost=true};
  var button=new Button{Text="Atalho de teste",Dock=DockStyle.Fill};form.Controls.Add(button);
  button.MouseDown+=(s,e)=>{if(e.Button==MouseButtons.Left){button.DoDragDrop(new DataObject(DataFormats.FileDrop,new[]{args[0]}),DragDropEffects.Copy);form.Close();}};
  form.Shown+=(s,e)=>{var point=button.PointToScreen(new Point(80,30));var original=Cursor.Position;new Thread(()=>{Thread.Sleep(400);SetCursorPos(point.X,point.Y);mouse_event(2,0,0,0,UIntPtr.Zero);Thread.Sleep(200);for(int i=1;i<=20;i++){SetCursorPos(point.X+(x-point.X)*i/20,point.Y+(y-point.Y)*i/20);Thread.Sleep(30);}Thread.Sleep(250);mouse_event(4,0,0,0,UIntPtr.Zero);Thread.Sleep(150);SetCursorPos(original.X,original.Y);}){IsBackground=true}.Start();};
  var timer=new System.Windows.Forms.Timer{Interval=8000};timer.Tick+=(s,e)=>form.Close();timer.Start();Application.Run(form);
 }
}
