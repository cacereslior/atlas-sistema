# Ventana para que Lior guarde las dos claves de Cloudflare. No se ven, no salen de la PC y quedan protegidas por Windows en datos, fuera de Git.
param([string]$Datos = "$PSScriptRoot\datos")
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()
$f = New-Object Windows.Forms.Form -Property @{ Text='Claves de ATLAS'; ClientSize='560,392'; StartPosition='CenterScreen'; FormBorderStyle='FixedDialog'; MaximizeBox=$false; TopMost=$true; BackColor='#252523'; ForeColor='#FAF9F5'; Font=(New-Object Drawing.Font 'Segoe UI', 10.5) }
function Add-Fila($y, $cual, $titulo, $ayuda, $regla) {
  $archivo = Join-Path $Datos "$cual.clave"
  $f.Controls.Add((New-Object Windows.Forms.Label -Property @{ Text=$titulo; Location="24,$y"; Size='510,26'; Font=(New-Object Drawing.Font 'Segoe UI Semibold', 12) }))
  $f.Controls.Add((New-Object Windows.Forms.Label -Property @{ Text=$ayuda; Location="24,$($y+28)"; Size='510,24'; ForeColor='#B8B6AD' }))
  $t = New-Object Windows.Forms.TextBox -Property @{ Location="26,$($y+60)"; Size='380,30'; UseSystemPasswordChar=$true; BackColor='#30302E'; ForeColor='#FAF9F5'; BorderStyle='FixedSingle' }
  $b = New-Object Windows.Forms.Button -Property @{ Text='Guardar'; Location="418,$($y+57)"; Size='116,34'; BackColor='#FAF9F5'; ForeColor='#1E1E1D'; FlatStyle='Flat' }
  $e = New-Object Windows.Forms.Label -Property @{ Location="24,$($y+97)"; Size='510,24'; ForeColor='#6FCF97'; Text=$(if (Test-Path $archivo) { 'Ya hay una guardada.' } else { '' }) }
  $b.Add_Click({ $m = [regex]::Match($t.Text, $regla)
    if (-not $m.Success) { $e.ForeColor='#FF8A80'; $e.Text='No reconozco esa clave. Copiala otra vez.'; return }
    [IO.File]::WriteAllText($archivo, (ConvertFrom-SecureString (ConvertTo-SecureString $m.Value -AsPlainText -Force)))
    $t.Clear(); try { [Windows.Forms.Clipboard]::Clear() } catch {}; $e.ForeColor='#6FCF97'; $e.Text='Guardada y protegida.' }.GetNewClosure())
  $f.Controls.AddRange(@($t, $b, $e))
}
Add-Fila 20 'voz' '1. Clave de la voz' 'En Cloudflare: Copy API Token. Pegala aqui con Ctrl y V.' '[A-Za-z0-9_-]{36,}'
Add-Fila 164 'tunel' '2. Clave del tunel' 'En Cloudflare: copia la orden de Windows completa y pegala aqui.' 'eyJ[A-Za-z0-9+/=_-]{60,}'
$f.Controls.Add((New-Object Windows.Forms.Label -Property @{ Text='Las claves no se muestran ni se envian por el chat. Cierra esta ventana cuando las dos digan Guardada.'; Location='24,322'; Size='510,50'; ForeColor='#B8B6AD' }))
[void]$f.ShowDialog()
