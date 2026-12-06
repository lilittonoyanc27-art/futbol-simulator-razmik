// Comprueba los bancos de la Vuelta al abecedario y de La ruleta del gol.
import { readFileSync } from 'node:fs';
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let bad = 0;
const fail = (m) => { bad++; console.log('✗', m); };
const LET = 'A B C D E F G H I J K L M N Ñ O P Q R S T U V W X Y Z'.split(' ');
for (const f of ['src/data/abcFutbol.ts', 'src/data/abcGeneral.ts']) {
  const src = readFileSync(f, 'utf8').split('`')[1];
  let L = '';
  const per = {};
  const seen = new Set();
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) { L = line.slice(1); per[L] = 0; continue; }
    const parts = line.split('|');
    if (parts.length !== 6 || parts.some((x) => !x.trim())) { fail(`${f}: campos incorrectos: ${line}`); continue; }
    const [, mode, ans, hy, , esHy] = parts;
    if (!/[Ա-֏]/.test(hy + esHy)) fail(`${f}: falta armenio: ${line}`);
    for (const a of ans.split('/').slice(0, 1)) {
      const n = norm(a), l = norm(L);
      if (mode === 'e' ? !n.startsWith(l) : !n.includes(l)) fail(`${f}: «${a}» no cumple ${mode} ${L}`);
      if (L === 'Ñ' && !a.toLowerCase().includes('ñ')) fail(`${f}: «${a}» sin ñ`);
    }
    const key = norm(ans.split('/')[0]);
    if (seen.has(key)) fail(`${f}: respuesta repetida «${ans}»`);
    seen.add(key);
    per[L]++;
  }
  for (const l of LET) if (!per[l]) fail(`${f}: sin definiciones para ${l}`);
  console.log(f, Object.values(per).reduce((a, b) => a + b, 0), 'definiciones;', 'mín. por letra', Math.min(...Object.values(per)));
}
try {
  const src = readFileSync('src/data/ruleta.ts', 'utf8').split('`')[1];
  const words = new Set();
  let n = 0;
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('|');
    if (parts.length !== 6 || parts.some((x) => !x.trim())) { fail(`ruleta: campos incorrectos: ${line}`); continue; }
    const [w, hy, lvl, , , rHy] = parts;
    if (!/^[1-4]$/.test(lvl)) fail(`ruleta: nivel incorrecto: ${line}`);
    if (!/[Ա-֏]/.test(hy + rHy)) fail(`ruleta: falta armenio: ${line}`);
    if (w !== w.toUpperCase()) fail(`ruleta: «${w}» debe ir en mayúsculas`);
    if (words.has(w)) fail(`ruleta: palabra repetida «${w}»`);
    words.add(w);
    n++;
  }
  console.log('ruleta', n, 'adivinanzas');
} catch (e) {
  console.log('ruleta: aún no existe');
}
if (bad) { console.log(bad, 'problemas'); process.exit(1); }
console.log('OK');
