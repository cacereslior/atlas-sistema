# Abre ATLAS con control remoto y modo automatico. Uso: powershell -File abrir.ps1 [-Reanudar <id>]
param([string]$Nombre = 'ATLAS', [string]$Reanudar = '')
Get-ChildItem env: | Where-Object { $_.Name -match '^(CLAUDE|ANTHROPIC)' } | ForEach-Object { Remove-Item "env:$($_.Name)" }
Set-Location 'C:\ATLAS'
if ($Reanudar) { claude --resume $Reanudar --permission-mode auto --remote-control $Nombre }
else { claude --permission-mode auto --remote-control $Nombre }
