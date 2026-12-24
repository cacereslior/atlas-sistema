# Captura la ventana de ATLAS y suma la memoria de lo que abrió
param($salida="$PSScriptRoot\..\capturas\ventana.png")
$p=Get-Process ATLAS -ErrorAction Stop|select -First 1
Add-Type -AssemblyName System.Drawing;Add-Type 'using System;using System.Runtime.InteropServices;public class W{[DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr d,uint f);[DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,out R r);public struct R{public int a,b,c,d;}}'
$r=New-Object W+R;[void][W]::GetWindowRect($p.MainWindowHandle,[ref]$r);$b=New-Object Drawing.Bitmap ($r.c-$r.a),($r.d-$r.b);$g=[Drawing.Graphics]::FromImage($b);$h=$g.GetHdc();[void][W]::PrintWindow($p.MainWindowHandle,$h,2);$g.ReleaseHdc($h);$b.Save($salida)
$t=Get-CimInstance Win32_Process;$id=@($p.Id);$id+=@($t|?{$_.CommandLine -like '*app\motor.mjs*' -or $_.CommandLine -like '*app\ventana\datos*'}).ProcessId;do{$n=$id.Count;$id=@($id+($t|?{$id -contains $_.ParentProcessId}).ProcessId|sort -Unique)}while($id.Count -gt $n)
"{0:n0} MB en {1} procesos; libre {2:n2} GB" -f (($t|?{$id -contains $_.ProcessId}|measure PrivatePageCount -Sum).Sum/1MB),$id.Count,((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB)
