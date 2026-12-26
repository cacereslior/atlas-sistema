// Abre el Claude Code oficial, sin modificar, con la sesión guardada de la PC. No lee credenciales.
import { spawn, spawnSync } from 'node:child_process';
import readline from 'node:readline';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';

export function abrirClaude({ cwd, sesion, reanudar, modelo, modo, ajustes, sistema, archivo, programa = ['claude'], permitir = [], negar = [], entorno = {}, extra = [], registro, alMensaje, alSalir }) {
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC)/i.test(k))), CLAUDE_CODE_AUTO_COMPACT_WINDOW: '150000', ...entorno }; // resume antes las conversaciones largas: releer 300 mil palabras en cada paso se comía la cuota
  const gh = [`${process.env.ProgramFiles}/GitHub CLI`, `${process.env.LOCALAPPDATA}/Programs/GitHub CLI`].find((d) => fs.existsSync(d + '/gh.exe')), pk = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'Path'; if (gh && !String(env[pk]).includes('GitHub CLI')) env[pk] = `${env[pk]};${gh.replace(/\//g, '\\')}`; // recién instalada, Windows aún no se la enseña a los programas abiertos
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--replay-user-messages',
    '--permission-prompt-tool', 'stdio', '--permission-mode', modo, '--settings', JSON.stringify(ajustes), ...(archivo ? ['--append-system-prompt-file', archivo] : ['--append-system-prompt', sistema]), '--system-prompt-snapshot', 'off', // sin esto, al reanudar seguiría con las reglas del primer día
    ...(reanudar ? ['--resume', sesion] : ['--session-id', sesion]), ...(modelo ? ['--model', modelo] : []), ...extra,
    ...(permitir.length ? ['--allowedTools', ...permitir] : []), ...(negar.length ? ['--disallowedTools', ...negar] : [])];
  const p = spawn(programa[0], [...programa.slice(1), ...args], { cwd, env, windowsHide: true });
  const log = registro && fs.createWriteStream(registro, { flags: 'a' });
  let error = '';
  p.stderr.on('data', (d) => { error = (error + d).slice(-2000); });
  p.stdin.on('error', () => {});
  readline.createInterface({ input: p.stdout }).on('line', (l) => { let m; try { m = JSON.parse(l); } catch { return; } if (log && m.type !== 'stream_event') log.write(l.slice(0, 4000) + '\n'); alMensaje(m); });
  p.on('error', (e) => { error = String(e); });
  p.on('close', (codigo) => { log?.end(); alSalir(codigo, error); });
  const escribir = (o) => { if (p.exitCode === null && p.stdin.writable) p.stdin.write(JSON.stringify(o) + '\n'); };
  return {
    pid: p.pid, escribir,
    // humano solo es true si el motor comprobó antes el aparato y la sesión de Lior
    enviar: (uuid, texto, { prioridad = 'next', humano = false } = {}) => escribir({ type: 'user', uuid, message: { role: 'user', content: texto }, parent_tool_use_id: null, priority: prioridad, ...(humano && { origin: { kind: 'human' } }) }),
    parar: () => escribir({ type: 'control_request', request_id: randomUUID(), request: { subtype: 'interrupt', cancel_queued: true } }),
    responder: (request_id, response) => escribir({ type: 'control_response', response: { subtype: 'success', request_id, response } }),
    cerrar: () => p.stdin.end(),
    matar: () => spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true }),
  };
}
