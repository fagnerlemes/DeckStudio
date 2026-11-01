// Small WPF render loop for capture tests; exits by itself and never touches user data.
using System;
using System.Windows;
using System.Windows.Media;
using System.Windows.Controls;
using System.Windows.Threading;
public static class DeckGameFixture {
 [STAThread]public static void Main(){
  var app=new Application();var window=new Window{Title="Deck Studio · teste gráfico isolado",Width=480,Height=340,WindowStartupLocation=WindowStartupLocation.CenterScreen,Background=new SolidColorBrush(Color.FromRgb(8,18,34)),Topmost=false};
  var panel=new Grid();var square=new Border{Width=140,Height=140,CornerRadius=new CornerRadius(24),Background=new LinearGradientBrush(Colors.DeepSkyBlue,Colors.MediumPurple,45),RenderTransformOrigin=new Point(.5,.5)};
  var rotate=new RotateTransform();square.RenderTransform=rotate;panel.Children.Add(square);window.Content=panel;
  CompositionTarget.Rendering+=(s,e)=>rotate.Angle=(rotate.Angle+1.5)%360;
  var timer=new DispatcherTimer{Interval=TimeSpan.FromSeconds(25)};timer.Tick+=(s,e)=>app.Shutdown();timer.Start();app.Run(window);
 }
}
