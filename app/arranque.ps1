# Hace que ATLAS se abra al entrar a Windows (la ventana abre el motor y el motor abre el tunel). Quitar: .\arranque.ps1 -Quitar
param([switch]$Quitar)
$k='HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
if($Quitar){Remove-ItemProperty $k -Name ATLAS -ErrorAction SilentlyContinue}else{Set-ItemProperty $k -Name ATLAS -Value ('"'+(Join-Path $PSScriptRoot 'ventana\ATLAS.exe')+'"')}
'ATLAS al inicio: '+(Get-ItemProperty $k).ATLAS
