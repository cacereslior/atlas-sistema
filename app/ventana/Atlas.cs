// Ventana de ATLAS: abre el motor si hace falta y muestra el chat. Cerrar la ventana no detiene el trabajo.
using System;using System.Diagnostics;using System.Drawing;using System.IO;using System.Net;using System.Reflection;using System.Runtime.InteropServices;using System.Threading;using System.Threading.Tasks;using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;using Microsoft.Web.WebView2.WinForms;
[assembly:AssemblyTitle("ATLAS")][assembly:AssemblyProduct("ATLAS")]
static class Programa{
  [DllImport("user32.dll")]static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("dwmapi.dll")]static extern int DwmSetWindowAttribute(IntPtr h,int a,ref int v,int n);
  static string Carpeta=AppDomain.CurrentDomain.BaseDirectory,Motor=Path.GetFullPath(Path.Combine(Carpeta,"..")),Origen;static Form f;static WebView2 w;
  static int C(int r,int g,int b){return r|g<<8|b<<16;}
  static void Tema(string t){int osc=t=="blanco"?0:1,fondo=t=="blanco"?C(0xF7,0xF7,0xF5):t=="negro"?C(0x0A,0x0A,0x0A):C(0x1E,0x1E,0x1D),letra=osc==1?C(0xFA,0xF9,0xF5):C(0x1F,0x1E,0x1D);
    DwmSetWindowAttribute(f.Handle,20,ref osc,4);DwmSetWindowAttribute(f.Handle,35,ref fondo,4);DwmSetWindowAttribute(f.Handle,36,ref letra,4);File.WriteAllText(Dato("tema.txt"),t);}
  static string Dato(string n){return Path.Combine(Carpeta,"datos",n);}
  static string Leer(string n,string x){try{return File.ReadAllText(Dato(n)).Trim();}catch{return x;}}
  static bool Vive(){try{var q=(HttpWebRequest)WebRequest.Create(Origen.Replace("localhost","127.0.0.1")+"/app.css");q.Host=new Uri(Origen).Authority;q.Proxy=null;q.Timeout=1500;using(q.GetResponse())return true;}catch{return false;}}
  static bool Abrir(string config){if(Vive())return true;
    Process.Start(new ProcessStartInfo("node","\""+Path.Combine(Motor,"motor.mjs")+"\" \""+config+"\""){WorkingDirectory=Motor,UseShellExecute=false,CreateNoWindow=true});
    for(var t=Stopwatch.StartNew();t.Elapsed.TotalSeconds<120;){Thread.Sleep(250);if(Vive())return true;}return false;} // al encender la PC todo va lento: hasta 2 minutos
  [STAThread]static void Main(string[] a){
    var config=a.Length>0?Path.GetFullPath(a[0]):Path.Combine(Motor,"config.json");Directory.CreateDirectory(Path.Combine(Carpeta,"datos"));
    var m=System.Text.RegularExpressions.Regex.Match(File.Exists(config)?File.ReadAllText(config):"","\"puerto\"\\s*:\\s*(\\d+)");Origen="http://localhost:"+(m.Success?m.Groups[1].Value:"8790");
    bool primera;using(var señal=new EventWaitHandle(false,EventResetMode.AutoReset,"ATLAS-ventana-"+new Uri(Origen).Port,out primera)){if(!primera){señal.Set();return;}
    SetProcessDpiAwarenessContext(new IntPtr(-4));Application.EnableVisualStyles();var tema=Leer("tema.txt","suave");var fondo=tema=="blanco"?Color.White:tema=="negro"?Color.FromArgb(0x10,0x10,0x10):Color.FromArgb(0x24,0x24,0x23);
    f=new Form{Text="ATLAS",ClientSize=new Size(1440,860),MinimumSize=new Size(420,480),StartPosition=FormStartPosition.CenterScreen,BackColor=fondo,Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath)};
    var p=Leer("ventana.txt","").Split(',');int x,y,an,al;if(p.Length==5&&int.TryParse(p[0],out x)&&int.TryParse(p[1],out y)&&int.TryParse(p[2],out an)&&int.TryParse(p[3],out al)){var r=new Rectangle(x,y,an,al);foreach(var s in Screen.AllScreens)if(Rectangle.Intersect(s.WorkingArea,r).Width>200&&Rectangle.Intersect(s.WorkingArea,r).Height>200){f.StartPosition=FormStartPosition.Manual;f.Bounds=r;break;}if(p[4]=="1")f.WindowState=FormWindowState.Maximized;}
    else{var s=Screen.PrimaryScreen.WorkingArea;if(f.Width>s.Width||f.Height>s.Height)f.WindowState=FormWindowState.Maximized;}
    var texto=new Label{Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,ForeColor=tema=="blanco"?Color.Black:Color.White,Font=new Font("Segoe UI",11),Text="Abriendo ATLAS…"};
    w=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=fondo};f.Controls.Add(texto);f.Controls.Add(w);
    f.HandleCreated+=(s,e)=>Tema(tema);f.FormClosing+=(s,e)=>{var r=f.WindowState==FormWindowState.Normal?f.Bounds:f.RestoreBounds;File.WriteAllText(Dato("ventana.txt"),r.X+","+r.Y+","+r.Width+","+r.Height+","+(f.WindowState==FormWindowState.Maximized?1:0));};
    f.Resize+=(s,e)=>{try{if(w.CoreWebView2!=null)w.CoreWebView2.MemoryUsageTargetLevel=f.WindowState==FormWindowState.Minimized?CoreWebView2MemoryUsageTargetLevel.Low:CoreWebView2MemoryUsageTargetLevel.Normal;}catch{}};
    f.Shown+=async(s,e)=>{var hilo=new Thread(()=>{while(señal.WaitOne())try{f.BeginInvoke((Action)(()=>{if(f.WindowState==FormWindowState.Minimized)f.WindowState=FormWindowState.Normal;f.Activate();SetForegroundWindow(f.Handle);}));}catch{return;}}){IsBackground=true};hilo.Start();
      try{if(File.Exists(Path.Combine(Motor,"datos","apagada"))){texto.Text="ATLAS está apagada. Tus chats siguen guardados.";return;}if(!await Task.Run(()=>Abrir(config))){texto.Text="El motor de ATLAS no abrió. Cierra esta ventana y vuelve a abrirla.";return;}
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Carpeta,"datos"),null);await w.EnsureCoreWebView2Async(env);var c=w.CoreWebView2;var o=c.Settings;
        o.IsZoomControlEnabled=false;o.AreDevToolsEnabled=false;o.AreBrowserAcceleratorKeysEnabled=false;o.IsStatusBarEnabled=false;o.IsPasswordAutosaveEnabled=false;o.IsGeneralAutofillEnabled=false;
        c.NavigationStarting+=(q,n)=>{if(new Uri(n.Uri).GetLeftPart(UriPartial.Authority)!=Origen)n.Cancel=true;};
        c.NewWindowRequested+=(q,n)=>{n.Handled=true;Uri d;if(n.IsUserInitiated&&Uri.TryCreate(n.Uri,UriKind.Absolute,out d)&&(d.Scheme=="https"||d.Scheme=="http"))Process.Start(new ProcessStartInfo(d.AbsoluteUri){UseShellExecute=true});};
        c.PermissionRequested+=(q,n)=>{n.State=n.PermissionKind==CoreWebView2PermissionKind.Microphone&&new Uri(n.Uri).GetLeftPart(UriPartial.Authority)==Origen?CoreWebView2PermissionState.Allow:CoreWebView2PermissionState.Deny;};
        c.DownloadStarting+=(q,n)=>{n.Cancel=true;};
        c.ProcessFailed+=(q,n)=>{if(n.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)c.Reload();};
        c.WebMessageReceived+=(q,n)=>{if(new Uri(n.Source).GetLeftPart(UriPartial.Authority)!=Origen)return;var t=n.TryGetWebMessageAsString();int z;if(t=="tema suave"||t=="tema negro"||t=="tema blanco")Tema(t.Substring(5));else if(t.StartsWith("zoom ")&&int.TryParse(t.Substring(5),out z)&&z>=50&&z<=200)w.ZoomFactor=z/100.0;};
        c.NavigationCompleted+=(q,n)=>{texto.Visible=false;w.Focus();};c.Navigate(Origen+"/");}catch(Exception mal){texto.Text="ATLAS no pudo abrir su ventana: "+mal.Message;}};
    Application.Run(f);}}
}
