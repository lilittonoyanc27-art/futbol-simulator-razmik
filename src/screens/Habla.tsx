import { useEffect, useMemo, useRef, useState } from 'react';
import { Btn, Es } from '../components/Es';
import { V } from '../i18n/voiceUi';
import { p, Phrase, UI } from '../i18n/ui';
import { speak } from '../audio/speech';
import { Cefr, useGame } from '../store';
import { ORAL, OralScene, questionsFor } from '../data/oral';
import { Recording, getTeacherAudio } from '../voice/db';
import { useVoice, TeacherTopic, SessionReport } from '../voice/store';
import { ConsentGate, Feedback, VoiceAnswer } from '../voice/VoiceAnswer';
import { Talk3D, ttsSpeaking, TalkChar } from '../voice/Talk3D';
import { serverStatus } from '../voice/ai';

export type Mode = 'guided' | 'free' | 'exam';

/** Escena jugable: situación predefinida, tema del profesor o repaso. */
export type PlayScene = {
  id: string;
  icon: string;
  title: Phrase;
  char: TalkChar & { role: Phrase };
  greeting: Phrase;
  sign: string;
  bg: string;
  floor: string;
  questions: Phrase[];
  audio?: Record<string, string>; // pregunta.es → id del audio grabado por el profesor
};

export const COACH_CHAR = { name: 'Entrenador Javier', role: p('Entrenador', 'Մարզիչ'), shirt: '#0b1d3a', shorts: '#0b1d3a', skin: '#d9a47e', hair: '#555', coach: true };

export function fromOral(s: OralScene, level: Cefr): PlayScene {
  return { id: s.id, icon: s.icon, title: s.title, char: s.char, greeting: s.greeting, sign: s.sign, bg: s.bg, floor: s.floor, questions: questionsFor(s, level) };
}

export function fromTopic(t: TeacherTopic, level?: Cefr): PlayScene {
  const qs = level ? [...t.questions.filter((q) => q.level === level), ...t.questions.filter((q) => q.level !== level)] : t.questions;
  const audio: Record<string, string> = {};
  for (const q of t.questions) if (q.audioId) audio[q.q.es] = q.audioId;
  return {
    id: 'topic-' + t.id,
    icon: t.icon,
    title: t.title,
    char: { ...COACH_CHAR, name: t.character || COACH_CHAR.name },
    greeting: p('Hola, Raz. Vamos a practicar.', 'Բարև, Ռա՛զ։ Եկ պարապենք։'),
    sign: t.title.es.toUpperCase(),
    bg: '#dfe6e9',
    floor: '#2f9a44',
    questions: qs.map((q) => q.q),
    audio,
  };
}

