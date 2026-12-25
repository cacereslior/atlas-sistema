// La mano de Lior en su PC cuando la mira desde el iPhone. Solo obedece al motor, por su tubería: no abre puertos ni guarda nada.
// Entra: una orden por línea. Sale: listo, abierta, bloqueada, fisico (alguien movió el mouse aquí), parar (botón del aviso), alto 0|1|2 (1: ventana protegida; 2: Windows Hello o contraseña), bloqueada permiso (aviso de administrador).
using System; using System.Collections.Generic; using System.Drawing; using System.IO; using System.Runtime.InteropServices; using System.Text; using System.Threading; using System.Windows.Forms;
class Mando : Form {
  static readonly IntPtr MARCA = new IntPtr(0x41544C53); // lo que mueve ATLAS lleva esta marca; lo demás es de quien está en la PC
  [StructLayout(LayoutKind.Sequential)] struct MI { public int dx, dy; public int data; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KI { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct U { [FieldOffset(0)] public MI mi; [FieldOffset(0)] public KI ki; }
  [StructLayout(LayoutKind.Sequential)] struct IN { public uint type; public U u; }
  [StructLayout(LayoutKind.Sequential)] struct RID { public ushort page, usage; public uint flags; public IntPtr h; }
  [StructLayout(LayoutKind.Sequential)] struct PT { public int x, y; }
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, IN[] i, int cb);
  [DllImport("user32.dll")] static extern bool GetCursorPos(out PT p);
  [StructLayout(LayoutKind.Sequential)] struct CI { public int cb, flags; public IntPtr h; public PT p; }
  [DllImport("user32.dll")] static extern bool GetCursorInfo(ref CI c);
  [DllImport("user32.dll")] static extern IntPtr LoadCursor(IntPtr i, int n);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern bool RegisterRawInputDevices(RID[] d, uint n, uint cb);
  [DllImport("user32.dll")] static extern uint GetRawInputData(IntPtr h, uint cmd, byte[] d, ref uint cb, uint hd);
  [DllImport("user32.dll")] static extern IntPtr OpenInputDesktop(uint f, bool i, uint a);
  [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetUserObjectInformation(IntPtr h, int i, StringBuilder s, int n, out int need);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern short VkKeyScan(char c);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint a, bool i, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint f);
  [DllImport("advapi32.dll")] static extern bool OpenProcessToken(IntPtr p, uint a, out IntPtr t);
  [DllImport("advapi32.dll")] static extern bool GetTokenInformation(IntPtr t, int c, out int v, int n, out int r);
  static readonly Dictionary<string, ushort> TECLA = new Dictionary<string, ushort> { {"esc",0x1B},{"tab",9},{"ctrl",0x11},{"alt",0x12},{"win",0x5B},{"mayus",0x10},{"enter",13},{"borrar",8},{"supr",0x2E},{"izq",0x25},{"arriba",0x26},{"der",0x27},{"abajo",0x28},{"inicio",0x24},{"fin",0x23},{"repag",0x21},{"avpag",0x22},{"espacio",0x20},{"impr",0x2C},{"f5",0x74},{"f11",0x7A} };
  static readonly HashSet<ushort> EXT = new HashSet<ushort> { 0x5B,0x2E,0x25,0x26,0x27,0x28,0x24,0x23,0x21,0x22,0x2C };
  readonly HashSet<ushort> teclas = new HashSet<ushort>(); readonly HashSet<char> botones = new HashSet<char>(); readonly object cand = new object();
  Label txt; Panel punto; bool controla, libre = true, primero = true; int alto, tw, ta; double rx, ry; int suma, desde, vida = Environment.TickCount;
  static void Di(string s) { try { Console.Out.WriteLine(s); Console.Out.Flush(); } catch { Environment.Exit(0); } }
  static void Manda(params IN[] l) { SendInput((uint)l.Length, l, Marshal.SizeOf(typeof(IN))); }
  static IN Raton(uint f, int x, int y, int d) { var i = new IN(); i.u.mi.dx = x; i.u.mi.dy = y; i.u.mi.data = d; i.u.mi.flags = f; i.u.mi.extra = MARCA; return i; }
  static IN Tecla(ushort vk, ushort scan, uint f) { var i = new IN(); i.type = 1; i.u.ki.vk = vk; i.u.ki.scan = scan; i.u.ki.flags = f; i.u.ki.extra = MARCA; return i; }
  static void Pon(double x, double y) { int w = GetSystemMetrics(0), a = GetSystemMetrics(1); x = Math.Max(0, Math.Min(w - 1, x)); y = Math.Max(0, Math.Min(a - 1, y)); Manda(Raton(0x8001, (int)Math.Ceiling(x * 65536 / w), (int)Math.Ceiling(y * 65536 / a), 0)); }
  void Boton(char b, bool si) { if (si ? !botones.Add(b) : !botones.Remove(b)) return; Manda(Raton(b == 'r' ? (si ? 8u : 16u) : (si ? 2u : 4u), 0, 0, 0)); }
  void Pulsa(ushort vk, bool si) { if (si) teclas.Add(vk); else teclas.Remove(vk); Manda(Tecla(vk, 0, (si ? 0u : 2u) | (EXT.Contains(vk) ? 1u : 0u))); }
  void Suelta() { foreach (var k in new List<ushort>(teclas)) Pulsa(k, false); foreach (var b in new List<char>(botones)) Boton(b, false); }
  void Escribe(string s) {
    foreach (char c in s) { if (c == '\n') { Pulsa(13, true); Pulsa(13, false); continue; }
      if (teclas.Contains(0x11) || teclas.Contains(0x12) || teclas.Contains(0x5B)) { short k = VkKeyScan(char.ToLowerInvariant(c)); if (k != -1) { Pulsa((ushort)(k & 255), true); Pulsa((ushort)(k & 255), false); continue; } } // con Ctrl, Alt o Win es un atajo
      Manda(Tecla(0, c, 4), Tecla(0, c, 6)); }
  }
  void Orden(string l) {
    var p = l.Split(' '); vida = Environment.TickCount;
    switch (p[0]) {
      case "v": return;
      case "mando": controla = p[1] == "1"; if (!controla) Suelta(); rx = ry = 0; Pinta(); return;
      case "suelta": Suelta(); return;
    }
    if (!controla || !libre) return;
    var ic = System.Globalization.CultureInfo.InvariantCulture; PT c;
    switch (p[0]) {
      case "m": GetCursorPos(out c); rx += double.Parse(p[1], ic); ry += double.Parse(p[2], ic); { int x = (int)rx, y = (int)ry; rx -= x; ry -= y; if (x != 0 || y != 0) Pon(c.x + x, c.y + y); } return;
      case "p": Pon(double.Parse(p[1], ic) * GetSystemMetrics(0), double.Parse(p[2], ic) * GetSystemMetrics(1)); return;
      case "b": Boton(p[1][0], p[2] == "1"); return;
      case "r": { int y = int.Parse(p[1]), x = int.Parse(p[2]); if (y != 0) Manda(Raton(0x800, 0, 0, y)); if (x != 0) Manda(Raton(0x1000, 0, 0, x)); return; }
      case "k": { ushort vk; if (TECLA.TryGetValue(p[1], out vk)) Pulsa(vk, p[2] == "1"); return; }
      case "t": Escribe(Encoding.UTF8.GetString(Convert.FromBase64String(p[1]))); return;
    }
  }
  static bool Libre() { IntPtr d = OpenInputDesktop(0, false, 1); if (d == IntPtr.Zero) return false; int n; var s = new StringBuilder(64); bool si = GetUserObjectInformation(d, 2, s, 128, out n) && s.ToString() == "Default"; CloseDesktop(d); return si; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("advapi32.dll")] static extern bool GetTokenInformation(IntPtr t, int c, byte[] v, int n, out int r);
  // Windows tira en silencio lo que otro programa escribe en una ventana de más nivel. Se mira el nivel de la que está al frente para poder avisar
  static int Nivel(IntPtr p) { IntPtr t; if (!OpenProcessToken(p, 8, out t)) return int.MaxValue; try { var b = new byte[64]; int r; if (!GetTokenInformation(t, 25, b, 64, out r)) return int.MaxValue; int o = IntPtr.Size * 2; return BitConverter.ToInt32(b, o + 8 + 4 * (b[o + 1] - 1)); } finally { CloseHandle(t); } }
  static readonly int MIO = Nivel(System.Diagnostics.Process.GetCurrentProcess().Handle);
  static int Alto() { var h = GetForegroundWindow(); uint pid; GetWindowThreadProcessId(h, out pid); if (pid == 0) return 0; var n = new StringBuilder(128); GetClassName(h, n, 128); if (n.ToString().StartsWith("Credential Dialog")) return 2; IntPtr p = OpenProcess(0x1000, false, pid); if (p == IntPtr.Zero) return 1; try { return Nivel(p) > MIO ? 1 : 0; } finally { CloseHandle(p); } }
  // dónde está la flecha y qué forma tiene: el grabador la dibuja mal en esta tarjeta de video, así que la dibuja el teléfono
  static readonly IntPtr RAYA = LoadCursor(IntPtr.Zero, 32513), MANO = LoadCursor(IntPtr.Zero, 32649); int px = -1, py = -1, pf = -1;
  void Sigue() { if (!libre) return; var i = new CI(); i.cb = Marshal.SizeOf(typeof(CI)); if (!GetCursorInfo(ref i)) return; int f = i.flags != 1 ? 0 : i.h == RAYA ? 2 : i.h == MANO ? 3 : 1; if (i.p.x == px && i.p.y == py && f == pf) return; px = i.p.x; py = i.p.y; pf = f; Di("pos " + px + " " + py + " " + f); }
  void Mira() {
    bool l = Libre(); if (l != libre || primero) { libre = l; primero = false; if (!l) { teclas.Clear(); botones.Clear(); } Di(l ? "abierta" : System.Diagnostics.Process.GetProcessesByName("consent").Length > 0 ? "bloqueada permiso" : "bloqueada"); }
    if (l) { int a = Alto(); if (a != alto) { alto = a; Di("alto " + a); } int w = GetSystemMetrics(0), h = GetSystemMetrics(1); if (w != tw || h != ta) { tw = w; ta = h; Di("listo " + w + " " + h); Location = new Point((w - Width) / 2, Location.Y); } }
    if (Environment.TickCount - vida > 8000) { Suelta(); Environment.Exit(0); } // el motor late cada dos segundos: si calla, se suelta todo
    SetThreadExecutionState(3); // con alguien mirando, la pantalla no se apaga
  }
  void Pinta() { txt.Text = controla ? "Tu iPhone controla esta PC" : "Tu iPhone ve esta pantalla"; punto.BackColor = controla ? Color.FromArgb(138, 180, 248) : Color.FromArgb(111, 211, 154); }
  protected override bool ShowWithoutActivation { get { return true; } }
  protected override CreateParams CreateParams { get { var c = base.CreateParams; c.ExStyle |= 0x08000000 | 0x80 | 8; return c; } } // encima, sin robar el foco ni salir en la barra
  Mando() {
    FormBorderStyle = FormBorderStyle.None; StartPosition = FormStartPosition.Manual; ShowInTaskbar = false; TopMost = true; BackColor = Color.FromArgb(46, 46, 44); AutoScaleMode = AutoScaleMode.None; Text = "ATLAS: tu iPhone ve esta pantalla";
    float k; using (var g = CreateGraphics()) k = g.DpiX / 96f; Func<double, int> e = n => (int)(n * k); ClientSize = new Size(e(390), e(40)); var z = Screen.PrimaryScreen.Bounds; Location = new Point(z.Left + (z.Width - Width) / 2, z.Top + e(6));
    punto = new Panel { Bounds = new Rectangle(e(14), e(16), e(8), e(8)) }; txt = new Label { Bounds = new Rectangle(e(30), 0, e(200), e(40)), ForeColor = Color.FromArgb(250, 249, 245), Font = new Font("Segoe UI", 9.5f), TextAlign = ContentAlignment.MiddleLeft };
    var b = new Button { Text = "Dejar de compartir", Bounds = new Rectangle(e(236), e(5), e(148), e(30)), FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(250, 249, 245), ForeColor = Color.FromArgb(30, 30, 29), Font = new Font("Segoe UI", 9f, FontStyle.Bold), TabStop = false }; b.FlatAppearance.BorderSize = 0; b.Click += delegate { Di("parar"); };
    Controls.Add(punto); Controls.Add(txt); Controls.Add(b); Pinta();
    var r = new System.Windows.Forms.Timer { Interval = 700 }; r.Tick += delegate { Mira(); }; r.Start(); var s = new System.Windows.Forms.Timer { Interval = 30 }; s.Tick += delegate { Sigue(); }; s.Start();
  }
  protected override void OnShown(EventArgs e) {
    base.OnShown(e); RegisterRawInputDevices(new[] { new RID { page = 1, usage = 2, flags = 0x100, h = Handle } }, 1, (uint)Marshal.SizeOf(typeof(RID))); Manda(Raton(1, 0, 0, 0)); Mira();
    var t = new Thread(() => { string l; var s = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)); while ((l = s.ReadLine()) != null) { var o = l; try { BeginInvoke((Action)(() => { try { Orden(o); } catch { } })); } catch { return; } } try { Invoke((Action)Suelta); } catch { } Environment.Exit(0); }); t.IsBackground = true; t.Start();
  }
  protected override void WndProc(ref Message m) {
    if (m.Msg == 0xFF && controla) { // mover el mouse de la PC le quita el control al teléfono al momento
      uint n = 0, c = (uint)(8 + 2 * IntPtr.Size); GetRawInputData(m.LParam, 0x10000003, null, ref n, c); var d = new byte[n]; if (n >= c + 24 && GetRawInputData(m.LParam, 0x10000003, d, ref n, c) == n) { int o = (int)c; uint ex = BitConverter.ToUInt32(d, o + 20); if (ex != (uint)MARCA.ToInt64()) { int dx = BitConverter.ToInt32(d, o + 12), dy = BitConverter.ToInt32(d, o + 16); ushort bt = BitConverter.ToUInt16(d, o + 4); int a = Environment.TickCount; if (a - desde > 500) { desde = a; suma = 0; } suma += Math.Abs(dx) + Math.Abs(dy) + (bt != 0 ? 99 : 0); if (suma > 12) { suma = 0; controla = false; Suelta(); Pinta(); Di("fisico"); } } } }
    base.WndProc(ref m);
  }
  [STAThread] static void Main() { try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { } Application.EnableVisualStyles(); Application.Run(new Mando()); }
}
