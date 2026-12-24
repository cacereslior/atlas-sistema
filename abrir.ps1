# Abre ATLAS con control remoto y modo automatico. Uso: powershell -File abrir.ps1 [-Reanudar <id>]
param([string]$Nombre = 'ATLAS', [string]$Reanudar = '')
Get-ChildItem env: | Where-Object { $_.Name -match '^(CLAUDE|ANTHROPIC)' } | ForEach-Object { Remove-Item "env:$($_.Name)" }
Set-Location (Split-Path $PSScriptRoot -Parent)
$a = @('--permission-mode', 'auto', '--remote-control', $Nombre)
if ($Reanudar) { $a = @('--resume', $Reanudar) + $a }
claude @a
