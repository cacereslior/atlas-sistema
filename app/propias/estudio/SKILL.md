---
name: estudio
description: "Prepara a Lior para estudiar: apuntes, tarjetas de memoria, exámenes de práctica con explicación, un plan hasta el día del examen y la práctica de una defensa u oral. Úsala cuando diga estudiar, examen, prueba, lección, repasar, tarjetas, explícame un tema del colegio o practicar la defensa."
---
# Estudio

## Preparar un tema
1. Parte de lo que él dé: fotos del cuaderno, archivos, la consigna o su Agenda. Lo que dice su profesor manda. Si una parte de la foto no se lee, pregúntala; no la inventes.
2. Completa con dos o tres fuentes fiables. Comprueba fechas, fórmulas y datos. Si el cuaderno y la fuente no coinciden, díselo.
3. Escribe un archivo JSON en la carpeta de este chat y ejecuta la orden `estudio` que te da ATLAS:
   `{"tema":"…","materia":"…","dia":"2027-02-05","apuntes":"…","fuentes":["…"],"tarjetas":[{"p":"…","r":"…"}],"examen":[{"p":"…","opciones":["…","…","…","…"],"correcta":0,"porque":"…"}],"plan":[{"dia":"2027-02-01","que":"…"}]}`
   - **apuntes:** en Markdown. Primero la idea en tres líneas, luego por partes, con ejemplos resueltos paso a paso. Palabras sencillas.
   - **tarjetas:** de 12 a 25. Una sola idea en cada una y respuesta corta.
   - **examen:** de 8 a 12 preguntas, parecidas a las de su profesor. Cambia de lugar la correcta; las otras opciones son errores que un alumno sí cometería. `porque` explica la correcta y el error típico. Resuelve cada una dos veces antes de guardarla.
   - **plan:** solo si hay fecha. Un paso corto por día, el repaso final el día antes y nada nuevo ese día.
4. Contesta en dos líneas qué preparaste. Todo queda en **Estudio**, en el menú. No lo repitas en el chat.

Para otro examen del mismo tema manda el mismo `tema` y `materia` con solo `examen`: el avance se conserva.

## Si pide que se lo expliques
Una idea a la vez y un ejemplo de su vida. Termina con una pregunta corta para ver si lo entendió y corrige según su respuesta.

## Practicar una defensa u oral
1. Lee el proyecto de verdad: archivos, documento y diapositivas. No inventes lo que hizo él ni un compañero; si algo no consta, pregúntalo.
2. Haz de jurado: **una** pregunta por mensaje y espera su respuesta. Empieza fácil, sube la dificultad y repregunta si contesta a medias.
3. Tras cada respuesta: qué estuvo bien, qué faltó y una respuesta mejor de dos o tres frases, con sus palabras. Luego la siguiente.
4. Al terminar, o cuando diga «basta»: tres puntos fuertes, tres por mejorar y las preguntas falladas guardadas como tarjetas.
