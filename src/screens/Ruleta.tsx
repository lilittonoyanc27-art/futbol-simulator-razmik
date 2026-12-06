// La ruleta del gol: plató de TV con RAZ, Marco y Rodrigo. Ruleta, letras ocultas, puntos y ronda final.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Btn, Es } from '../components/Es';
import { UI, Phrase, p } from '../i18n/ui';
import { S } from '../i18n/showsUi';
import { useGame, Cefr } from '../store';
import { normalize, similarity, speak, stopSpeaking } from '../audio/speech';
import { cheer, ding, jingle, tick } from '../audio/sfx';
import { CONSONANTS, LEVEL_NUM, RIDDLES, Riddle, VOWELS, baseLetter, followUp, parseLetter } from '../data/ruleta';
import { ConsentGate, MicButton, VoiceAnswer } from '../voice/VoiceAnswer';
import { Contestant, LOOKS, PlayMode, PlayersPick, contestants, sleep } from '../games/players';
import { Talk3D, ttsSpeaking } from '../voice/Talk3D';

// ---------------- Ruleta ----------------
type Seg = { v?: number; k?: 'amarilla' | 'fuera' | 'oro'; color: string };
const SEGS: Seg[] = [
  { v: 100, color: '#ff7a00' },
  { v: 300, color: '#1d3f8f' },
  { k: 'amarilla', color: '#facc15' },
  { v: 200, color: '#0f9d58' },
  { v: 500, color: '#be123c' },
  { v: 150, color: '#1d3f8f' },
  { k: 'fuera', color: '#111827' },
  { v: 250, color: '#ff7a00' },
  { v: 400, color: '#0f9d58' },
  { k: 'oro', color: '#d4af37' },
  { v: 100, color: '#7c3aed' },
  { v: 350, color: '#be123c' },
];
const SEG_LABEL = (s: Seg) => (s.v ? String(s.v) : s.k === 'amarilla' ? '🟨' : s.k === 'fuera' ? '🚩' : '⭐');

function Wheel({ rot }: { rot: number }) {
  const n = SEGS.length;
  const r = 100;
  return (
    <div className="wheel-wrap">
      <div className="wheel-pointer">▼</div>
      <svg viewBox="-110 -110 220 220" className="wheel" style={{ transform: `rotate(${rot}deg)` }}>
        {SEGS.map((s, i) => {
          const a0 = ((i * 360) / n - 90) * (Math.PI / 180);
          const a1 = (((i + 1) * 360) / n - 90) * (Math.PI / 180);
          const am = (a0 + a1) / 2;
          const d = `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 0 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
          const tx = 68 * Math.cos(am),
            ty = 68 * Math.sin(am);
          return (
            <g key={i}>
              <path d={d} fill={s.color} stroke="#fff" strokeWidth="1.5" />
              <text x={tx} y={ty} fill={s.k === 'amarilla' || s.k === 'oro' ? '#111' : '#fff'} fontSize="13" fontWeight="800" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${(am * 180) / Math.PI + 90} ${tx} ${ty})`}>
                {SEG_LABEL(s)}
              </text>
            </g>
          );
        })}
        <circle r="16" fill="#fff" stroke="#0b1d3a" strokeWidth="3" />
        <text y="1" fontSize="16" textAnchor="middle" dominantBaseline="middle">
          ⚽
        </text>
      </svg>
    </div>
  );
}

// ---------------- Configuración ----------------
export function RuletaSetup({ onStart, onBack }: { onStart: (mode: PlayMode, level: Cefr) => void; onBack: () => void }) {
  const g = useGame();
  const [mode, setMode] = useState<PlayMode>('marco');
  const [level, setLevel] = useState<Cefr>(g.cefr);
  return (
    <div className="screen ruleta-setup">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onBack} />
        <Es t={S.ruletaTitle} as="h2" />
      </div>
      <div className="card">
        <Es t={S.rulesRuleta} as="p" />
        <Es t={S.wheelLegend} as="p" className="muted" />
        <div className="chips">
          {(['A1', 'A2', 'B1', 'B2'] as Cefr[]).map((l) => (
            <button key={l} className={`chip big ${level === l ? 'on' : ''}`} onClick={() => setLevel(l)}>
              {l} · {RIDDLES.filter((r) => r.level === LEVEL_NUM[l]).length}
            </button>
          ))}
        </div>
      </div>
      <div className="card">
        <PlayersPick value={mode} onChange={setMode} />
      </div>
      <div className="row">
        <Btn label={UI.play} icon="▶️" className="big" onClick={() => onStart(mode, level)} />
      </div>
    </div>
  );
}

