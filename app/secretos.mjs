// Claves guardadas con la protección de Windows (solo se abren con la cuenta de Lior en esta PC). Las guarda guardar-clave.ps1.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
export function leerClave(f) {
  if (!fs.existsSync(f)) return null;
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '$s=ConvertTo-SecureString ([IO.File]::ReadAllText($env:ATLAS_ARCHIVO).Trim());[Net.NetworkCredential]::new("",$s).Password'], { env: { ...process.env, ATLAS_ARCHIVO: f }, encoding: 'utf8', windowsHide: true, timeout: 15000 }).trim() || null;
}
