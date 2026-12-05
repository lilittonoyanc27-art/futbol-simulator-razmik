// Traduce frases del español al armenio (para temas creados por el profesor).
import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { aiConfigured, apiError, claude, clip, json, MODEL, readJson } from './_lib.js';

const Out = z.object({ hy: z.array(z.string()) });

export async function POST(req: Request) {
  if (!aiConfigured()) return json({ error: 'ai_not_configured' }, 503);
  const b = await readJson<{ texts?: string[] }>(req);
  const texts = (b?.texts || []).slice(0, 40).map((t) => clip(t, 400));
  if (!texts.length) return json({ error: 'bad_request' }, 400);
  try {
    const res = await claude().beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(Out) },
      system:
        'Traduce cada frase española al armenio oriental, de forma natural y sencilla para un niño de 12 años. Devuelve la lista "hy" con el mismo número de elementos y en el mismo orden.',
      messages: [{ role: 'user', content: JSON.stringify(texts) }],
    });
    const out = res.parsed_output;
    if (res.stop_reason === 'refusal' || !out || out.hy.length !== texts.length) return json({ error: 'ai_no_answer' }, 502);
    return json(out);
  } catch (e) {
    return apiError(e);
  }
}
