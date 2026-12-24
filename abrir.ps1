# Abre ATLAS con control remoto y modo automatico. Uso: powershell -File abrir.ps1 [-Reanudar <id>] [-Codigo <mensaje en base64>]
param([string]$Nombre = 'ATLAS', [string]$Reanudar = '', [string]$Codigo = '')
Get-ChildItem env: | Where-Object { $_.Name -match '^(CLAUDE|ANTHROPIC)' } | ForEach-Object { Remove-Item "env:$($_.Name)" }
Set-Location (Split-Path $PSScriptRoot -Parent)
$a = @('--permission-mode', 'auto', '--remote-control', $Nombre)
if ($Reanudar) { $a = @('--resume', $Reanudar) + $a }
if ($Codigo) { $a += ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Codigo)) -replace '"', "'") }
claude @a