// ---------------- Juego ----------------
type Pl = Contestant & { total: number; roundPts: number };
type Phase = 'spin' | 'spinning' | 'letter' | 'choice' | 'vowel' | 'solve' | 'bot' | 'solved' | 'followup' | 'finalIntro' | 'finalPick' | 'finalGuess' | 'finalDone' | 'end';

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const count = (word: string, L: string) => [...word].filter((ch) => baseLetter(ch) === L).length;
const lettersOf = (word: string) => new Set([...word].filter((ch) => /\p{L}/u.test(ch)).map(baseLetter));
const cleanSolve = (s: string) =>
  normalize(s)
    .replace(/^(es |la palabra es |creo que es |la respuesta es |es el |es la |el |la |los |las |un |una )+/, '')
    .replace(/\s+/g, ' ')
    .trim();
const solveOk = (inputs: string[], word: string) =>
  inputs.some((t) => {
    const a = cleanSolve(t),
      b = cleanSolve(word);
    return a === b || a.replace(/ /g, '') === b.replace(/ /g, '') || (b.length >= 6 && similarity(a, b) >= 0.88);
  });
const plural = (n: number, L: string) => (n === 1 ? `una ${L}` : `${n} ${L}`);

export function RuletaGame({ mode, level, onExit }: { mode: PlayMode; level: Cefr; onExit: () => void }) {
  const g = useGame();
  const rounds = mode === 'campeonato' ? 5 : 3;
  const riddles = useMemo(() => {
    const lv = LEVEL_NUM[level];
    const pool = RIDDLES.filter((r) => r.level === lv);
    return shuffle(pool).slice(0, rounds + 1);
  }, [level, rounds]);

  const [pls, setPls] = useState<Pl[]>(() => contestants(mode, level).map((c) => ({ ...c, total: 0, roundPts: 0 })));
  const [roundNo, setRoundNo] = useState(0);
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<Phase>('spin');
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [used, setUsed] = useState<Set<string>>(new Set());
  const [rot, setRot] = useState(0);
  const [seg, setSeg] = useState<Seg | null>(null);
  const [msg, setMsg] = useState<Phrase | null>(null);
  const [typed, setTyped] = useState('');
  const [fuDone, setFuDone] = useState(false);
  const [finalPicks, setFinalPicks] = useState<string[]>([]);
  const [finalLeft, setFinalLeft] = useState(30);
  const [finalWon, setFinalWon] = useState<boolean | null>(null);
  const alive = useRef(true);
  const st = useRef({ pls, turn, revealed, used, rot });
  st.current = { pls, turn, revealed, used, rot };

  const isFinal = roundNo >= rounds;
  const riddle: Riddle = riddles[Math.min(roundNo, riddles.length - 1)];
  const word = riddle.word;
  const letters = useMemo(() => lettersOf(word), [word]);
  const me = pls[turn];
  const finalist = useMemo(() => [...pls].sort((a, b) => b.total - a.total)[0], [pls, isFinal]);

  useEffect(() => {
    alive.current = true;
    jingle();
    cheer(0.5);
    speak(`¡Bienvenidos a La ruleta del gol! Primera palabra. Pista: ${riddles[0].riddle.es}`);
    return () => {
      alive.current = false;
      stopSpeaking();
    };
  }, []);

  const announce = (t: Phrase, say = true) => {
    setMsg(t);
    if (say) speak(t.es);
  };

  const setPl = (k: number, f: (x: Pl) => Pl) => setPls((all) => all.map((x, i) => (i === k ? f(x) : x)));
  const allRevealed = (rev: Set<string>) => [...letters].every((L) => rev.has(L));
  const consLeft = (rev: Set<string>) => [...letters].some((L) => !VOWELS.includes(L) && !rev.has(L));

  // ---------- Turnos ----------
  const nextTurn = () => {
    if (!alive.current) return;
    const n = (st.current.turn + 1) % st.current.pls.length;
    setTurn(n);
    st.current.turn = n;
    setSeg(null);
    setTyped('');
    const who = st.current.pls[n];
    if (who.human) setPhase('spin');
    else {
      setPhase('bot');
      window.setTimeout(() => runBot(n), 900);
    }
  };

  const spinWheel = async (): Promise<Seg> => {
    const i = Math.floor(Math.random() * SEGS.length);
    const center = i * 30 + 15;
    const cur = st.current.rot;
    const target = cur + 360 * 4 + ((360 - center - (cur % 360)) % 360 + 360) % 360;
    setRot(target);
    st.current.rot = target;
    for (let k = 0; k < 22; k++) {
      await sleep(40 + k * 7);
      tick();
    }
    await sleep(500);
    return SEGS[i];
  };

  const applySeg = (s: Seg, k: number): 'go' | 'lost' | 'again' => {
    setSeg(s);
    if (s.k === 'amarilla') {
      announce(S.loseTurn);
      ding(false);
      return 'lost';
    }
    if (s.k === 'fuera') {
      announce(S.bankrupt);
      ding(false);
      setPl(k, (x) => ({ ...x, roundPts: 0 }));
      return 'lost';
    }
    if (s.k === 'oro') {
      announce(S.extraTurn);
      ding(true);
      return 'again';
    }
    announce(p(`${s.v} puntos por letra. ${S.sayLetter.es}.`, `${s.v} միավոր յուրաքանչյուր տառի համար։ ${S.sayLetter.hy}։`));
    return 'go';
  };

  /** Aplica una letra. Devuelve cuántas veces aparece (0 = pierde turno). */
  const applyLetter = (L: string, k: number, value: number, vowel: boolean): number => {
    const used2 = new Set(st.current.used);
    used2.add(L);
    setUsed(used2);
    st.current.used = used2;
    const n = count(word, L);
    if (n > 0) {
      const rev = new Set(st.current.revealed);
      rev.add(L);
      setRevealed(rev);
      st.current.revealed = rev;
      if (!vowel) setPl(k, (x) => ({ ...x, roundPts: x.roundPts + n * value }));
      ding(true);
      cheer(0.3);
      announce(p(`¡Sí, hay ${plural(n, L)}!`, `Այո՛, կա ${n} հատ ${L}։`));
    } else {
      ding(false);
      announce(p(`No hay ninguna ${L}.`, `${L} տառ չկա։`));
    }
    return n;
  };

  const solveRound = (k: number) => {
    const rev = new Set([...letters]);
    setRevealed(rev);
    st.current.revealed = rev;
    const winner = st.current.pls[k];
    setPls((all) => all.map((x, i) => (i === k ? { ...x, total: x.total + x.roundPts + 100, roundPts: 0 } : { ...x, roundPts: 0 })));
    jingle();
    cheer(1);
    if (winner.id === 'raz') {
      g.addXP(15);
      const q = followUp(riddle);
      speak(`¡Muy bien, Raz! La palabra era ${word}. Ahora, una pregunta: ${q.es}`);
      setFuDone(false);
      setPhase('followup');
    } else {
      speak(`¡${winner.name} resuelve la palabra! Era ${word}.`);
      setPhase('solved');
    }
  };

  // ---------- Acciones del jugador humano ----------
  const humanSpin = async () => {
    setPhase('spinning');
    setMsg(null);
    const s = await spinWheel();
    if (!alive.current) return;
    const r = applySeg(s, turn);
    if (r === 'lost') window.setTimeout(nextTurn, 1800);
    else if (r === 'again') setPhase('spin');
    else setPhase('letter');
  };

  const pickConsonant = (L: string) => {
    if (VOWELS.includes(L)) return announce(S.notConsonant);
    if (st.current.used.has(L)) return announce(S.alreadySaid);
    const n = applyLetter(L, turn, seg?.v || 0, false);
    if (!n) return window.setTimeout(nextTurn, 1600);
    afterHit();
  };

  const pickVowel = (L: string) => {
    if (!VOWELS.includes(L)) return announce(S.notVowel);
    if (st.current.used.has(L)) return announce(S.alreadySaid);
    setPl(turn, (x) => ({ ...x, roundPts: x.roundPts - 50 }));
    const n = applyLetter(L, turn, 0, true);
    if (!n) return window.setTimeout(nextTurn, 1600);
    afterHit();
  };

  const afterHit = () => {
    if (allRevealed(st.current.revealed)) return window.setTimeout(() => solveRound(st.current.turn), 900);
    setPhase('choice');
  };

  const trySolve = (inputs: string[]) => {
    const t = inputs.filter(Boolean);
    if (!t.length) return;
    setTyped('');
    if (solveOk(t, word)) {
      announce(S.solved, false);
      solveRound(turn);
    } else {
      announce(S.wrongSolve);
      ding(false);
      window.setTimeout(nextTurn, 1800);
    }
  };

  // ---------- Rival virtual ----------
  const runBot = async (k: number) => {
    const bot = st.current.pls[k];
    while (alive.current) {
      await sleep(700);
      const rev = st.current.revealed;
      const hidden = [...letters].filter((L) => !rev.has(L));
      const ratio = 1 - hidden.length / letters.size;
      // ¿Intenta resolver?
      if (ratio >= 0.55 || !consLeft(rev)) {
        setMsg(p(`${bot.name}: «Quiero resolver…»`, `${bot.name}․ «Ուզում եմ լուծել…»`));
        await sleep(1500);
        if (!alive.current) return;
        if (Math.random() < Math.min(0.95, bot.skill + ratio * 0.4)) {
          setMsg(p(`${bot.name}: «¡${word}!»`, `${bot.name}-ը պատասխանում է․ «${word}»`));
          return solveRound(k);
        }
        announce(p(`${bot.name} se equivoca. Pierde el turno.`, `${bot.name}-ը սխալվում է։ Կորցնում է հերթը։`));
        await sleep(1600);
        return nextTurn();
      }
      // ¿Compra una vocal?
      const hidVow = hidden.filter((L) => VOWELS.includes(L));
      if (st.current.pls[k].roundPts >= 50 && hidVow.length && Math.random() < 0.3) {
        const free = VOWELS.filter((v) => !st.current.used.has(v));
        const L = Math.random() < bot.skill ? hidVow[Math.floor(Math.random() * hidVow.length)] : free[Math.floor(Math.random() * free.length)];
        setPl(k, (x) => ({ ...x, roundPts: x.roundPts - 50 }));
        setMsg(p(`${bot.name}: «Compro la ${L}»`, `${bot.name}․ «Գնում եմ ${L}»`));
        await sleep(900);
        if (!applyLetter(L, k, 0, true)) {
          await sleep(1500);
          return nextTurn();
        }
        if (allRevealed(st.current.revealed)) return solveRound(k);
        continue;
      }
      setPhase('spinning');
      const s = await spinWheel();
      if (!alive.current) return;
      setPhase('bot');
      const r = applySeg(s, k);
      if (r === 'lost') {
        await sleep(1800);
        return nextTurn();
      }
      if (r === 'again') continue;
      await sleep(1000);
      const hidCons = hidden.filter((L) => !VOWELS.includes(L));
      const free = CONSONANTS.filter((c) => !st.current.used.has(c));
      const L = Math.random() < bot.skill && hidCons.length ? hidCons[Math.floor(Math.random() * hidCons.length)] : free[Math.floor(Math.random() * free.length)];
      setMsg(p(`${bot.name}: «La ${L}»`, `${bot.name}-ն ընտրում է ${L} տառը`));
      speak(`La ${L}`, { pitch: k === 1 ? 0.8 : 1.2 });
      await sleep(1100);
      if (!applyLetter(L, k, s.v || 0, false)) {
        await sleep(1500);
        return nextTurn();
      }
      if (allRevealed(st.current.revealed)) return solveRound(k);
    }
  };

  // ---------- Rondas ----------
  const nextRound = () => {
    const n = roundNo + 1;
    setRoundNo(n);
    const empty = new Set<string>();
    setRevealed(empty);
    setUsed(new Set());
    st.current.revealed = empty;
    st.current.used = new Set();
    setSeg(null);
    setMsg(null);
    setTyped('');
    if (n >= rounds) {
      setPhase('finalIntro');
      jingle();
      const f = [...st.current.pls].sort((a, b) => b.total - a.total)[0];
      speak(`¡Ronda final! Juega ${f.name}. Pista: ${riddles[n].riddle.es}`);
      return;
    }
    const start = n % st.current.pls.length;
    setTurn(start);
    st.current.turn = start;
    speak(`Nueva palabra. Pista: ${riddles[n].riddle.es}`);
    if (st.current.pls[start].human) setPhase('spin');
    else {
      setPhase('bot');
      window.setTimeout(() => runBot(start), 1500);
    }
  };

  // ---------- Ronda final ----------
  const startFinal = async () => {
    if (finalist.human) return setPhase('finalPick');
    setPhase('finalGuess');
    const cons = [...letters].filter((L) => !VOWELS.includes(L));
    const picks: string[] = [];
    while (picks.length < 3) {
      const free = CONSONANTS.filter((c) => !picks.includes(c));
      const L = Math.random() < finalist.skill && cons.some((c) => !picks.includes(c)) ? cons.filter((c) => !picks.includes(c))[0] : free[Math.floor(Math.random() * free.length)];
      picks.push(L);
    }
    picks.push(VOWELS.find((v) => letters.has(v)) || 'A');
    setFinalPicks(picks);
    await sleep(1200);
    revealFinal(picks);
    await sleep(3500);
    if (!alive.current) return;
    const rev = st.current.revealed;
    const ratio = [...letters].filter((L) => rev.has(L)).length / letters.size;
    endFinal(Math.random() < finalist.skill * 0.6 + ratio * 0.4);
  };

  const revealFinal = (picks: string[]) => {
    const rev = new Set(picks.filter((L) => letters.has(L)));
    setRevealed(rev);
    st.current.revealed = rev;
    setUsed(new Set(picks));
    ding(true);
  };

  const endFinal = (won: boolean) => {
    setFinalWon(won);
    const rev = new Set([...letters]);
    setRevealed(rev);
    st.current.revealed = rev;
    setPhase('finalDone');
    if (won) {
      jingle();
      cheer(1.4);
      if (finalist.id === 'raz') g.addXP(50);
      speak(finalist.id === 'raz' ? S.finalWon.es : `¡${finalist.name} gana el Balón de Oro del plató!`);
    } else speak(`${S.finalLost.es} ${word}.`);
  };

  useEffect(() => {
    if (phase !== 'finalGuess' || !finalist.human) return;
    if (finalLeft <= 0) return endFinal(false);
    const t = window.setTimeout(() => setFinalLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, finalLeft]);

  const finish = () => {
    const raz = pls.find((x) => x.id === 'raz');
    if (raz) g.addXP(Math.min(60, Math.round(raz.total / 50)));
    setPhase('end');
  };

  // ---------- Vista ----------
  const host = { name: 'Lucía', shirt: '#d4af37', shorts: '#111827', skin: '#e8b996', hair: '#5a2d0c' };
  const others = pls.filter((x) => x.id !== 'raz').map((x) => ({ name: x.name, ...LOOKS[x.id] }));

  if (phase === 'end') {
    const sorted = [...pls].sort((a, b) => b.total - a.total);
    return (
      <div className="screen ruleta">
        <div className="screen-head">
          <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onExit} />
          <Es t={S.ruletaTitle} as="h2" />
        </div>
        <div className="card center">
          <div className="big-emoji">🏆</div>
          <h2>{sorted[0].id === 'raz' ? S.youWin.es : `${S.winner.es} ${sorted[0].name}`}</h2>
          {finalWon && <Es t={S.prize} as="p" />}
          <div className="rep-table-wrap">
            <table className="rep-table">
              <tbody>
                {sorted.map((x) => (
                  <tr key={x.id}>
                    <td style={{ color: x.color, fontWeight: 800 }}>{x.name}</td>
                    <td className="num">{x.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row wrap">
            <Btn label={S.chooseAnother} icon="🗂️" onClick={onExit} />
          </div>
        </div>
      </div>
    );
  }

  const keyboard = (kind: 'c' | 'v', onPick: (L: string) => void, disabledFor: (L: string) => boolean) => (
    <div className="kbd">
      {(kind === 'c' ? CONSONANTS : VOWELS).map((L) => (
        <button key={L} className="kbd-k" disabled={disabledFor(L)} onClick={() => onPick(L)}>
          {L}
        </button>
      ))}
    </div>
  );

  const voiceLetter = (onPick: (L: string) => void) => (
    <ConsentGate>
      <MicButton
        key={`${roundNo}-${turn}-${phase}-${used.size}`}
        game="ruleta"
        topic={S.ruletaTitle}
        question={riddle.riddle}
        save={false}
        maxSeconds={4}
        onDone={(t) => {
          const L = parseLetter(t);
          if (!t.length) return;
          if (!L) return announce(S.noLetterHeard, false);
          onPick(L);
        }}
      />
    </ConsentGate>
  );

  const solveBox = (onSay: (t: string[]) => void, label: Phrase) => (
    <div className="solve-box">
      <Es t={label} as="b" />
      <div className="row wrap">
        <ConsentGate>
          <MicButton key={`solve-${roundNo}-${turn}`} game="ruleta" topic={S.ruletaTitle} question={riddle.riddle} maxSeconds={6} onDone={(t) => onSay(t)} />
        </ConsentGate>
      </div>
      <form
        className="row wrap"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) onSay([typed]);
        }}
      >
        <input className="text-in" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={S.writeAnswer.es} aria-label={S.writeAnswer.es} />
        <Btn label={S.answer} icon="✅" className="small" disabled={!typed.trim()} />
      </form>
    </div>
  );

  const humanTurn = me.human && !isFinal;

  return (
    <div className="screen ruleta">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onExit} />
        <Es t={S.ruletaTitle} as="h2" />
        <span className="pill">
          {isFinal ? S.finalRound.es : `${S.round.es} ${roundNo + 1}/${rounds}`} · {level}
        </span>
      </div>

      <div className="studio">
        <div className="studio-3d">
          <Talk3D char={host} sign="LA RULETA DEL GOL" bg="#24104a" floor="#3b1d6e" speaking={() => (ttsSpeaking() ? 'npc' : null)} others={others} />
        </div>
        <div className="studio-scores">
          {pls.map((x, k) => (
            <div key={x.id} className={`studio-score ${k === turn && !isFinal ? 'on' : ''}`} style={{ borderColor: x.color }}>
              <b style={{ color: x.color }}>{x.name}</b>
              <span className="num">{x.total}</span>
              {!isFinal && <small className="muted">+{x.roundPts}</small>}
            </div>
          ))}
        </div>
      </div>

      <div className="card board-card">
        <div className="board">
          {word.split(' ').map((w, wi) => (
            <span key={wi} className="board-word">
              {[...w].map((ch, i) => (
                <span key={i} className={`btile ${revealed.has(baseLetter(ch)) ? 'open' : ''}`}>
                  {revealed.has(baseLetter(ch)) ? ch : ''}
                </span>
              ))}
            </span>
          ))}
        </div>
        <div className="board-clue">
          <b>
            <Es t={S.clue} />:
          </b>{' '}
          <Es t={riddle.riddle} />{' '}
          <button className="mini" onClick={() => speak(riddle.riddle.es, { force: true })}>
            🔊
          </button>
        </div>
        {used.size > 0 && <div className="used">{[...used].map((L) => <span key={L} className={`chip ${letters.has(L) ? 'on' : ''}`}>{L}</span>)}</div>}
      </div>

      <div className="ruleta-play">
        <Wheel rot={rot} />
        <div className="card ruleta-panel">
          {msg && <Es t={msg} as="div" className="host-msg" />}
          {!isFinal && (
            <div className="turn-of">
              <Es t={S.turnOf} />: <b style={{ color: me.color }}>{me.name}</b>
            </div>
          )}

          {humanTurn && phase === 'spin' && (
            <div className="row wrap">
              <Btn label={S.spin} icon="🎡" className="big" onClick={humanSpin} disabled={!consLeft(revealed)} />
              <Btn label={S.buyVowel} icon="🅰️" className="ghost" disabled={me.roundPts < 50} onClick={() => setPhase('vowel')} />
              <Btn label={S.solve} icon="💡" className="green" onClick={() => setPhase('solve')} />
            </div>
          )}
          {humanTurn && phase === 'letter' && (
            <>
              <Es t={S.sayLetter} as="b" />
              {voiceLetter(pickConsonant)}
              {keyboard('c', pickConsonant, (L) => used.has(L))}
            </>
          )}
          {humanTurn && phase === 'choice' && (
            <div className="row wrap">
              <Btn label={S.spin} icon="🎡" onClick={humanSpin} disabled={!consLeft(revealed)} />
              <Btn label={S.buyVowel} icon="🅰️" className="ghost" disabled={me.roundPts < 50} onClick={() => setPhase('vowel')} />
              <Btn label={S.solve} icon="💡" className="green" onClick={() => setPhase('solve')} />
            </div>
          )}
          {humanTurn && phase === 'vowel' && (
            <>
              <Es t={S.buyVowel} as="b" />
              {voiceLetter(pickVowel)}
              {keyboard('v', pickVowel, (L) => used.has(L))}
            </>
          )}
          {humanTurn && phase === 'solve' && solveBox(trySolve, S.solveSay)}
          {phase === 'bot' && <div className="muted">🤔 {me.name} {S.botThinking.es}</div>}

          {phase === 'solved' && <Btn label={S.continue} icon="▶️" onClick={nextRound} />}

          {phase === 'followup' && (
            <div className="followup">
              <Es t={S.hostAsks} as="b" />
              <Es t={followUp(riddle)} as="p" className="subtitle" />
              <Es t={S.answerFull} as="small" className="muted" />
              <ConsentGate>
                <VoiceAnswer
                  key={`fu-${roundNo}`}
                  game="ruleta"
                  topic={p(`La ruleta del gol: ${word}`, `Գոլի անիվը՝ ${riddle.hy}`)}
                  character="Lucía, presentadora del concurso"
                  question={followUp(riddle)}
                  level={level}
                  mode="guided"
                  history={[]}
                  onResult={() => setFuDone(true)}
                />
              </ConsentGate>
              <Btn label={fuDone ? S.continue : S.skipQuestion} icon="▶️" className={fuDone ? '' : 'ghost'} onClick={nextRound} />
            </div>
          )}

          {phase === 'finalIntro' && (
            <div className="center">
              <Es t={S.finalRound} as="h3" />
              <p>
                <Es t={S.finalistIs} />: <b style={{ color: finalist.color }}>{finalist.name}</b>
              </p>
              <Es t={S.finalRules} as="p" />
              <Es t={S.prize} as="small" className="muted" />
              <Btn label={S.continue} icon="▶️" className="big" onClick={startFinal} />
            </div>
          )}
          {phase === 'finalPick' && (
            <>
              <Es t={S.chooseLetters} as="b" /> <span className="pill">{finalPicks.join(' ')}</span>
              {keyboard(
                'c',
                (L) => setFinalPicks((x) => (x.filter((y) => !VOWELS.includes(y)).length < 3 && !x.includes(L) ? [...x, L] : x)),
                (L) => finalPicks.includes(L) || finalPicks.filter((y) => !VOWELS.includes(y)).length >= 3,
              )}
              {keyboard(
                'v',
                (L) => setFinalPicks((x) => (!x.some((y) => VOWELS.includes(y)) ? [...x, L] : x)),
                (L) => finalPicks.some((y) => VOWELS.includes(y)),
              )}
              <Btn
                label={S.reveal}
                icon="✨"
                disabled={finalPicks.length < 4}
                onClick={() => {
                  revealFinal(finalPicks);
                  setFinalLeft(30);
                  setPhase('finalGuess');
                  speak('Tienes treinta segundos.');
                }}
              />
            </>
          )}
          {phase === 'finalGuess' && finalist.human && (
            <>
              <div className={`rosco-time ${finalLeft <= 10 ? 'low' : ''}`}>⏱️ {finalLeft}s</div>
              {solveBox((t) => (solveOk(t, word) ? endFinal(true) : (announce(S.wrongSolve, false), ding(false))), S.solveSay)}
            </>
          )}
          {phase === 'finalGuess' && !finalist.human && <div className="muted">🤔 {finalist.name} {S.botThinking.es}</div>}
          {phase === 'finalDone' && (
            <div className="center">
              <h3>{finalWon ? (finalist.id === 'raz' ? S.finalWon.es : `🏆 ${finalist.name}`) : `${S.finalLost.es} ${word}`}</h3>
              <Es t={{ es: word, hy: riddle.hy }} className="good-word" />
              <Btn label={S.continue} icon="🏁" className="big" onClick={finish} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
