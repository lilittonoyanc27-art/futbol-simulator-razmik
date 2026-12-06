// Vuelta al abecedario: 27 letras, una definición por letra, respuesta por voz o escrita.
import { useEffect, useRef, useState } from 'react';
import { Btn, Es } from '../components/Es';
import { UI, Phrase } from '../i18n/ui';
import { S } from '../i18n/showsUi';
import { useGame, Cefr } from '../store';
import { speak, stopSpeaking } from '../audio/speech';
import { cheer, ding } from '../audio/sfx';
import { ABC_ROUNDS, AbcClue, AbcRound, CATS, DIFF_SECONDS, LETTERS, buildRound, checkAbc, explainAbc, letterRule } from '../data/abc';
import { ConsentGate, MicButton } from '../voice/VoiceAnswer';
import { updateRecording, Recording } from '../voice/db';
import { Contestant, HandOver, PlayMode, PlayersPick, Standing, StandingsTable, contestants } from '../games/players';

type Check = 'now' | 'end';
type St = 'p' | 'ok' | 'bad' | 'pass' | 'ans';
type PState = {
  c: Contestant;
  round: AbcRound;
  clues: AbcClue[];
  st: St[];
  hidden: (boolean | undefined)[]; // resultado guardado cuando se comprueba al final
  said: string[];
  left: number;
  idx: number;
  done: boolean;
};

// ---------------- Configuración ----------------
export function AbcSetup({ onStart, onBack }: { onStart: (round: AbcRound, check: Check, mode: PlayMode) => void; onBack: () => void }) {
  const [round, setRound] = useState<AbcRound>(ABC_ROUNDS[0]);
  const [check, setCheck] = useState<Check>('now');
  const [mode, setMode] = useState<PlayMode>('solo');
  const level = useGame((s) => s.cefr);
  const group = (g: AbcRound['group']) =>
    ABC_ROUNDS.filter((r) => r.group === g).map((r) => (
      <button key={r.id} className={`chip ${round.id === r.id ? 'on' : ''}`} onClick={() => setRound(r)}>
        {r.index + 1}. {r.title.es}
      </button>
    ));
  return (
    <div className="screen abc-setup">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onBack} />
        <Es t={S.abcTitle} as="h2" />
      </div>
      <div className="card">
        <Es t={S.rulesAbc} as="p" />
        <Es t={S.chooseRound} as="h3" />
        <Es t={S.footballRounds} as="b" />
        <div className="chips left">{group('futbol')}</div>
        <Es t={S.otherRounds} as="b" />
        <div className="chips left">{group('otros')}</div>
        <p className="muted">
          <Es t={round.title} /> · {round.cats ? round.cats.map((c) => CATS[c].es).join(', ') : round.group === 'futbol' ? S.footballRounds.es : 'Mixta'} · ⏱️ {DIFF_SECONDS[level]} s ({level})
        </p>
      </div>
      <div className="card">
        <Es t={S.checkWhen} as="h3" />
        <div className="chips">
          <button className={`chip big ${check === 'now' ? 'on' : ''}`} onClick={() => setCheck('now')}>
            {S.checkNow.es}
          </button>
          <button className={`chip big ${check === 'end' ? 'on' : ''}`} onClick={() => setCheck('end')}>
            {S.checkEnd.es}
          </button>
        </div>
      </div>
      <div className="card">
        <PlayersPick value={mode} onChange={setMode} />
      </div>
      <div className="row">
        <Btn label={UI.play} icon="▶️" className="big" onClick={() => onStart(round, check, mode)} />
      </div>
    </div>
  );
}

// ---------------- Rosco ----------------
function Rosco({ ps, current }: { ps: PState; current: number }) {
  return (
    <div className="rosco" style={{ ['--n' as string]: LETTERS.length }}>
      {LETTERS.map((L, i) => (
        <span key={L} className={`rosco-l st-${ps.st[i]} ${i === current && !ps.done ? 'cur' : ''}`} style={{ ['--i' as string]: i }}>
          {L}
        </span>
      ))}
      <div className="rosco-center">
        <div className="rosco-name" style={{ color: ps.c.color }}>
          {ps.c.name}
        </div>
        <div className="rosco-score">
          ✅ {ps.st.filter((s) => s === 'ok').length} · ❌ {ps.st.filter((s) => s === 'bad').length}
        </div>
        <div className={`rosco-time ${ps.left <= 20 ? 'low' : ''}`}>⏱️ {ps.left}s</div>
      </div>
    </div>
  );
}

