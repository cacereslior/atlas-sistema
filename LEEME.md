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
- Crear la tarea del vigilante: `node instalar.mjs --vigilante`
- Vigilante: `node atlas.mjs vigilante estado|registro|activar|apagar`
- Iniciar en modo automático: `claude --permission-mode auto --remote-control` desde `C:\ATLAS`. Claude Code no acepta el modo automático desde la configuración del proyecto.

## Quién es Lior
Un mensaje cuenta como suyo solo si Claude Code lo marca así en la transcripción, fuera del texto (`autoria.mjs`). No cuentan los mensajes de otras conversaciones, los de un programa, los del vigilante ni un texto que ya venía puesto al abrir la terminal. Sin marca reconocida, la misión sigue esperando. La copia de un mensaje de Lior que adjunta el servidor sirve para empezar o aprobar, pero no quita una espera.

## Permisos en una frase
`delicado.mjs` escribe la pregunta a partir de la acción real: qué se borra, a quién se escribe o qué se publica. Una acción delicada va sola en su comando. Si no puede explicarse, se rechaza.

## Copias antes de reemplazar
Antes de cambiar un archivo que Git no tiene guardado en esa versión, `copias.mjs` deja una copia en `C:\ATLAS\Copias` durante 30 días. Cubre Write, Edit, `>`, `tee`, `sed -i`, `perl -i`, `cp`, `mv`, `curl -o`, `Set-Content`, `Out-File`, `Move-Item` y `Copy-Item`, si se sabe qué archivo tocan. Pregunta en vez de copiar si el archivo parece tener claves, pesa más de 200 MB, falla la copia o no queda espacio (2 GB en total, o menos de 5 GB libres en el disco). Avisa al 80 %. Nunca borra copias de menos de 30 días. Ver las copias: `node atlas.mjs copias [texto]`.

No cubre los programas que cambian o borran archivos por dentro (`node limpiar.js`, `npm run`), ni comandos con rutas que no se pueden saber de antemano.

## Vigilante y cuota
`vigilante.mjs` corre cada minuto como tarea de Windows, sin IA y sin ventana. Si la conversación de una misión se cerró, le escribe al mismo hilo por la nube un mensaje automático para que siga, sin abrir nada en la pantalla (si no era un hilo, abre una ventana minimizada); al tercer intento sin avance la bloquea. Nunca reanuda una misión cancelada ni una pausa de Lior. No toca las conversaciones que abrió la app de Claude. Lee la cuota con `/usage`, que no gasta. Al 94 % la misión hace su último guardado, se pausa y continúa sola tras el reinicio. Registro: `Misiones/vigilante.log`.

Lo que llega tras más de 30 minutos sin conexión se confirma antes de hacerse. Cancelar o detener se obedece enseguida.

## Cómo reconoce un "no"
Cada acción deja una señal al pedir permiso y otra al ejecutarse. Al final de cada grupo de acciones, si una pidió permiso y no se ejecutó, cuenta como un "no": la misión pasa a `esperando_lior` y se corta el turno. También cuenta si la negativa interrumpe el turno. Un comando que falla, o que frena el clasificador del modo automático, no cuenta. Los mensajes automáticos no quitan la espera.

## Límites conocidos
- Protege contra errores, no contra alguien con mala intención: un comando de terminal muy rebuscado podría tocar los archivos de estado. Si pasa, el programa lo detecta y se niega a seguir.
- Las reglas de permiso comparan el texto del comando y no lo cubren todo.
- El verificador ejecuta la comprobación, pero no juzga si es buena. Por eso Lior ve las condiciones antes de empezar.
- Antes de borrar con `rm -r`, `Remove-Item` y similares pregunta siempre, salvo si todo queda dentro de la carpeta temporal de la conversación. Un programa propio que borre archivos por dentro no pasa por esta pregunta.
- Un programa que escriba con el teclado de la PC no se distingue de Lior.
- El vigilante funciona con la sesión de Windows abierta: tras un reinicio hay que entrar con la clave.
- Los comandos de las comprobaciones corren con `cmd.exe`.

## Deshacer
Repón la copia más reciente de `.claude/settings.json.<fecha>.copia`. No se borra ninguna misión. Para volver a la etapa 2: `node atlas.mjs vigilante apagar`, `git checkout etapa-2` y la copia de ajustes.

## Aplicación (etapa 4)

El código está en `app/`. Está unida a `C:\ATLAS` y a Gmail desde el 24-dic-2026; se ejecuta desde `C:\ATLAS-PRUEBA\etapa4\app`, no desde esta copia. La tabla de pruebas es `app/TABLA-PRUEBAS.md`. Los datos, las claves y el dominio viven solo en la PC, en `app/datos`, y nunca se suben.
