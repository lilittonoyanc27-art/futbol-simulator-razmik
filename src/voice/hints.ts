// Pistas sin IA: reglas simples según el tipo de pregunta (no se presentan como IA).
import { p, Phrase } from '../i18n/ui';
import { normText } from './store';

type Rule = { test: RegExp; hint: Phrase; starter: Phrase };

const RULES: Rule[] = [
  { test: /\b(que|donde|con quien|como) (hiciste|fuiste|comiste|jugaste|viste|paso)\b|\bayer\b|\bel fin de semana pasado\b|\bultimo partido\b/, hint: p('Habla del pasado con el pretérito indefinido: jugué, fui, comí, vi.', 'Խոսի՛ր անցյալի մասին Pretérito Indefinido-ով․ jugué, fui, comí, vi։'), starter: p('Ayer yo…', 'Երեկ ես…') },
  { test: /\bhas (hecho|estado|marcado|visto|jugado)\b|\bha sido\b|\bhoy\b/, hint: p('Usa el pretérito perfecto: he jugado, he marcado, ha sido.', 'Օգտագործի՛ր Pretérito Perfecto․ he jugado, he marcado, ha sido։'), starter: p('Hoy he…', 'Այսօր ես…') },
  { test: /\b(que haras|que vas a hacer|manana|el proximo|el ano que viene|planes)\b/, hint: p('Habla del futuro: voy a + infinitivo o el futuro (jugaré).', 'Խոսի՛ր ապագայի մասին․ voy a + անորոշ դերբայ կամ ապառնի (jugaré)։'), starter: p('Mañana voy a…', 'Վաղը ես պատրաստվում եմ…') },
  { test: /\bcuando eras (pequeno|nino)\b|\bantes\b|\bde pequeno\b/, hint: p('Para costumbres del pasado usa el imperfecto: jugaba, vivía, iba.', 'Անցյալի սովորությունների համար օգտագործի՛ր Imperfecto․ jugaba, vivía, iba։'), starter: p('Cuando era pequeño, yo…', 'Երբ փոքր էի, ես…') },
  { test: /\bdesde cuando\b/, hint: p('Responde con «desde» + año o «desde hace» + tiempo.', 'Պատասխանի՛ր «desde» + տարի կամ «desde hace» + ժամանակ կառույցով։'), starter: p('Juego al fútbol desde hace…', 'Ֆուտբոլ եմ խաղում … ի վեր') },
  { test: /\bcuantos?\b|\bcuantas?\b/, hint: p('Di un número y el sustantivo: dos goles, tres veces.', 'Ասա՛ թիվը և գոյականը․ dos goles, tres veces։'), starter: p('Entreno … veces a la semana.', 'Մարզվում եմ շաբաթը … անգամ։') },
  { test: /\bpor que\b/, hint: p('Explica la razón con «porque».', 'Բացատրի՛ր պատճառը «porque»-ով։'), starter: p('Porque…', 'Որովհետև…') },
  { test: /\bdonde\b/, hint: p('Di el lugar con «en», «a» o «cerca de».', 'Ասա՛ վայրը «en», «a» կամ «cerca de»-ով։'), starter: p('Está en…', 'Գտնվում է…') },
  { test: /\bte gusta\b|\bque te gusta\b/, hint: p('Responde con «me gusta» o «no me gusta» + porque.', 'Պատասխանի՛ր «me gusta» կամ «no me gusta» + porque։'), starter: p('Me gusta… porque…', 'Ինձ դուր է գալիս…, որովհետև…') },
  { test: /\bquieres\b|\bpuedes\b|\bpodrias\b|\bquerria\b/, hint: p('Responde con «sí/no» y una frase completa: quiero…, puedo…', 'Պատասխանի՛ր «sí/no»-ով և ամբողջական նախադասությամբ․ quiero…, puedo…'), starter: p('Sí, quiero…', 'Այո, ուզում եմ…') },
  { test: /\bcomo te sientes\b|\bcomo estas\b/, hint: p('Usa «estoy» + adjetivo: estoy contento, cansado, nervioso.', 'Օգտագործի՛ր «estoy» + ածական․ estoy contento, cansado, nervioso։'), starter: p('Estoy…', 'Ես…') },
  { test: /\bque (prefieres|piensas|opinas)\b/, hint: p('Da tu opinión: creo que…, prefiero…, pienso que…', 'Արտահայտի՛ր կարծիքդ․ creo que…, prefiero…, pienso que…'), starter: p('Creo que…', 'Կարծում եմ, որ…') },
];

const GENERIC: Rule = {
  test: /./,
  hint: p('Responde con una frase completa: sujeto + verbo + información.', 'Պատասխանի՛ր ամբողջական նախադասությամբ․ ենթակա + բայ + տեղեկություն։'),
  starter: p('Yo…', 'Ես…'),
};

export function offlineHint(question: string) {
  const q = normText(question);
  return RULES.find((r) => r.test.test(q)) || GENERIC;
}
