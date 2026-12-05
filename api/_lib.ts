// Utilidades compartidas de las funciones del servidor (Vercel).
// Las claves solo existen aquí, en variables de entorno del servidor; nunca llegan al navegador.
import Anthropic from '@anthropic-ai/sdk';

export const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';

export const aiConfigured = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
export const sttConfigured = () => !!process.env.STT_API_KEY;

let cached: Anthropic | null = null;
export function claude() {
  if (!cached) cached = new Anthropic();
  return cached;
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function readJson<T>(req: Request, maxChars = 20000): Promise<T | null> {
  try {
    const text = await req.text();
    if (text.length > maxChars) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const;
export const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.slice(0, n) : '');

/** Traduce un error de la API de Claude a una respuesta HTTP clara (sin filtrar detalles internos). */
export function apiError(e: unknown) {
  if (e instanceof Anthropic.AuthenticationError) return json({ error: 'ai_auth' }, 502);
  if (e instanceof Anthropic.RateLimitError) return json({ error: 'ai_rate_limit' }, 429);
  if (e instanceof Anthropic.BadRequestError) return json({ error: 'ai_bad_request' }, 502);
  if (e instanceof Anthropic.APIConnectionError) return json({ error: 'ai_unreachable' }, 502);
  if (e instanceof Anthropic.APIError) return json({ error: 'ai_error', status: e.status }, 502);
  return json({ error: 'server_error' }, 500);
}
