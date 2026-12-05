// Reconocimiento de voz en el servidor (opcional), para navegadores sin Web Speech API.
// Reenvía el audio a un servicio de transcripción compatible configurado por variables de entorno:
//   STT_API_KEY  (obligatoria)  · STT_API_URL (endpoint multipart "transcriptions") · STT_MODEL
// El audio solo se envía si el padre o tutor lo ha permitido en la aplicación.
import { json, sttConfigured } from './_lib.js';

const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  if (!sttConfigured()) return json({ error: 'stt_not_configured' }, 503);
  const url = process.env.STT_API_URL;
  if (!url) return json({ error: 'stt_not_configured' }, 503);
  const type = req.headers.get('content-type') || 'audio/webm';
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_BYTES) return json({ error: 'bad_audio' }, 400);
  const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([buf], { type }), `respuesta.${ext}`);
  form.append('model', process.env.STT_MODEL || 'whisper-1');
  form.append('language', 'es');
  try {
    const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${process.env.STT_API_KEY}` }, body: form });
    if (!r.ok) return json({ error: 'stt_error', status: r.status }, 502);
    const data = (await r.json()) as { text?: string };
    return json({ text: (data.text || '').trim() });
  } catch {
    return json({ error: 'stt_unreachable' }, 502);
  }
}
