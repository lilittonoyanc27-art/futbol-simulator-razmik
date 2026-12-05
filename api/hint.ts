// Pista para responder a una pregunta (sin dar la respuesta completa).
import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { aiConfigured, apiError, claude, clip, json, MODEL, readJson } from './_lib.js';

const Hint = z.object({
  hint_es: z.string(),
  hint_hy: z.string(),
  starter_es: z.string(),
  starter_hy: z.string(),
  words: z.array(z.object({ es: z.string(), hy: z.string() })),
});

export async function POST(req: Request) {
  if (!aiConfigured()) return json({ error: 'ai_not_configured' }, 503);
  const b = await readJson<{ question?: string; level?: string; topic?: string }>(req);
  if (!b?.question) return json({ error: 'bad_request' }, 400);
  try {
    const res = await claude().beta.messages.parse({
      model: MODEL,
      max_tokens: 1500,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(Hint) },
      system:
        'Ayudas a Raz, un niño armenio de 12 años que aprende español, a responder oralmente. Da una pista breve (qué tiempo verbal o estructura usar), el comienzo de una respuesta posible que él deba terminar (sin completarla) y hasta 4 palabras útiles. Todo en español sencillo con traducción al armenio oriental. No des la respuesta entera.',
      messages: [
        {
          role: 'user',
          content: `Nivel: ${clip(b.level, 4)}\nSituación: ${clip(b.topic, 200)}\nPregunta: ${clip(b.question, 500)}`,
        },
      ],
    });
    if (res.stop_reason === 'refusal' || !res.parsed_output) return json({ error: 'ai_no_answer' }, 502);
    return json(res.parsed_output);
  } catch (e) {
    return apiError(e);
  }
}
