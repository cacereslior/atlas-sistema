# ATLAS: misiones y verificador

Un solo programa, `atlas.mjs`, con Node 22 y sin paquetes externos. Guarda cada orden de Lior como una misión con condiciones comprobables y no deja cerrarla hasta que todas pasan.

| Pieza | Dónde |
| --- | --- |
| Programa | `Sistema/atlas.mjs` |
| Conexión con Claude Code | `Sistema/instalar.mjs` escribe hooks y permisos en `.claude/settings.json` y guarda antes una copia con fecha |
| Misiones | `Misiones/<id>/`: `mision.json`, `eventos.jsonl`, `evidencia/`, `diseno/`. Fuera de Git |
| Proyectos | `Proyectos/<nombre>/`, cada uno con su propio Git |

## Uso
- Ver cómo va: `node atlas.mjs estado`
- Pruebas, sin IA ni cuota: `node pruebas/pruebas.mjs`
- Instalar o reinstalar: `node instalar.mjs`
- Iniciar en modo automático: `claude --permission-mode auto --remote-control` desde `C:\ATLAS`. Claude Code no acepta el modo automático desde la configuración del proyecto.

## Cómo reconoce un "no"
Cada acción deja una señal al pedir permiso y otra al ejecutarse. Al final de cada grupo de acciones, si una pidió permiso y no se ejecutó, cuenta como un "no": la misión pasa a `esperando_lior` y se corta el turno. También cuenta si la negativa interrumpe el turno. Un comando que falla, o que frena el clasificador del modo automático, no cuenta. Los mensajes automáticos no quitan la espera.

## Límites conocidos
- Protege contra errores, no contra alguien con mala intención: un comando de terminal muy rebuscado podría tocar los archivos de estado. Si pasa, el programa lo detecta y se niega a seguir.
- Las reglas de permiso comparan el texto del comando y no lo cubren todo.
- El verificador ejecuta la comprobación, pero no juzga si es buena. Por eso Lior ve las condiciones antes de empezar.
- Antes de borrar con `rm -r`, `Remove-Item` y similares pregunta siempre, salvo si todo queda dentro de la carpeta temporal de la conversación. Un programa propio que borre archivos por dentro no pasa por esta pregunta.
- Los comandos de las comprobaciones corren con `cmd.exe`.

## Deshacer
Repón la copia más reciente de `.claude/settings.json.<fecha>.copia`. No se borra ninguna misión.
