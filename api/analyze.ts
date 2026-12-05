// Analiza la respuesta oral (ya transcrita) de un alumno de español y continúa el diálogo.
import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { aiConfigured, apiError, claude, clip, json, LEVELS, MODEL, readJson } from './_lib.js';

const ERROR_TYPES = [
  'gramática',
  'conjugación',
  'tiempo verbal',
  'artículo',
  'preposición',
  'concordancia',
  'orden de palabras',
  'vocabulario',
  'naturalidad',
] as const;

const Analysis = z.object({
  verdict: z.enum(['correct', 'errors', 'unclear', 'off_topic']),
  corrected: z.string(),
  corrected_hy: z.string(),
  errors: z.array(
    z.object({
      wrong: z.string(),
      right: z.string(),
      type: z.enum(ERROR_TYPES),
      es: z.string(),
      hy: z.string(),
    }),
  ),
  summary_es: z.string(),
  summary_hy: z.string(),
  answers_question: z.boolean(),
  grammar_ok: z.boolean(),
  vocabulary_ok: z.boolean(),
  more_natural: z.string(),
  new_words: z.array(z.object({ es: z.string(), hy: z.string() })),
  reply_es: z.string(),
  reply_hy: z.string(),
});

type Body = {
  level?: string;
  topic?: string;
  character?: string;
  question?: string;
  answer?: string;
  source?: 'browser' | 'server' | 'typed';
  mode?: 'guided' | 'free' | 'exam';
  history?: { who: 'npc' | 'raz'; text: string }[];
  followUp?: boolean;
};

const SYSTEM = `Eres el profesor de español de Raz, un niño de 12 años cuya lengua materna es el armenio. Raz quiere jugar al fútbol en una academia de Madrid y practica conversación oral en español.

Recibes la pregunta que hizo un personaje y la respuesta de Raz. La respuesta casi siempre viene de un reconocedor de voz automático, así que:
- Ignora la puntuación, las mayúsculas y las tildes que falten: no son errores de Raz.
- Si alguna palabra parece un error del reconocedor (una palabra real que suena parecido pero no tiene sentido en la frase), no la cuentes como error de Raz. Si por eso no se entiende lo que quiso decir, usa verdict "unclear", deja errors vacío y pide en summary_es que repita la respuesta o corrija el texto reconocido.
- Si el texto se escribió a mano (source "typed"), las tildes sí cuentan, pero menciónalas con suavidad.

Evalúa: gramática, conjugación, elección del tiempo verbal, artículos, preposiciones, concordancia de género y número, orden de palabras, vocabulario, si responde a la pregunta y si suena natural. No evalúes la pronunciación: solo tienes texto.

Reglas:
- Acepta cualquier respuesta gramaticalmente correcta y adecuada. No exijas una respuesta concreta ni frases más largas de lo que pide el nivel.
- Si la respuesta es correcta, verdict "correct", errors vacío, corrected igual a la respuesta (con la puntuación arreglada). No inventes errores. Puedes proponer una versión más natural en more_natural solo si de verdad la hay; si no, cadena vacía.
- Cada error: "wrong" es el fragmento exacto tal como aparece en la respuesta (cópialo letra por letra), "right" es su corrección, "es" explica la regla en español sencillo para un niño (una o dos frases), "hy" es la misma explicación en armenio oriental.
- corrected es la respuesta completa corregida; corrected_hy es su traducción al armenio oriental.
- Si la respuesta no tiene relación con la pregunta, verdict "off_topic" y explica qué se preguntaba.
- summary_es y summary_hy: una frase de resumen amable y concreta.
- new_words: hasta 3 palabras útiles relacionadas con la pregunta que Raz no usó, con traducción armenia (lista vacía si no hace falta).
- reply_es: lo que dice el personaje a continuación, en su papel y con naturalidad: una reacción breve a lo que Raz contó y una nueva pregunta relacionada con su respuesta, adecuada a su nivel (una o dos frases cortas). reply_hy es su traducción al armenio oriental. Si la respuesta fue "unclear", el personaje pide amablemente que lo repita.
- En modo "exam", reply_es es solo una transición neutra y breve sin corregir ni dar pistas (por ejemplo «Gracias. Siguiente pregunta.»).
- Adapta el vocabulario de tus explicaciones al nivel MCER indicado.`;

export async function POST(req: Request) {
  if (!aiConfigured()) return json({ error: 'ai_not_configured' }, 503);
  const b = await readJson<Body>(req);
  if (!b || !b.answer || !b.question) return json({ error: 'bad_request' }, 400);
  const level = LEVELS.includes(b.level as (typeof LEVELS)[number]) ? b.level : 'A2';
  const history = (Array.isArray(b.history) ? b.history : [])
    .slice(-10)
    .map((h) => `${h.who === 'raz' ? 'Raz' : clip(b.character, 60) || 'Personaje'}: ${clip(h.text, 400)}`)
    .join('\n');
  const user = [
    `Nivel de Raz: ${level}`,
    `Situación: ${clip(b.topic, 200)}`,
    `Personaje: ${clip(b.character, 120)}`,
    `Modo: ${b.mode === 'exam' ? 'exam' : b.mode === 'free' ? 'free' : 'guided'}`,
    history ? `Conversación hasta ahora:\n${history}` : '',
    `Pregunta del personaje: ${clip(b.question, 500)}`,
    `Origen del texto de Raz: ${b.source === 'typed' ? 'typed' : 'voz reconocida automáticamente'}`,
    `Respuesta de Raz: ${clip(b.answer, 800)}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  try {
    const res = await claude().beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(Analysis) },
      system: SYSTEM,
      messages: [{ role: 'user', content: user }],
    });
    if (res.stop_reason === 'refusal' || !res.parsed_output) return json({ error: 'ai_no_answer' }, 502);
    return json(res.parsed_output);
  } catch (e) {
    return apiError(e);
  }
}
