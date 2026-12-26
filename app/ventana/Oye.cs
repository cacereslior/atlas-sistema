// «Oye Atlas»: escucha la frase dentro de la PC, con el reconocedor que ya trae Windows. El sonido no sale de aquí hasta que oye la frase.
// Solo habla con el motor, por su tubería. Entra: una orden por línea. Sale: listo, micro (no hay micrófono), despierta, voz <wav>, foto <x> <y> <jpg>, cancela, abre.
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Drawing2D; using System.Drawing.Imaging; using System.Globalization; using System.IO; using System.Runtime.InteropServices; using System.Speech.Recognition; using System.Text; using System.Threading; using System.Windows.Forms;
class Capa : Form { // siempre encima, sin quitarle el foco a lo que Lior esté usando
  bool pasa; public Capa(bool pasa) { this.pasa = pasa; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true; StartPosition = FormStartPosition.Manual; DoubleBuffered = true; }
  protected override bool ShowWithoutActivation { get { return true; } }
  protected override CreateParams CreateParams { get { var c = base.CreateParams; c.ExStyle |= 0x08000000 | 0x80 | 0x8; if (pasa) c.ExStyle |= 0x20 | 0x80000; return c; } }
}
class Oye : Capa {
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern IntPtr OpenInputDesktop(uint f, bool i, uint a);
  [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetUserObjectInformation(IntPtr h, int i, StringBuilder s, int n, out int need);
  static readonly object cerrojo = new object(); static void Di(string l) { lock (cerrojo) { var b = Encoding.ASCII.GetBytes(l + "\n"); var o = Console.OpenStandardOutput(); o.Write(b, 0, b.Length); o.Flush(); } }
  const double MINIMA = .55; SpeechRecognitionEngine r; Grammar llama, libre; string archivo; bool calla; int modo; string texto = ""; int paso; DateTime hasta = DateTime.MaxValue; byte[] foto; Point raton;
  readonly System.Windows.Forms.Timer t = new System.Windows.Forms.Timer { Interval = 60 }; float dpi = 1; readonly List<Form> aros = new List<Form>(); readonly bool quieto = !SystemInformation.IsMenuAnimationEnabled;
  Oye(string a) : base(false) { archivo = a; BackColor = Color.FromArgb(0x24, 0x24, 0x23); Size = new Size(1, 1); Location = new Point(-9999, -9999); using (var g = CreateGraphics()) dpi = g.DpiX / 96f; t.Tick += (s, e) => { paso++; if (DateTime.Now > hasta) Esconde(true); else if (!quieto || paso % 8 == 0) Invalidate(); }; Click += (s, e) => { Di("abre"); Esconde(false); }; Cursor = Cursors.Hand; }
  static bool Libre() { var h = OpenInputDesktop(0, false, 1); if (h == IntPtr.Zero) return false; var s = new StringBuilder(64); int n; var bien = GetUserObjectInformation(h, 2, s, 128, out n) && s.ToString() == "Default"; CloseDesktop(h); return bien; }
  void Arma() {
    r = new SpeechRecognitionEngine(new CultureInfo("es-ES")); r.EndSilenceTimeout = TimeSpan.FromSeconds(1.1); r.EndSilenceTimeoutAmbiguous = TimeSpan.FromSeconds(1.3); r.BabbleTimeout = TimeSpan.Zero; r.InitialSilenceTimeout = TimeSpan.Zero;
    var b = new GrammarBuilder { Culture = r.RecognizerInfo.Culture }; b.Append(new Choices("oye atlas", "oye, atlas")); var c = new GrammarBuilder { Culture = b.Culture }; c.AppendDictation(); b.Append(c, 0, 1); llama = new Grammar(b) { Name = "llama" }; r.LoadGrammar(llama);
    var o = new GrammarBuilder { Culture = b.Culture }; o.Append(new Choices("oye", "atlas", "oye hasta", "oye alas", "oye martes", "hoy hablas", "oye altas", "hoy atrás", "voy a clase", "oye", "hola", "sí", "no", "bueno")); r.LoadGrammar(new Grammar(o) { Name = "ruido" }); r.LoadGrammar(new DictationGrammar { Name = "otra", Weight = .5f }); // lo que no es la frase cae aquí y se olvida
    libre = new DictationGrammar { Name = "libre", Enabled = false }; r.LoadGrammar(libre);
    r.SpeechRecognized += (s, e) => Oido(e.Result, true); r.SpeechRecognitionRejected += (s, e) => Oido(e.Result, false);
    if (archivo != null) { r.SetInputToWaveFile(archivo); r.RecognizeCompleted += (s, e) => Di("finarchivo"); } else r.SetInputToDefaultAudioDevice();
    r.RecognizeAsync(RecognizeMode.Multiple); Di("listo");
  }
  void Oido(RecognitionResult x, bool bien) {
    if (calla || x == null) return;
    if (modo == 0) {
      if (!bien || x.Grammar == null || x.Grammar.Name != "llama" || x.Words.Count < 2) return; double c = (x.Words[0].Confidence + x.Words[1].Confidence) / 2; if (c < MINIMA || x.Words[1].Confidence < MINIMA - .05 || archivo == null && !Libre()) return;
      Di("despierta " + c.ToString("0.00", CultureInfo.InvariantCulture)); BeginInvoke((Action)(() => { Foto(); Muestra(1, "", 9); }));
      if (x.Words.Count > 2 && x.Audio != null) Voz(x.Audio, true); else { modo = 1; libre.Enabled = true; llama.Enabled = false; }
    } else if (modo == 1 && x.Audio != null && x.Audio.Duration.TotalMilliseconds > 350) Voz(x.Audio, false);
  }
  void Voz(RecognizedAudio a, bool seguido) { Espera(); using (var m = new MemoryStream()) { a.WriteToWaveStream(m); Di("voz " + (seguido ? "1 " : "0 ") + Convert.ToBase64String(m.ToArray())); } BeginInvoke((Action)(() => Muestra(2, "", 45))); }
  void Espera() { modo = 0; libre.Enabled = false; llama.Enabled = true; }
  void Foto() { try { foto = null; var s = Screen.PrimaryScreen.Bounds; raton = Cursor.Position; using (var b = new Bitmap(s.Width, s.Height)) using (var g = Graphics.FromImage(b)) using (var m = new MemoryStream()) { g.CopyFromScreen(s.Location, Point.Empty, s.Size); b.Save(m, ImageFormat.Jpeg); foto = m.ToArray(); } raton = new Point(raton.X - s.X, raton.Y - s.Y); } catch { } }
  // 1 escucha, 2 piensa, 3 trabaja, 4 dice algo
  void Muestra(int q, string que, double seg) {
    estado = q; texto = que ?? ""; hasta = DateTime.Now.AddSeconds(seg); var s = Screen.PrimaryScreen.WorkingArea; int w = (int)(74 * dpi), h = (int)(38 * dpi);
    if (texto != "") using (var g = CreateGraphics()) { var z = g.MeasureString(texto, Letra(), (int)(400 * dpi)); w = (int)Math.Ceiling(z.Width + 36 * dpi); h = (int)Math.Ceiling(z.Height + 24 * dpi); }
    Bounds = new Rectangle(s.X + (s.Width - w) / 2, s.Bottom - h - (int)(20 * dpi), w, h); using (var p = Redondo(new RectangleF(0, 0, w, h), 16 * dpi)) Region = new Region(p); if (!Visible) Visible = true; t.Start(); Invalidate();
  }
  int estado; Font letra; Font Letra() { return letra ?? (letra = new Font("Segoe UI", 14 * dpi, FontStyle.Regular, GraphicsUnit.Pixel)); }
  void Esconde(bool solo) { t.Stop(); hasta = DateTime.MaxValue; if (solo && estado == 1) { Di("cancela"); Espera(); } estado = 0; Visible = false; foto = null; }
  static GraphicsPath Redondo(RectangleF q, float a) { var p = new GraphicsPath(); a *= 2; p.AddArc(q.X, q.Y, a, a, 180, 90); p.AddArc(q.Right - a, q.Y, a, a, 270, 90); p.AddArc(q.Right - a, q.Bottom - a, a, a, 0, 90); p.AddArc(q.X, q.Bottom - a, a, a, 90, 90); p.CloseFigure(); return p; }
  protected override void OnPaint(PaintEventArgs e) {
    var g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias; using (var l = new Pen(Color.FromArgb(0x4A, 0x4A, 0x47), dpi)) using (var p = Redondo(new RectangleF(dpi / 2, dpi / 2, Width - dpi, Height - dpi), 16 * dpi)) g.DrawPath(l, p);
    if (texto != "") { g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit; using (var b = new SolidBrush(Color.FromArgb(0xFA, 0xF9, 0xF5))) g.DrawString(texto, Letra(), b, new RectangleF(18 * dpi, 12 * dpi, Width - 32 * dpi, Height - 20 * dpi)); return; }
    var c = estado == 1 ? Color.FromArgb(0x8A, 0xB4, 0xF8) : Color.FromArgb(0xFA, 0xF9, 0xF5); for (int i = 0; i < 3; i++) { double k = quieto ? .7 : (Math.Sin(paso * (estado == 1 ? .28 : .16) - i * .9) + 1) / 2; float d = (float)(6 + 2.5 * k) * dpi; using (var b = new SolidBrush(Color.FromArgb((int)(110 + 145 * k), c))) g.FillEllipse(b, Width / 2f + (i - 1) * 15 * dpi - d / 2, Height / 2f - d / 2, d, d); }
  }
  void Aro(double x, double y, double w, double h, string nota) {
    QuitaAros(); var s = Screen.PrimaryScreen.Bounds; int m = (int)(10 * dpi), nh = nota == "" ? 0 : (int)(34 * dpi); var z = new Rectangle((int)(s.X + x * s.Width) - m, (int)(s.Y + y * s.Height) - m, (int)(w * s.Width) + 2 * m, (int)(h * s.Height) + 2 * m); bool abajo = z.Bottom + nh < s.Bottom; int an = z.Width; if (nota != "") using (var g = CreateGraphics()) an = Math.Max(an, (int)g.MeasureString(nota, Letra()).Width + (int)(30 * dpi));
    var f = new Capa(true) { BackColor = Color.FromArgb(1, 2, 3), TransparencyKey = Color.FromArgb(1, 2, 3), Bounds = new Rectangle(Math.Min(z.X, s.Right - an), abajo ? z.Y : z.Y - nh, an, z.Height + nh) }; int dx = z.X - f.Left, dy = z.Y - f.Top;
    f.Paint += (q, e) => { var g = e.Graphics; using (var p = new Pen(Color.FromArgb(0x8A, 0xB4, 0xF8), 4 * dpi)) g.DrawRectangle(p, dx + 3 * dpi, dy + 3 * dpi, z.Width - 6 * dpi, z.Height - 6 * dpi); if (nota != "") { float ny = abajo ? z.Height + 4 * dpi : 0; var an2 = g.MeasureString(nota, Letra()).Width + 20 * dpi; using (var b = new SolidBrush(Color.FromArgb(0x24, 0x24, 0x23))) g.FillRectangle(b, 0, ny, an2, 28 * dpi); using (var b = new SolidBrush(Color.FromArgb(0xFA, 0xF9, 0xF5))) g.DrawString(nota, Letra(), b, 10 * dpi, ny + 4 * dpi); } };
    aros.Add(f); f.Show(); var v = new System.Windows.Forms.Timer { Interval = 9000 }; v.Tick += (q, e) => { v.Dispose(); QuitaAros(); }; v.Start();
  }
  void QuitaAros() { foreach (var f in aros) f.Close(); aros.Clear(); }
  static string T(string s) { return Encoding.UTF8.GetString(Convert.FromBase64String(s)); }
  void Orden(string l) {
    var a = l.Split(' '); var n = CultureInfo.InvariantCulture;
    if (a[0] == "trabaja") Muestra(3, "", 600); else if (a[0] == "dice" && a.Length > 1) Muestra(4, T(a[1]), Math.Min(14, 4 + T(a[1]).Length / 18.0)); else if (a[0] == "esconde") Esconde(false); else if (a[0] == "calla") { calla = a[1] == "1"; if (calla && estado == 1) Esconde(true); }
    else if (a[0] == "foto") { Di(foto == null ? "foto" : "foto " + raton.X + " " + raton.Y + " " + Convert.ToBase64String(foto)); foto = null; }
    else if (a[0] == "aro" && a.Length > 4) Aro(double.Parse(a[1], n), double.Parse(a[2], n), double.Parse(a[3], n), double.Parse(a[4], n), a.Length > 5 ? T(a[5]) : "");
  }
  protected override void OnHandleCreated(EventArgs e) {
    base.OnHandleCreated(e); if (r != null) return; new Thread(() => { var d = new StreamReader(Console.OpenStandardInput(), Encoding.ASCII); string l; while ((l = d.ReadLine()) != null) { var x = l; try { BeginInvoke((Action)(() => { try { Orden(x); } catch { } })); } catch { } } Environment.Exit(0); }) { IsBackground = true }.Start(); // si el motor se cierra, esto también
    try { Arma(); } catch (Exception m) { Di("micro " + m.GetType().Name); Environment.Exit(3); }
  }
  protected override void SetVisibleCore(bool v) { if (!IsHandleCreated) { CreateHandle(); v = false; } base.SetVisibleCore(v); }
  [STAThread] static void Main(string[] a) { SetProcessDpiAwarenessContext(new IntPtr(-4)); Application.EnableVisualStyles(); Application.Run(new Oye(a.Length > 1 && a[0] == "archivo" ? a[1] : null)); }
}
