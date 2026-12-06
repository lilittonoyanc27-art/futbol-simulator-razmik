# FÚTBOL HABLA — RAZ #7

Juego de fútbol 3D en el navegador para aprender español (interfaz en español, traducción al armenio al tocar).

## Tecnologías
React 18 · TypeScript · Vite · Three.js · React Three Fiber · Rapier (física) · Zustand (progreso guardado en `localStorage`).
Todos los modelos, texturas y sonidos se generan por código (sin recursos con licencia externa). La voz usa la Web Speech API del navegador.

## Modos
- **Entrenamiento** (A1–B2): un entrenador 3D da órdenes en español; las tareas se comprueban con eventos reales del motor (pases a un dorsal concreto, zonas del campo, disparos, saltos, decir una frase con el micrófono…). También tanda de penaltis y tiros libres.
- **Partido**: 5 contra 5 con IA, porteros, faltas, penaltis, tiros libres, saques, marcador y reloj. Compañeros y entrenador gritan órdenes (`¡Estoy libre!`, `¡Por la derecha!`, `¡Marca al delantero!`…); cumplirlas da bonus sin parar el juego. «Momentos clave» con órdenes concretas.
- **Habla con RAZ — Práctica oral**: 20 situaciones (entrenador, rueda de prensa, vestuario, aeropuerto, avión, hotel, camino, supermercado, tienda de deportes, restaurante, taxi, tren, estadio, escuela, farmacia, gimnasio, nuevo amigo, llamada, maleta perdida, vida en Madrid) con 20 preguntas iniciales cada una (5 por nivel A1–B2). Modos *guiada*, *libre* y *examen oral*. Raz graba su voz (MediaRecorder), el navegador la transcribe (es-ES) y la IA corrige gramática, conjugación, tiempos, artículos, preposiciones, concordancia, orden, vocabulario y adecuación, con explicación en español y armenio; el personaje sigue la conversación según la respuesta. Informe al final, **Mis grabaciones** (escuchar, comparar intentos, descargar, borrar), **Mis errores** con ejercicios y **Modo profesor** (temas propios, preguntas con su voz, examen oral, revisión y nota, momento de corrección, preguntas falladas).
- **Plató RAZ — Concursos**:
  - *Vuelta al abecedario*: rosco de 27 letras (con «Contiene la…» para las letras difíciles), 10 rondas de fútbol y 20 de otros temas (556 definiciones). El presentador lee cada definición; Raz responde con la voz o por escrito, dice «pasapalabra» para saltar, y elige comprobar al momento o al final de la ronda. Explicación de cada fallo, palabra correcta con audio y armenio, grabaciones guardadas.
  - *La ruleta del gol*: plató 3D con RAZ, Marco, Rodrigo y la presentadora; ruleta con puntos, tarjeta amarilla, fuera de juego y gol de oro; letras por voz o teclado, comprar vocales, resolver; 201 adivinanzas A1–B2 y ronda final. Al resolver, la presentadora hace una pregunta de conversación sobre la palabra y la IA corrige la respuesta.
  - Modos de juego: individual, contra el profesor (mismo dispositivo), contra Marco, contra Rodrigo, contra los dos y *Gran campeonato*. Marco y Rodrigo son rivales simulados por el juego.
- **Conversaciones**: 10 escenas 3D con respuesta por clic o por voz.
- **Misiones**: 9 misiones que encadenan entrenamiento, partidos, diálogos, penaltis y minijuegos (incluido el gran torneo).
- **Minijuegos**: Memory, escuchar al entrenador, ordenar frases, preguntas rápidas, réplicas, «¿Qué harías?», carrera de comprensión, búsqueda de objetos en un campo 3D.
- **Aprender**: vocabulario, escucha, habla, gramática (presente, imperativo, tener que, querer/poder, ir a, perfecto, indefinido, imperfecto, futuro, condicional/subjuntivo).
- **Progreso**: XP, niveles, logros, camisetas, estadios, estadísticas, botón *Reiniciar progreso* con confirmación.

## Controles
Teclado: WASD/flechas mover · J pase/entrada · K (mantener) tiro · Shift correr · Espacio saltar · Esc pausa.
Táctil: joystick + botones Tiro / Pase / Correr / Saltar. En penaltis y tiros libres: flechas o joystick para apuntar, mantener Tiro para la potencia.

Mantén pulsado cualquier botón (o activa 🇦🇲 *Modo traducción*) para ver su traducción armenia.

## Desarrollo
```bash
npm install
npm run dev
npm run build          # comprobación de tipos + build de producción
npm run check:content  # verifica que toda frase tenga traducción armenia
```

`npm run dev` también sirve las funciones de `api/` en local. Copia las variables de abajo a un archivo `.env.local` (no se sube al repositorio) para probar la IA.

## Publicación en Vercel
Importa el repositorio en Vercel: `vercel.json` ya define `npm run build` y la carpeta `dist`; las funciones de servidor están en `api/`.

### Variables de entorno (solo en el servidor)
| Variable | Obligatoria | Para qué |
|---|---|---|
| `ANTHROPIC_API_KEY` | para la corrección con IA | Clave de la API de Claude. Nunca va en el código del cliente. |
| `ANTHROPIC_MODEL` | no | Modelo de Claude (por defecto `claude-opus-5-5`). |
| `STT_API_KEY`, `STT_API_URL` | no | Reconocimiento de voz en el servidor (API compatible con `/audio/transcriptions`). Si faltan, se usa el reconocimiento del navegador. |
| `STT_MODEL` | no | Modelo de transcripción (por defecto `whisper-1`). |

Configúralas en *Vercel → Project → Settings → Environment Variables* y vuelve a desplegar.

**Sin `ANTHROPIC_API_KEY`** la aplicación lo dice claramente («IA no configurada»): Raz puede grabar y escribir sus respuestas, y el profesor las revisa y corrige a mano en *Mis grabaciones*. No se simula ninguna corrección automática. La pronunciación nunca se puntúa, porque no hay un análisis fiable del audio.

### Privacidad (Raz es menor de edad)
- El micrófono solo se pide al pulsar «Grabar mi voz» y solo funciona con HTTPS (Vercel lo usa siempre).
- Antes de la primera grabación, un padre, madre o tutor debe dar su permiso. Puede proteger el modo profesor con un PIN.
- Las grabaciones se guardan **solo en este dispositivo** (IndexedDB). El texto de las respuestas se envía a la IA solo si el adulto lo autoriza; el audio se envía al servidor de reconocimiento solo con un permiso aparte. Antes de enviar se muestra un aviso.
- *Modo profesor → Retirar el permiso* borra todas las grabaciones, errores e informes del dispositivo.
- Si no hay micrófono, se ofrece el modo escrito.