const nextOpen = (ps: PState, from: number) => {
  for (let k = 0; k < LETTERS.length; k++) {
    const i = (from + k) % LETTERS.length;
    if (ps.st[i] === 'p' || ps.st[i] === 'pass') return i;
  }
  return -1;
};

const readClue = (c: AbcClue) => (c.mode === 'e' ? `Con la ${c.letter}. ${c.clue.es}` : c.clue.es);

// ---------------- Juego ----------------
export function AbcGame({ round, check, mode, level, onExit }: { round: AbcRound; check: Check; mode: PlayMode; level: Cefr; onExit: () => void }) {
  const g = useGame();
  const games = mode === 'campeonato' ? 3 : 1;
  const [gameNo, setGameNo] = useState(0);
  const [table, setTable] = useState<Standing[]>(() =>
    contestants(mode, level).map((c) => ({ id: c.id, name: c.name, color: c.color, points: 0, games: 0, wins: 0 })),
  );

  const makePlayers = (n: number): PState[] => {
    const same = ABC_ROUNDS.filter((r) => r.group === round.group);
    const base = same.indexOf(round);
    return contestants(mode, level).map((c, k) => {
      const r = same[(base + n * 3 + k) % same.length];
      return { c, round: r, clues: buildRound(r), st: LETTERS.map(() => 'p' as St), hidden: [], said: [], left: DIFF_SECONDS[level], idx: 0, done: false };
    });
  };

  const [ps, setPs] = useState<PState[]>(() => makePlayers(0));
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<'handover' | 'play' | 'feedback' | 'bot' | 'wait' | 'end'>('play');
  const psRef = useRef(ps);
  psRef.current = ps;
  const turnRef = useRef(0);
  const [fb, setFb] = useState<{ ok: boolean; said: string; clue: AbcClue; why?: Phrase } | null>(null);
  const [typed, setTyped] = useState('');
  const [botLog, setBotLog] = useState<string>('');
  const [note, setNote] = useState<Phrase | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopSpeaking();
    };
  }, []);

  const me = ps[turn];
  const cur = me && !me.done ? nextOpen(me, me.idx) : -1;
  const clue = cur >= 0 ? me.clues[cur] : null;
  const humans = ps.filter((x) => x.c.human).length;

  const patch = (i: number, f: (x: PState) => PState) => setPs((all) => all.map((x, k) => (k === i ? f(x) : x)));

  // Leer la definición al llegar a una letra nueva
  useEffect(() => {
    if (phase === 'play' && clue) speak(readClue(clue));
  }, [phase, turn, cur]);

  // Reloj del jugador humano activo
  useEffect(() => {
    if (phase !== 'play' || !me || me.done) return;
    const t = window.setInterval(() => {
      setPs((all) =>
        all.map((x, k) => {
          if (k !== turn) return x;
          const left = x.left - 1;
          return left <= 0 ? { ...x, left: 0, done: true } : { ...x, left };
        }),
      );
    }, 1000);
    return () => clearInterval(t);
  }, [phase, turn, me?.done]);

  // Cuando se acaba el jugador (tiempo o letras), pasar turno
  useEffect(() => {
    if (phase === 'play' && me && (me.done || cur < 0)) {
      setPhase('wait');
      if (me.left <= 0) {
        setNote(S.timeUp);
        speak(S.timeUp.es);
      }
      if (!me.done) patch(turn, (x) => ({ ...x, done: true }));
      window.setTimeout(() => endTurn(), 600);
    }
  }, [me?.done, cur, phase]);

  const endTurn = () => {
    if (!alive.current) return;
    const all = psRef.current;
    const open = all.map((x, k) => ({ x, k })).filter(({ x }) => !x.done && nextOpen(x, x.idx) >= 0);
    if (!open.length) return finishGame(all);
    const after = open.find(({ k }) => k > turnRef.current) || open[0];
    startTurn(after.k, all);
  };

  const startTurn = (k: number, all: PState[]) => {
    setTurn(k);
    turnRef.current = k;
    setFb(null);
    setTyped('');
    setNote(null);
    const who = all[k];
    if (!who.c.human) {
      setPhase('bot');
      runBot(k);
    } else if (humans > 1 && all.length > 1) setPhase('handover');
    else setPhase('play');
  };

  const runBot = async (k: number) => {
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    await wait(50);
    let local: PState | undefined = psRef.current[k];
    while (alive.current && local && !local.done) {
      const i = nextOpen(local, local.idx);
      if (i < 0) break;
      const c = local.clues[i];
      setBotLog(`${local.c.name} ${S.botThinking.es} (${c.letter})`);
      await wait(1400);
      if (!alive.current) return;
      const r = Math.random();
      const res: St = r < local.c.skill ? 'ok' : r < local.c.skill + (1 - local.c.skill) * 0.55 ? 'pass' : 'bad';
      const word: string = res === 'pass' ? 'Pasapalabra' : res === 'ok' ? c.answers[0] : '…';
      const hide = check === 'end' && res !== 'pass';
      setBotLog(`${local.c.name}: «${hide ? '📝' : word}» ${hide ? '' : res === 'ok' ? '✅' : res === 'bad' ? '❌' : '⏭️'}`);
      if (!hide && res === 'ok') ding(true);
      if (!hide && res === 'bad') ding(false);
      const st: St[] = [...local.st];
      st[i] = check === 'end' && res !== 'pass' ? 'ans' : res;
      const hidden: (boolean | undefined)[] = [...local.hidden];
      if (res !== 'pass') hidden[i] = res === 'ok';
      local = { ...local, st, hidden, said: Object.assign([...local.said], { [i]: word }), idx: (i + 1) % LETTERS.length, left: Math.max(0, local.left - 6) };
      if (local.left <= 0) local.done = true;
      const snap = local;
      patch(k, () => snap);
      await wait(900);
      if (res === 'pass' || (check === 'now' && res === 'bad')) break;
    }
    if (!alive.current) return;
    setBotLog('');
    endTurn();
  };

  const answer = (inputs: string[], rec: Recording | null) => {
    if (!clue || phase !== 'play') return;
    const v = checkAbc(inputs, clue);
    if (v.kind === 'empty') return;
    setTyped('');
    const i = cur;
    if (rec) updateRecording(rec.id, { word: { expected: clue.answers[0], ok: v.kind === 'ok', skipped: v.kind === 'pass' } }).catch(() => undefined);
    if (v.kind === 'pass') {
      speak('Pasapalabra');
      patch(turn, (x) => ({ ...x, st: Object.assign([...x.st], { [i]: 'pass' }), idx: (i + 1) % LETTERS.length }));
      if (ps.length > 1) {
        setPhase('wait');
        window.setTimeout(endTurn, 700);
      }
      return;
    }
    const ok = v.kind === 'ok';
    if (me.c.id === 'raz' && ok) g.addXP(5);
    if (check === 'end') {
      patch(turn, (x) => ({
        ...x,
        st: Object.assign([...x.st], { [i]: 'ans' }),
        hidden: Object.assign([...x.hidden], { [i]: ok }),
        said: Object.assign([...x.said], { [i]: v.said }),
        idx: (i + 1) % LETTERS.length,
      }));
      setNote(S.saved);
      return;
    }
    patch(turn, (x) => ({ ...x, st: Object.assign([...x.st], { [i]: ok ? 'ok' : 'bad' }), said: Object.assign([...x.said], { [i]: v.said }), idx: (i + 1) % LETTERS.length }));
    if (ok) {
      ding(true);
      speak('¡Correcto!');
      setNote(S.wellDone);
    } else {
      ding(false);
      setFb({ ok, said: v.said, clue, why: explainAbc(v.said, clue) });
      setPhase('feedback');
      speak(`No. La respuesta correcta es ${clue.answers[0]}.`);
    }
  };

  const afterFeedback = () => {
    setFb(null);
    if (ps.length > 1) endTurn();
    else setPhase('play');
  };

  const finishGame = (all: PState[]) => {
    const solved = all.map((x) => ({
      ...x,
      st: x.st.map((s, i) => (s === 'ans' ? (x.hidden[i] ? 'ok' : 'bad') : s)) as St[],
    }));
    setPs(solved);
    const hits = solved.map((x) => x.st.filter((s) => s === 'ok').length);
    const best = Math.max(...hits);
    const winners = solved.filter((_, k) => hits[k] === best);
    setTable((t) =>
      t.map((row) => {
        const k = solved.findIndex((x) => x.c.id === row.id);
        return k < 0 ? row : { ...row, points: row.points + hits[k], games: row.games + 1, wins: row.wins + (winners.length === 1 && winners[0].c.id === row.id ? 1 : 0) };
      }),
    );
    if (winners.length === 1 && winners[0].c.id === 'raz' && solved.length > 1) {
      g.addXP(30);
      cheer(1.2);
    } else cheer(0.6);
    setPhase('end');
    stopSpeaking();
    speak(S.roundEnd.es);
  };

  const nextGameFrom = (n: number) => {
    setGameNo(n);
    setPs(makePlayers(n));
    setTurn(0);
    turnRef.current = 0;
    setPhase('play');
    setFb(null);
    setNote(null);
  };
  const playAgain = () => {
    setTable((t) => t.map((r) => ({ ...r, points: 0, games: 0, wins: 0 })));
    nextGameFrom(0);
  };

  // ---------- Vista ----------
  if (phase === 'end')
    return (
      <div className="screen abc-game">
        <div className="screen-head">
          <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onExit} />
          <h2>
            <Es t={S.roundEnd} /> {games > 1 && `· ${S.game.es} ${gameNo + 1}/${games}`}
          </h2>
        </div>
        <AbcResults ps={ps} />
        {games > 1 && (
          <div className="card">
            <Es t={S.standings} as="h3" />
            <StandingsTable rows={table} />
          </div>
        )}
        <div className="row wrap">
          {gameNo + 1 < games ? (
            <Btn label={S.nextGame} icon="⏭️" className="big" onClick={() => nextGameFrom(gameNo + 1)} />
          ) : (
            <>
              <Btn label={S.playAgain} icon="🔁" onClick={playAgain} />
              <Btn label={S.chooseAnother} icon="🗂️" className="ghost" onClick={onExit} />
            </>
          )}
        </div>
      </div>
    );

  return (
    <div className="screen abc-game">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onExit} />
        <Es t={S.abcTitle} as="h2" />
        <span className="pill">
          {me.round.title.es} · {check === 'now' ? S.checkNow.es : S.checkEnd.es}
          {games > 1 && ` · ${S.game.es} ${gameNo + 1}/${games}`}
        </span>
      </div>
      {ps.length > 1 && (
        <div className="abc-scores">
          {ps.map((x, k) => (
            <div key={x.c.id} className={`abc-score ${k === turn ? 'on' : ''}`} style={{ borderColor: x.c.color }}>
              <b style={{ color: x.c.color }}>{x.c.name}</b> ✅ {x.st.filter((s) => s === 'ok').length} · ⏱️ {x.left}s {x.done && '🏁'}
            </div>
          ))}
        </div>
      )}
      {phase === 'handover' ? (
        <HandOver who={me.c} onGo={() => setPhase('play')} />
      ) : (
        <div className="abc-layout">
          <Rosco ps={me} current={cur} />
          <div className="abc-panel">
            {phase === 'bot' && (
              <div className="card center">
                <div className="big-emoji">🤔</div>
                <b>{botLog || `${me.c.name} ${S.botThinking.es}`}</b>
              </div>
            )}
            {phase !== 'bot' && phase !== 'feedback' && clue && (
              <div className="card abc-clue">
                <div className="abc-letter">{clue.letter}</div>
                <Es t={letterRule(clue)} as="b" className="muted" />
                <Es t={clue.clue} as="p" className="abc-q" />
                <small className="muted">{CATS[clue.cat].es}</small>
                <div className="row wrap">
                  <Btn label={S.repeatClue} icon="🔊" className="small ghost" onClick={() => speak(readClue(clue), { force: true })} />
                </div>
              </div>
            )}
            {phase === 'play' && clue && (
              <div className="card abc-answer">
                <ConsentGate>
                  <div className="row wrap">
                    <MicButton key={`${turn}-${cur}`} game="abecedario" topic={me.round.title} question={clue.clue} onDone={(t, rec) => answer(t, rec)} maxSeconds={6} />
                    <Btn label={S.pass} icon="⏭️" className="ghost" onClick={() => answer(['pasapalabra'], null)} />
                  </div>
                </ConsentGate>
                <form
                  className="row wrap"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (typed.trim()) answer([typed], null);
                  }}
                >
                  <input className="text-in" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={S.writeAnswer.es} aria-label={S.writeAnswer.es} />
                  <Btn label={S.answer} icon="✅" className="small" disabled={!typed.trim()} />
                </form>
                <Es t={S.passHint} as="small" className="muted" />
                {note && <Es t={note} as="div" className={note === S.wellDone ? 'fb-ok' : 'hint-box'} />}
              </div>
            )}
            {phase === 'feedback' && fb && <AbcFeedback fb={fb} onNext={afterFeedback} />}
          </div>
        </div>
      )}
    </div>
  );
}

