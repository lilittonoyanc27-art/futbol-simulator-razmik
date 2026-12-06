// Vuelta al abecedario: letras, categorías, rondas y comprobación de respuestas.
import { p, Phrase } from '../i18n/ui';
import { ABC_FUTBOL } from './abcFutbol';
import { ABC_GENERAL } from './abcGeneral';
import { normalize, similarity } from '../audio/speech';

export const LETTERS = 'A B C D E F G H I J K L M N Ñ O P Q R S T U V W X Y Z'.split(' ');

export type AbcCat = 'fut' | 'pos' | 'reg' | 'ent' | 'tac' | 'ver' | 'equ' | 'aer' | 'hot' | 'com' | 'cam' | 'gen' | 'gra';
export const CATS: Record<AbcCat, Phrase> = {
  fut: p('Fútbol profesional', 'Պրոֆեսիոնալ ֆուտբոլ'),
  pos: p('Posiciones de fútbol', 'Ֆուտբոլային դիրքեր'),
  reg: p('Reglas del fútbol', 'Ֆուտբոլի կանոններ'),
  ent: p('Entrenamientos', 'Մարզումներ'),
  tac: p('Tácticas de fútbol', 'Ֆուտբոլային մարտավարություն'),
  ver: p('Verbos futbolísticos', 'Ֆուտբոլային բայեր'),
  equ: p('Equipamiento deportivo', 'Սպորտային հանդերձանք'),
  aer: p('Aeropuerto y viajes', 'Օդանավակայան և ճամփորդություն'),
  hot: p('Hotel', 'Հյուրանոց'),
  com: p('Supermercado y compras', 'Սուպերմարկետ և գնումներ'),
  cam: p('Cómo llegar a un lugar', 'Ինչպես հասնել որևէ տեղ'),
  gen: p('Preguntas generales', 'Ընդհանուր հարցեր'),
  gra: p('Gramática española', 'Իսպաներենի քերականություն'),
};

export type AbcClue = {
  letter: string;
  mode: 'e' | 'c'; // empieza por / contiene
  answers: string[]; // la primera es la principal
  hy: string; // respuesta en armenio
  clue: Phrase;
  cat: AbcCat;
};

function parse(src: string): Record<string, AbcClue[]> {
  const out: Record<string, AbcClue[]> = {};
  let letter = '';
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      letter = line.slice(1);
      out[letter] = [];
      continue;
    }
    const [cat, mode, ans, hy, es, esHy] = line.split('|');
    out[letter].push({ letter, mode: mode as 'e' | 'c', answers: ans.split('/'), hy, clue: { es, hy: esHy }, cat: cat as AbcCat });
  }
  return out;
}

export const POOL_FUTBOL = parse(ABC_FUTBOL);
export const POOL_GENERAL = parse(ABC_GENERAL);

export type AbcRound = { id: string; group: 'futbol' | 'otros'; title: Phrase; cats: AbcCat[] | null; index: number };

const FUT_TITLES: Phrase[] = [
  p('Ronda de la cantera', 'Սկսնակների ռաունդ'),
  p('Ronda del vestuario', 'Հանդերձարանի ռաունդ'),
  p('Ronda del entrenamiento', 'Մարզման ռաունդ'),
  p('Ronda del derbi', 'Դերբիի ռաունդ'),
  p('Ronda de la liga', 'Լիգայի ռաունդ'),
  p('Ronda de la copa', 'Գավաթի ռաունդ'),
  p('Ronda de la pizarra', 'Գրատախտակի ռաունդ'),
  p('Ronda del estadio', 'Մարզադաշտի ռաունդ'),
  p('Ronda de la selección', 'Հավաքականի ռաունդ'),
  p('Ronda de la gran final', 'Մեծ եզրափակչի ռաունդ'),
];

const OTHER: [Phrase, AbcCat[] | null][] = [
  [p('Viaje en avión', 'Ճամփորդություն ինքնաթիռով'), ['aer']],
  [p('Una noche en el hotel', 'Մի գիշեր հյուրանոցում'), ['hot']],
  [p('De compras', 'Գնումների'), ['com']],
  [p('Por la ciudad', 'Քաղաքում'), ['cam']],
  [p('Preguntas generales', 'Ընդհանուր հարցեր'), ['gen']],
  [p('Gramática española', 'Իսպաներենի քերականություն'), ['gra']],
  [p('Aeropuerto y hotel', 'Օդանավակայան և հյուրանոց'), ['aer', 'hot']],
  [p('Compras y ciudad', 'Գնումներ և քաղաք'), ['com', 'cam']],
  [p('Gramática y vida diaria', 'Քերականություն և առօրյա'), ['gra', 'gen']],
  [p('Llegada a Madrid', 'Ժամանում Մադրիդ'), ['aer', 'cam']],
  [p('Fin de semana', 'Հանգստյան օրեր'), ['gen', 'com']],
  [p('Vacaciones', 'Արձակուրդ'), ['hot', 'aer', 'gen']],
  [p('Mixta 1', 'Խառը 1'), null],
  [p('Mixta 2', 'Խառը 2'), null],
  [p('Mixta 3', 'Խառը 3'), null],
  [p('Mixta 4', 'Խառը 4'), null],
  [p('Mixta 5', 'Խառը 5'), null],
  [p('Mixta 6', 'Խառը 6'), null],
  [p('Mixta 7', 'Խառը 7'), null],
  [p('Mixta 8', 'Խառը 8'), null],
];

