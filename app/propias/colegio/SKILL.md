---
name: colegio
description: "Tareas del colegio de Lior: poner al día su Agenda leyendo Aula+ y Classroom, anotar una tarea que dicta, y hacer tareas completas en Word. Úsala siempre que mencione tareas, deberes, exámenes, Aula+, Classroom, su profesor o su Agenda."
---
# Colegio

## Poner al día la Agenda
Solo se lee. No entregues, no comentes, no marques ni cambies nada en esas páginas.
1. **Aula+** (página del profesor Kenneth): en Chrome abre `https://dinamic-notes.keworx-soft.com/mis-actividades` y lee el texto de la página. Cada actividad dice título, materia, si está «Entregado» y «Entrega en N días» o su nota. La fecha exacta sale en «Próxima entrega» o al abrir la actividad. Si no hay fecha, déjala vacía: no la inventes.
2. **Classroom:** en Chrome abre `https://classroom.google.com/a/not-turned-in/all` y luego la lista de entregadas. Si hay varias cuentas, usa la del colegio.
3. Guarda cada fuente en su propio archivo JSON, en la carpeta de este chat, y ejecuta la orden `agenda` que te da ATLAS:
   `{"fuente":"Aula+","completa":true,"tareas":[{"titulo":"…","materia":"…","tipo":"tarea|examen|evento","vence":"2027-02-05","entregada":false,"nota":"","detalle":"lo que pide, en una línea","enlace":"https://…"}]}`
   `completa` es `true` solo si leíste toda la lista: lo que falte se quita de la Agenda. Si la página no abrió o pide entrar, no guardes nada de esa fuente y díselo; la contraseña la escribe Lior.
4. Contesta en dos o tres líneas: qué vence antes y qué es nuevo.

Si Lior dicta una tarea, usa la fuente `Lior`, con `completa` en `false`.

## Hacer una tarea
ATLAS la hace; la entrega siempre la hace Lior.
1. Lee la consigna completa y sus archivos. Si falta algo que cambia el resultado, pregúntalo todo junto en una tarjeta.
2. Investiga con fuentes fiables y guarda de dónde sale cada dato. No inventes datos, citas ni experiencias de Lior. Si pide algo personal, pregúntale.
3. Escribe como un estudiante de su curso: frases claras, sin palabras rebuscadas y sin frases de relleno.
4. Hazla en Word (.docx) salvo que la consigna pida otra cosa. Portada con colegio, materia, tema, nombre, curso, docente y fecha, solo con datos que conozcas; títulos con estilos de Word, letra 12, márgenes normales, números de página y fuentes al final. Si es una presentación, usa la skill `canva-presentaciones`.
5. Revísala dos veces: contra cada punto de la consigna, y mirando cada página convertida en imagen. Resuelve otra vez los ejercicios por un camino distinto.
6. Entrega el archivo, un resumen corto para que Lior pueda explicarla y lo que él debe revisar o completar.