function AbcFeedback({ fb, onNext }: { fb: { said: string; clue: AbcClue; why?: Phrase }; onNext: () => void }) {
  const c = fb.clue;
  return (
    <div className="card feedback abc-fb">
      <Es t={S.wrong} as="div" className="warn" />
      <div className="fb-row">
        <Es t={S.youSaid} as="b" />: <mark className="bad">{fb.said}</mark>
      </div>
      {fb.why && <Es t={fb.why} as="p" className="fb-exp" />}
      <div className="fb-row">
        <Es t={S.correctWord} as="b" />: <Es t={{ es: c.answers[0], hy: c.hy }} className="good-word" />
        <button className="mini" onClick={() => speak(c.answers[0], { force: true })}>
          🔊 {S.listenWord.es}
        </button>
      </div>
      <Es t={c.clue} as="p" className="muted" />
      <Btn label={S.continue} icon="▶️" onClick={onNext} />
    </div>
  );
}

function AbcResults({ ps }: { ps: PState[] }) {
  const humans = ps.filter((x) => x.c.human);
  const hits = ps.map((x) => x.st.filter((s) => s === 'ok').length);
  const best = Math.max(...hits);
  const winners = ps.filter((_, k) => hits[k] === best);
  return (
    <>
      <div className="card">
        {ps.length > 1 && (
          <h3 className="center">
            {winners.length > 1 ? S.tie.es : winners[0].c.id === 'raz' ? S.youWin.es : `${S.winner.es} ${winners[0].c.name}`}
          </h3>
        )}
        <div className="rep-table-wrap">
          <table className="rep-table">
            <thead>
              <tr>
                <th />
                <th>✅ {S.hits.es}</th>
                <th>❌ {S.misses.es}</th>
                <th>⏭️ {S.passed.es}</th>
                <th>⏱️ {S.time.es}</th>
              </tr>
            </thead>
            <tbody>
              {ps.map((x, k) => (
                <tr key={x.c.id}>
                  <td style={{ color: x.c.color, fontWeight: 800 }}>{x.c.name}</td>
                  <td className="num">{hits[k]}</td>
                  <td className="num">{x.st.filter((s) => s === 'bad').length}</td>
                  <td className="num">{x.st.filter((s) => s === 'p' || s === 'pass').length}</td>
                  <td className="num">{x.left}s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {humans.map((x) => (
        <div key={x.c.id} className="card">
          <h3>
            <Es t={S.review} /> — <span style={{ color: x.c.color }}>{x.c.name}</span>
          </h3>
          <div className="abc-review">
            {x.clues.map((c, i) => (
              <details key={c.letter} className={`abc-rev st-${x.st[i]}`}>
                <summary>
                  <b className="abc-rev-l">{c.letter}</b> {x.st[i] === 'ok' ? '✅' : x.st[i] === 'bad' ? '❌' : '⏭️'} <b>{c.answers[0]}</b>
                  {x.said[i] && x.st[i] === 'bad' && (
                    <>
                      {' '}
                      — <mark className="bad">{x.said[i]}</mark>
                    </>
                  )}
                </summary>
                <Es t={c.clue} as="p" />
                <p>
                  <Es t={S.correctWord} />: <Es t={{ es: c.answers[0], hy: c.hy }} className="good-word" />{' '}
                  <button className="mini" onClick={() => speak(c.answers[0], { force: true })}>
                    🔊
                  </button>
                </p>
                {x.st[i] === 'bad' && x.said[i] && <Es t={explainAbc(x.said[i], c)} as="p" className="fb-exp" />}
                {(x.st[i] === 'p' || x.st[i] === 'pass') && <Es t={S.noAnswer} as="small" className="muted" />}
              </details>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

export const abcRoundsCount = { futbol: ABC_ROUNDS.filter((r) => r.group === 'futbol').length, otros: ABC_ROUNDS.filter((r) => r.group === 'otros').length };
