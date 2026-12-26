# Convierte un documento de Word, PowerPoint o PDF en una imagen por hoja, para verlo en el iPhone. Solo lee: el archivo no cambia, las macros no corren y Word no se ve.
param([Parameter(Mandatory)][string]$Entrada, [Parameter(Mandatory)][string]$Salida, [int]$Ancho = 1240, [int]$Tope = 40)
$ErrorActionPreference = 'Stop'; New-Item -ItemType Directory -Force $Salida | Out-Null
$ext = [IO.Path]::GetExtension($Entrada).ToLower(); $copia = Join-Path $Salida ('original' + $ext); Copy-Item -LiteralPath $Entrada $copia; Unblock-File -LiteralPath $copia; $pdf = Join-Path $Salida 'hojas.pdf'
if ($ext -eq '.pdf') { $pdf = $copia }
elseif ($ext -eq '.docx') {
  $habia = @(Get-Process WINWORD -ErrorAction SilentlyContinue | ForEach-Object Id); $w = New-Object -ComObject Word.Application
  Get-Process WINWORD | Where-Object { $habia -notcontains $_.Id } | ForEach-Object { [IO.File]::WriteAllText((Join-Path $Salida 'word.pid'), [string]$_.Id) } # si se traba, ATLAS cierra ese Word y nunca el de Lior
  try { $w.Visible = $false; $w.DisplayAlerts = 0; $w.AutomationSecurity = 3; $w.Options.UpdateLinksAtOpen = $false
    $d = $w.Documents.Open($copia, $false, $true, $false, 'x')
    $d.ExportAsFixedFormat([string]$pdf, 17); $d.Close([ref]0) } finally { $w.Quit([ref]0); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($w) }
} elseif ($ext -eq '.pptx') {
  $p = New-Object -ComObject PowerPoint.Application
  try { $p.AutomationSecurity = 3; $p.DisplayAlerts = 1; $d = $p.Presentations.Open($copia, -1, 0, 0); $d.SaveAs([string]$pdf, 32); $d.Close() } finally { if ($p.Presentations.Count -eq 0) { $p.Quit() }; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($p) }
} else { throw 'Ese tipo no se convierte.' }
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]; [void][Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]; [void][Windows.Data.Pdf.PdfPageRenderOptions, Windows.Data.Pdf, ContentType = WindowsRuntime]; [void][Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$M = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$conDato = $M | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1; $sinDato = $M | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function Wait-Dato($op, $tipo) { $t = $conDato.MakeGenericMethod($tipo).Invoke($null, @($op)); $t.Wait(); $t.Result }
$f = Wait-Dato ([Windows.Storage.StorageFile]::GetFileFromPathAsync($pdf)) ([Windows.Storage.StorageFile]); $doc = Wait-Dato ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($f)) ([Windows.Data.Pdf.PdfDocument])
$n = [Math]::Min($doc.PageCount, $Tope)
for ($i = 0; $i -lt $n; $i++) { $h = $doc.GetPage($i); $s = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream; $o = New-Object Windows.Data.Pdf.PdfPageRenderOptions; $o.DestinationWidth = $Ancho
  ($sinDato.Invoke($null, @($h.RenderToStreamAsync($s, $o)))).Wait(); $e = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($s.GetInputStreamAt(0)); $g = [IO.File]::Create((Join-Path $Salida "$($i + 1).png")); $e.CopyTo($g); $g.Close(); $e.Dispose(); $s.Dispose(); $h.Dispose() }
"TOTAL $($doc.PageCount)"