export const ABC_ROUNDS: AbcRound[] = [
  ...FUT_TITLES.map((title, i) => ({ id: `f${i + 1}`, group: 'futbol' as const, title, cats: null, index: i })),
  ...OTHER.map(([title, cats], i) => ({ id: `o${i + 1}`, group: 'otros' as const, title, cats, index: i })),
];

/** Las 27 definiciones de una ronda (una por letra), siempre las mismas para la misma ronda. */
export function buildRound(r: AbcRound): AbcClue[] {
  const pool = r.group === 'futbol' ? POOL_FUTBOL : POOL_GENERAL;
  return LETTERS.map((L, li) => {
    const all = pool[L] || [];
    const pref = r.cats ? all.filter((c) => r.cats!.includes(c.cat)) : all;
    const list = pref.length ? pref : all;
    // Desplazamiento distinto por letra para que las rondas no se parezcan.
    return list[(r.index * (r.cats ? 1 : 3) + li * 7 + (r.cats ? 0 : 1)) % list.length];
  });
}

export const DIFF_SECONDS: Record<string, number> = { A1: 300, A2: 240, B1: 200, B2: 170 };

// ---------- Comprobación ----------
const SKIP = /\b(pasapalabra|pasa palabra|paso|siguiente)\b/;
const FILLER = /^(es |eso es |creo que es |la respuesta es |mi respuesta es |es el |es la |es un |es una |el |la |los |las |un |una |unos |unas )+/;

export type AbcVerdict = { kind: 'ok' | 'bad' | 'pass' | 'empty'; said: string };

export function checkAbc(inputs: string[], c: AbcClue): AbcVerdict {
  const cands = inputs.map((t) => t.trim()).filter(Boolean);
  if (!cands.length) return { kind: 'empty', said: '' };
  const said = cands[0];
  if (cands.some((t) => SKIP.test(normalize(t)) && normalize(t).split(' ').length <= 3)) return { kind: 'pass', said };
  const targets = c.answers.map(normalize);
  for (const raw of cands) {
    const t = normalize(raw).replace(FILLER, '').trim();
    if (!t) continue;
    for (const a of targets) {
      const sing = (x: string) => x.replace(/(es|s)$/, '');
      if (t === a || sing(t) === sing(a) || ` ${t} `.includes(` ${a} `)) return { kind: 'ok', said: raw };
      // tolerancia para errores pequeños del reconocimiento (no para otra palabra)
      const words = t.split(' ');
      const n = a.split(' ').length;
      for (let i = 0; i + n <= words.length; i++) {
        const win = words.slice(i, i + n).join(' ');
        if (a.length >= 5 && similarity(win, a) >= 0.86) return { kind: 'ok', said: raw };
      }
    }
  }
  return { kind: 'bad', said };
}

/** Explicación de por qué la respuesta no vale (reglas claras, sin inventar). */
export function explainAbc(said: string, c: AbcClue): Phrase {
  const s = normalize(said);
  const L = normalize(c.letter);
  const word = said.trim();
  if (c.mode === 'e' && s && !s.startsWith(L))
    return p(`«${word}» no empieza por la ${c.letter}. Busca una palabra que empiece por ${c.letter}.`, `«${word}» բառը չի սկսվում ${c.letter} տառով։ Փնտրի՛ր ${c.letter} տառով սկսվող բառ։`);
  if (c.mode === 'c' && s && !s.includes(L))
    return p(`«${word}» no contiene la ${c.letter}. La palabra correcta tiene una ${c.letter}.`, `«${word}» բառում ${c.letter} տառ չկա։ Ճիշտ բառն ունի ${c.letter} տառ։`);
  return p(`«${word}» no corresponde a la definición.`, `«${word}» բառը չի համապատասխանում սահմանմանը։`);
}

export const letterRule = (c: AbcClue): Phrase =>
  c.mode === 'e' ? p(`Empieza por la ${c.letter}`, `Սկսվում է ${c.letter} տառով`) : p(`Contiene la ${c.letter}`, `Պարունակում է ${c.letter} տառը`);
