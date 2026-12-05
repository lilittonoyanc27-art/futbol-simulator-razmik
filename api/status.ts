import { aiConfigured, json, sttConfigured } from './_lib.js';

// Indica al cliente qué servicios están configurados en el servidor (sin revelar claves).
export function GET() {
  return json({ ai: aiConfigured(), stt: sttConfigured() });
}
