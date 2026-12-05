// Cliente de las funciones del servidor. Si el servidor no tiene IA configurada,
// lo decimos claramente: nunca se inventa un análisis.
import type { Analysis } from './db';
import type { Phrase } from '../i18n/ui';

export type ServerStatus = { ai: boolean; stt: boolean };
let statusP: Promise<ServerStatus> | null = null;

export function serverStatus(force = false): Promise<ServerStatus> {
  if (!statusP || force)
    statusP = fetch('/api/status', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return { ai: false, stt: false };
        const d = await r.json();
        return { ai: !!d.ai, stt: !!d.stt };
      })
      .catch(() => ({ ai: false, stt: false }));
  return statusP;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function post<T>(path: string, body: unknown, timeoutMs = 45000): Promise<Result<T>> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: d.error || `http_${r.status}` };
    return { ok: true, data: d as T };
  } catch (e: any) {
    return { ok: false, error: e?.name === 'AbortError' ? 'timeout' : 'network' };
  } finally {
    clearTimeout(t);
  }
}

export type AnalyzeInput = {
  level: string;
  topic: string;
  character: string;
  question: string;
  answer: string;
  source: 'browser' | 'server' | 'typed';
  mode: 'guided' | 'free' | 'exam';
  history: { who: 'npc' | 'raz'; text: string }[];
};

export const analyzeAnswer = (b: AnalyzeInput) => post<Analysis>('/api/analyze', b);

export type Hint = { hint_es: string; hint_hy: string; starter_es: string; starter_hy: string; words: Phrase[] };
export const getHint = (b: { question: string; level: string; topic: string }) => post<Hint>('/api/hint', b, 30000);

export const translateTexts = (texts: string[]) => post<{ hy: string[] }>('/api/translate', { texts });

export async function transcribeAudio(blob: Blob): Promise<Result<{ text: string }>> {
  try {
    const r = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: d.error || `http_${r.status}` };
    return { ok: true, data: d };
  } catch {
    return { ok: false, error: 'network' };
  }
}