// ---------- Lista de situaciones ----------
export function HablaHub({ onStart, onBack, go }: { onStart: (s: PlayScene, mode: Mode) => void; onBack: () => void; go: (s: 'recordings' | 'errors' | 'teacher') => void }) {
  const g = useGame();
  const topics = useVoice((s) => s.topics);
  const [mode, setMode] = useState<Mode>('guided');
  const modes: { id: Mode; label: Phrase; desc: Phrase; icon: string }[] = [
    { id: 'guided', label: V.modeGuided, desc: V.modeGuidedDesc, icon: '🧭' },
    { id: 'free', label: V.modeFree, desc: V.modeFreeDesc, icon: '🗣️' },
    { id: 'exam', label: V.modeExam, desc: V.modeExamDesc, icon: '📝' },
  ];
  return (
    <div className="screen habla">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onBack} />
        <Es t={V.hablaTitle} as="h1" />
      </div>
      <div className="row wrap">
        <Btn label={V.myRecordings} icon="🎧" className="small" onClick={() => go('recordings')} />
        <Btn label={V.myErrors} icon="🧩" className="small" onClick={() => go('errors')} />
        <Btn label={V.teacher} icon="👩‍🏫" className="small" onClick={() => go('teacher')} />
      </div>
      <div className="card">
        <div className="mode-pick">
          {modes.map((m) => (
            <button key={m.id} className={`mode-opt ${mode === m.id ? 'on' : ''}`} onClick={() => setMode(m.id)}>
              <span className="big">{m.icon}</span>
              <b>{m.label.es}</b>
              <small>{m.desc.es}</small>
            </button>
          ))}
        </div>
        <div className="cefr-pick">
          <Es t={V.levelLabel} />:
          {(['A1', 'A2', 'B1', 'B2'] as Cefr[]).map((c) => (
            <button key={c} className={`cefr cefr-${c} ${g.cefr === c ? 'on' : ''}`} onClick={() => g.setCefr(c)}>
              {c}
            </button>
          ))}
        </div>
        <Es t={V.perScene} as="small" className="muted" />
      </div>
      <div className="scene-grid">
        {ORAL.map((s) => (
          <div key={s.id} className="scene-card">
            <div className="big-emoji">{s.icon}</div>
            <Es t={s.title} as="b" />
            <Es t={s.desc} as="small" />
            <Btn label={V.start} icon="▶️" className="primary small" onClick={() => onStart(fromOral(s, g.cefr), mode)} />
          </div>
        ))}
      </div>
      {topics.length > 0 && (
        <>
          <Es t={V.myTopicsLabel} as="h2" />
          <div className="scene-grid">
            {topics.map((t) => (
              <div key={t.id} className="scene-card">
                <div className="big-emoji">{t.icon}</div>
                <Es t={t.title} as="b" />
                <small>
                  {t.questions.length} <Es t={V.questions} />
                </small>
                <Btn label={V.start} icon="▶️" className="primary small" disabled={!t.questions.length} onClick={() => onStart(fromTopic(t, g.cefr), mode)} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Recomendaciones por tipo de error ----------
const RECS: Record<string, Phrase> = {
  'gramática': p('Repasa la estructura de la frase: sujeto + verbo + complemento.', 'Կրկնի՛ր նախադասության կառուցվածքը․ ենթակա + բայ + լրացում։'),
  'conjugación': p('Practica la conjugación de los verbos irregulares (ser, ir, tener, hacer).', 'Պարապի՛ր անկանոն բայերի խոնարհումը (ser, ir, tener, hacer)։'),
  'tiempo verbal': p('Fíjate en las palabras de tiempo: «ayer» pide indefinido, «hoy» pide perfecto, «mañana» pide futuro.', 'Ուշադրություն դարձրու ժամանակի բառերին․ «ayer»՝ indefinido, «hoy»՝ perfecto, «mañana»՝ ապառնի։'),
  'artículo': p('Aprende cada palabra nueva con su artículo: el balón, la portería.', 'Յուրաքանչյուր նոր բառ սովորի՛ր իր հոդով․ el balón, la portería։'),
  'preposición': p('Repasa las preposiciones más usadas: a, en, de, con, para, por.', 'Կրկնի՛ր ամենագործածական նախդիրները․ a, en, de, con, para, por։'),
  'concordancia': p('Comprueba que el adjetivo tiene el mismo género y número que el sustantivo.', 'Ստուգի՛ր, որ ածականը նույն սեռն ու թիվն ունի, ինչ գոյականը։'),
  'orden de palabras': p('En español el adjetivo va normalmente después del sustantivo.', 'Իսպաներենում ածականը սովորաբար գալիս է գոյականից հետո։'),
  'vocabulario': p('Usa la sección Aprender para ampliar tu vocabulario de fútbol.', 'Օգտագործի՛ր «Սովորել» բաժինը ֆուտբոլային բառապաշարդ ընդլայնելու համար։'),
  'naturalidad': p('Escucha las respuestas corregidas y repítelas en voz alta.', 'Լսի՛ր ուղղված պատասխանները և կրկնի՛ր դրանք բարձրաձայն։'),
};
const REC_SHORT = p('Intenta responder con frases más largas y completas.', 'Փորձի՛ր պատասխանել ավելի երկար և ամբողջական նախադասություններով։');
const REC_COMPRE = p('Escucha la pregunta dos veces antes de responder y usa «Ver traducción» si hace falta.', 'Լսի՛ր հարցը երկու անգամ պատասխանելուց առաջ և անհրաժեշտության դեպքում օգտագործի՛ր «Տեսնել թարգմանությունը»։');
const REC_GOOD = p('¡Muy buen trabajo! Prueba el siguiente nivel.', 'Շատ լավ աշխատանք է։ Փորձի՛ր հաջորդ մակարդակը։');

const countWords = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

export function buildReport(scene: PlayScene, mode: Mode, level: Cefr, recs: Recording[]): SessionReport {
  const analyzed = recs.filter((r) => r.analysis);
  const errorTypes: Record<string, number> = {};
  const seen = new Set<string>();
  const newWords: Phrase[] = [];
  for (const r of analyzed) {
    for (const e of r.analysis!.errors) errorTypes[e.type] = (errorTypes[e.type] || 0) + 1;
    for (const w of r.analysis!.new_words) if (!seen.has(w.es)) (seen.add(w.es), newWords.push(w));
  }
  return {
    id: `${Date.now()}`,
    date: Date.now(),
    topic: scene.title,
    mode,
    level,
    answers: recs.length,
    analyzed: analyzed.length,
    correct: analyzed.filter((r) => r.analysis!.verdict === 'correct').length,
    grammarOk: analyzed.filter((r) => r.analysis!.grammar_ok).length,
    vocabOk: analyzed.filter((r) => r.analysis!.vocabulary_ok).length,
    understood: analyzed.filter((r) => r.analysis!.answers_question).length,
    words: recs.reduce((n, r) => n + countWords(r.transcript), 0),
    seconds: recs.filter((r) => r.source !== 'typed').reduce((n, r) => n + r.duration, 0),
    errorTypes,
    newWords: newWords.slice(0, 12),
    recordingIds: recs.map((r) => r.id),
  };
}

function pct(a: number, b: number) {
  return b ? Math.round((a / b) * 100) : null;
}

export function ReportView({ rep, recs, onClose }: { rep: SessionReport; recs: Recording[]; onClose: () => void }) {
  const wordsSpoken = recs.filter((r) => r.source !== 'typed').reduce((n, r) => n + countWords(r.transcript), 0);
  const wpm = rep.seconds > 3 ? Math.round(wordsSpoken / (rep.seconds / 60)) : null;
  const perAnswer = rep.answers ? (rep.words / rep.answers).toFixed(1) : '0';
  const types = Object.entries(rep.errorTypes).sort((a, b) => b[1] - a[1]);
  const recsList: Phrase[] = [];
  for (const [t] of types.slice(0, 3)) if (RECS[t]) recsList.push(RECS[t]);
  if (rep.answers && rep.words / rep.answers < 4) recsList.push(REC_SHORT);
  if (rep.analyzed && rep.understood < rep.analyzed) recsList.push(REC_COMPRE);
  if (!recsList.length && rep.analyzed) recsList.push(REC_GOOD);
  const rows: [Phrase, number | null][] = [
    [V.grammar, pct(rep.grammarOk, rep.analyzed)],
    [V.vocabulary, pct(rep.vocabOk, rep.analyzed)],
    [V.comprehension, pct(rep.understood, rep.analyzed)],
  ];
  return (
    <div className="card report">
      <Es t={V.report} as="h2" />
      <div className="muted">
        <Es t={rep.topic} /> · {rep.level}
      </div>
      <table className="rep-table">
        <tbody>
          {rows.map(([l, v]) => (
            <tr key={l.es}>
              <td>
                <Es t={l} />
              </td>
              <td>{v === null ? '—' : <div className="bar small"><div style={{ width: `${v}%` }} /></div>}</td>
              <td className="num">{v === null ? '—' : `${v}%`}</td>
            </tr>
          ))}
          <tr>
            <td>
              <Es t={V.fluency} />
            </td>
            <td colSpan={2}>
              {perAnswer} <Es t={V.wordsPerAnswer} />
              {wpm !== null && (
                <>
                  {' · '}
                  {wpm} <Es t={V.wordsPerMinute} />
                </>
              )}
            </td>
          </tr>
          <tr>
            <td>
              <Es t={V.pronunciation} />
            </td>
            <td colSpan={2}>
              <Es t={V.pronunciationNA} as="small" className="muted" />
            </td>
          </tr>
          <tr>
            <td>
              <Es t={V.correctAnswers} />
            </td>
            <td colSpan={2}>
              {rep.correct} / {rep.analyzed}
              {rep.answers > rep.analyzed && (
                <small className="muted">
                  {' '}
                  · {rep.answers - rep.analyzed} <Es t={V.notReviewed} />
                </small>
              )}
            </td>
          </tr>
        </tbody>
      </table>
      <details>
        <summary>
          <Es t={V.criteria} />
        </summary>
        <Es t={V.criteriaText} as="p" className="muted" />
      </details>
      <Es t={V.frequentErrors} as="h3" />
      {types.length ? (
        <div className="chips">
          {types.map(([t, n]) => (
            <span key={t} className="chip">
              {t} × {n}
            </span>
          ))}
        </div>
      ) : (
        <Es t={V.noErrors} as="p" className="muted" />
      )}
      {rep.newWords.length > 0 && (
        <>
          <Es t={V.newWords} as="h3" />
          <div className="chips">
            {rep.newWords.map((w) => (
              <Es key={w.es} t={w} className="chip" speakOnClick />
            ))}
          </div>
        </>
      )}
      {recsList.length > 0 && (
        <>
          <Es t={V.recommendations} as="h3" />
          <ul>
            {recsList.map((r) => (
              <li key={r.es}>
                <Es t={r} />
              </li>
            ))}
          </ul>
        </>
      )}
      <Es t={V.answers} as="h3" />
      {recs.map((r) => (
        <details key={r.id} className="ans-item">
          <summary>
            {r.analysis?.verdict === 'correct' ? '✅' : r.analysis ? '✏️' : '⏳'} <Es t={r.question} />
          </summary>
          <Feedback rec={r} />
        </details>
      ))}
      <Btn label={UI.back} icon="⬅️" className="primary" onClick={onClose} />
    </div>
  );
}

// ---------- Sesión de conversación ----------
type Line = { who: 'npc' | 'raz'; t: Phrase };

export function HablaSession({ scene, mode: initialMode, level, onExit, examCount = 8 }: { scene: PlayScene; mode: Mode; level: Cefr; onExit: () => void; examCount?: number }) {
  const g = useGame();
  const correction = useVoice((s) => s.correction);
  const addFailed = useVoice((s) => s.addFailed);
  const addReport = useVoice((s) => s.addReport);
  const [mode, setMode] = useState<Mode>(initialMode);
  const questions = useMemo(() => (initialMode === 'exam' ? scene.questions.slice(0, examCount) : scene.questions), [scene, initialMode, examCount]);
  const [qi, setQi] = useState(0);
  const [current, setCurrent] = useState<Phrase>(questions[0]);
  const [lines, setLines] = useState<Line[]>([]);
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<'ask' | 'answered' | 'report'>('ask');
  const [last, setLast] = useState<Recording | null>(null);
  const [retry, setRetry] = useState<{ firstId: string; attempt: number } | null>(null);
  const [showHy, setShowHy] = useState(false);
  const [aiOn, setAiOn] = useState(false);
  const answers = useRef<Map<number, Recording>>(new Map());
  const [rep, setRep] = useState<SessionReport | null>(null);
  const audioPlaying = useRef(false);
  const defer = mode === 'exam' || correction === 'end';

  useEffect(() => {
    serverStatus().then((s) => setAiOn(s.ai));
  }, []);

  const say = async (t: Phrase) => {
    const id = scene.audio?.[t.es];
    if (id) {
      const a = await getTeacherAudio(id).catch(() => undefined);
      if (a) {
        const url = URL.createObjectURL(a.blob);
        const el = new Audio(url);
        audioPlaying.current = true;
        el.onended = el.onerror = () => {
          audioPlaying.current = false;
          URL.revokeObjectURL(url);
        };
        el.play().catch(() => (audioPlaying.current = false));
        return;
      }
    }
    speak(t.es);
  };

  const ask = (t: Phrase, intro?: Phrase) => {
    setCurrent(t);
    setShowHy(false);
    setLines((l) => [...l, ...(intro ? [{ who: 'npc' as const, t: intro }] : []), { who: 'npc', t }]);
    if (intro) speak(intro.es).then(() => say(t));
    else say(t);
  };

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    ask(questions[0], scene.greeting);
  }, []);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const history = lines.slice(-10).map((l) => ({ who: l.who, text: l.t.es }));

  const onResult = (rec: Recording) => {
    answers.current.set(turn, rec);
    setLast(rec);
    setLines((l) => [...l, { who: 'raz', t: { es: rec.transcript, hy: rec.analysis?.corrected_hy || '' } }]);
    g.addXP(rec.analysis?.verdict === 'correct' ? 15 : 8);
    g.stat('speakAttempts');
    if (rec.analysis?.verdict === 'correct') g.stat('speakSuccess');
    if (!rec.analysis || rec.analysis.verdict !== 'correct')
      addFailed({ key: scene.id + '|' + current.es, topic: scene.title, topicId: scene.id, q: current, date: Date.now() });
    if (mode === 'exam') {
      setTimeout(() => nextStarter(), 900);
      return;
    }
    setPhase('answered');
    if (rec.analysis?.reply_es && !defer) setTimeout(() => speak(rec.analysis!.reply_es), rec.analysis.verdict === 'correct' ? 400 : 1600);
  };

  const finish = () => {
    const recs = [...answers.current.values()];
    const r = buildReport(scene, mode, level, recs);
    if (recs.length) addReport(r);
    setRep(r);
    setPhase('report');
    speak('¡Buen trabajo, Raz!');
  };

  const nextStarter = () => {
    setRetry(null);
    const n = qi + 1;
    if (n >= questions.length || (mode === 'exam' && n >= examCount)) return finish();
    setQi(n);
    setTurn((t) => t + 1);
    setPhase('ask');
    ask(questions[n]);
  };

  const continueReply = (free = false) => {
    if (!last?.analysis?.reply_es) return nextStarter();
    if (free) setMode('free');
    setRetry(null);
    setTurn((t) => t + 1);
    setPhase('ask');
    ask({ es: last.analysis.reply_es, hy: last.analysis.reply_hy });
  };

  const tryAgain = () => {
    if (!last) return;
    setRetry({ firstId: last.firstId || last.id, attempt: (last.attempt || 1) + 1 });
    setTurn((t) => t + 1);
    setPhase('ask');
    say(current);
  };

  const speaking = () => (ttsSpeaking() || audioPlaying.current ? 'npc' : null);

  if (phase === 'report' && rep)
    return (
      <div className="screen habla">
        <ReportView rep={rep} recs={[...answers.current.values()]} onClose={onExit} />
      </div>
    );

  return (
    <div className="screen habla-session">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onExit} />
        <Es t={scene.title} as="h2" />
        <span className="pill">
          {mode === 'exam' ? V.modeExam.es : mode === 'free' ? V.modeFree.es : V.modeGuided.es} · {level} · <Es t={V.question} /> {Math.min(qi + 1, questions.length)}/{mode === 'exam' ? Math.min(examCount, questions.length) : questions.length}
        </span>
      </div>
      <div className="talk-layout">
        <div className="talk-3d">
          <Talk3D char={scene.char} sign={scene.sign} bg={scene.bg} floor={scene.floor} speaking={speaking} />
          <div className="subtitle">
            <b>{scene.char.name}:</b> <Es t={current} />
            {showHy && (
              <div className="phrase-hy" lang="hy">
                🇦🇲 {current.hy}
              </div>
            )}
          </div>
        </div>
        <div className="talk-panel">
          <div className="row wrap">
            <Btn label={V.listenQuestion} icon="🔊" className="small" onClick={() => say(current)} />
            <Btn label={V.repeatQuestion} icon="🐢" className="small" onClick={() => speak(current.es, { rate: 0.7, force: true })} />
            <Btn label={showHy ? V.hideTranslation : V.seeTranslation} icon="🇦🇲" className="small" onClick={() => setShowHy(!showHy)} />
          </div>
          <div className="chat-log" ref={logRef}>
            {lines.slice(-6).map((l, i) => (
              <div key={i} className={`bubble ${l.who}`}>
                {l.who === 'npc' ? <Es t={l.t} /> : <span>{l.t.es}</span>}
              </div>
            ))}
          </div>
          <ConsentGate>
            {phase === 'ask' && (
              <VoiceAnswer
                key={turn}
                game="habla"
                topic={scene.title}
                character={`${scene.char.name} (${scene.char.role.es})`}
                question={current}
                level={level}
                mode={mode}
                history={history}
                defer={defer}
                showHint={mode !== 'exam'}
                firstId={retry?.firstId}
                attempt={retry?.attempt}
                onResult={onResult}
              />
            )}
            {phase === 'answered' && last && (
              <>
                {!defer && <Feedback rec={last} />}
                {defer && <Es t={V.deferred} as="p" className="muted" />}
                {last.analysis?.reply_es && !defer && (
                  <div className="bubble npc">
                    <b>{scene.char.name}:</b> <Es t={{ es: last.analysis.reply_es, hy: last.analysis.reply_hy }} />
                  </div>
                )}
                {!aiOn && <Es t={V.noAiReply} as="small" className="muted" />}
                <div className="row wrap">
                  {last.analysis?.reply_es && <Btn label={V.reply} icon="💬" className="primary" onClick={() => continueReply(false)} />}
                  <Btn label={V.nextQuestion} icon="⏭️" className={last.analysis?.reply_es ? '' : 'primary'} onClick={nextStarter} />
                  {last.analysis?.reply_es && mode !== 'free' && <Btn label={V.freeTalk} icon="🗣️" onClick={() => continueReply(true)} />}
                  <Btn label={V.tryAgain} icon="🔁" onClick={tryAgain} />
                  <Btn label={V.finish} icon="🏁" className="ghost" onClick={finish} />
                </div>
              </>
            )}
            {phase === 'ask' && mode === 'exam' && answers.current.size > 0 && <Btn label={V.finish} icon="🏁" className="ghost small" onClick={finish} />}
          </ConsentGate>
        </div>
      </div>
    </div>
  );
}
