---
name: colegio
description: "Agenda y tareas de Lior: citas, salidas, trabajo y recordatorios con aviso; poner al día sus tareas leyendo Aula+ y Classroom, y hacerlas completas en Word. Úsala siempre que mencione su agenda, una cita, «recuérdame», tareas, deberes, exámenes, Aula+, Classroom o su profesor."
---
# Agenda y colegio

## Poner algo en la Agenda
«Pon una cita con mi novia a las 9 de la noche y recuérdame una hora antes»:
1. Calcula el día y la hora con la fecha de hoy. Si falta la hora o puede ser de dos días distintos, pregúntalo en una línea.
2. Si pide correo o que le recuerden, y Google Calendar está conectado, crea el evento en su calendario principal, sin invitados, de una hora si no dijo cuánto dura, con `timeZone` de su PC y `overrideReminders`: uno `email` y uno `popup` con los mismos minutos. Google manda el correo a la hora justa aunque la PC esté apagada. No envíes tú un correo además.
3. Guárdalo en la Agenda: `{"fuente":"Lior","completa":false,"tareas":[{"titulo":"Cita con mi novia","tipo":"cita|trabajo|salida|evento|recordatorio|tarea|examen","vence":"2027-01-03T21:00","lugar":"","recuerda":[60],"evento":"id del evento de Calendar"}]}`. `recuerda` son los minutos antes, hasta 5 avisos; `[0]` es a la hora justa.
4. Contesta en una línea: qué, cuándo y a qué hora le avisas.

Para saber qué tiene, cambiar o quitar: `agenda "ver"` da la lista con sus ids. Cambiar es mandar la tarea otra vez con su `id` y todos sus datos. Quitar es `{"quitar":["id"]}`. Si tiene evento en Calendar, cámbialo o quítalo también allí.

## Poner al día la Agenda
Solo se lee. No entregues, no comentes, no marques ni cambies nada en esas páginas.
1. **Aula+** (página del profesor Kenneth): en Chrome abre `https://dinamic-notes.keworx-soft.com/mis-actividades` y lee el texto de la página. Cada actividad dice título, materia, si está «Entregado» y «Entrega en N días» o su nota. La fecha exacta sale en «Próxima entrega» o al abrir la actividad. Si no hay fecha, déjala vacía: no la inventes.
2. **Classroom:** en Chrome abre `https://classroom.google.com/a/not-turned-in/all` y luego la lista de entregadas. Si hay varias cuentas, usa la del colegio.
3. Guarda cada fuente en su propio archivo JSON, en la carpeta de este chat, y ejecuta la orden `agenda` que te da ATLAS:
   `{"fuente":"Aula+","completa":true,"tareas":[{"titulo":"…","materia":"…","tipo":"tarea|examen|evento","vence":"2027-02-05","entregada":false,"nota":"","detalle":"lo que pide, en una línea","enlace":"https://…"}]}`
   `completa` es `true` solo si leíste toda la lista: lo que falte se quita de la Agenda. Si la página no abrió o pide entrar, no guardes nada de esa fuente y díselo; la contraseña la escribe Lior.
4. Contesta en dos o tres líneas: qué vence antes y qué es nuevo. Si hay tareas sin hacer, ofrece hacerlas; no las empieces si no lo pidió.
5. **Examen nuevo en los próximos 21 días:** carga la skill `estudio` y prepárale ese tema con apuntes, tarjetas, examen de práctica y plan, si en la Agenda consta qué entra. Si no consta, pregúntale los temas en una línea.

## Hacer una tarea
ATLAS la hace; la entrega siempre la hace Lior. Si pide «revisa mis tareas y hazlas»: pon al día la Agenda y guárdala antes de empezar la primera, haz una por una las que faltan, de la que vence antes a la última, y entrega cada archivo en cuanto esté, sin esperar a las demás. Suele estar lejos, con el iPhone: lo que quede para él tiene que poder abrirse ahí. Sáltate la que el profesor pida hacer sin IA, la que pida estar presente y la que dependa de datos que solo él tiene, y dile cuál y por qué. No marques ninguna como hecha: eso lo hace él.
1. Lee la consigna completa y sus archivos. Si falta algo que cambia el resultado, pregúntalo todo junto en una tarjeta.
2. Investiga con fuentes fiables y guarda de dónde sale cada dato. No inventes datos, citas ni experiencias de Lior. Si pide algo personal, pregúntale.
3. Escribe como un estudiante de su curso: frases claras, sin palabras rebuscadas y sin frases de relleno.
4. Hazla en Word (.docx) salvo que la consigna pida otra cosa. Portada con colegio, materia, tema, nombre, curso, docente y fecha, solo con datos que conozcas; títulos con estilos de Word, letra 12, márgenes normales, números de página y fuentes al final. Si es una presentación, usa la skill `canva-presentaciones`.
5. Revísala dos veces: contra cada punto de la consigna, y mirando cada página convertida en imagen. Resuelve otra vez los ejercicios por un camino distinto.
6. Entrega el archivo con un enlace `[nombre](ruta completa)`, solo en su línea: así Lior lo lee y lo guarda en el iPhone. Añade un resumen corto para que pueda explicarla y lo que él debe revisar o completar.
