import { useEffect, useMemo, useRef, useState } from 'react';
import { Btn, Es } from '../components/Es';
import { V } from '../i18n/voiceUi';
import { p, Phrase, UI } from '../i18n/ui';
import { speak } from '../audio/speech';
import { ding } from '../audio/sfx';
import { Cefr, useGame } from '../store';
import { ORAL } from '../data/oral';
import {
  Recording,
  deleteAllRecordings,
  deleteRecording,
  deleteTeacherAudio,
  downloadBlob,
  extFor,
  listRecordings,
  newId,
  onRecordingsChange,
  saveTeacherAudio,
  updateRecording,
} from '../voice/db';
import { useVoice, normText, TeacherTopic, ErrItem } from '../voice/store';
import { Feedback, MicButton, useBlobUrl, Waveform } from '../voice/VoiceAnswer';
import { VoiceRecorder } from '../voice/recorder';
import { serverStatus, translateTexts, ServerStatus } from '../voice/ai';
import { COACH_CHAR, fromOral, fromTopic, Mode, PlayScene } from './Habla';

const GAME_NAMES: Record<string, Phrase> = {
  habla: p('Habla con RAZ', 'Խոսի՛ր ՌԱԶ-ի հետ'),
  abecedario: p('Vuelta al abecedario', 'Այբուբենի շրջան'),
  ruleta: p('La ruleta del gol', 'Գոլի անիվը'),
  errores: p('Mis errores', 'Իմ սխալները'),
  juegos: p('Juegos de fútbol', 'Ֆուտբոլային խաղեր'),
};
export const gameName = (g: string) => GAME_NAMES[g] || GAME_NAMES.juegos;

function resultOf(r: Recording): Phrase {
  if (r.word) return r.word.ok ? V.resultCorrect : V.resultErrors;
  if (r.teacher?.score !== undefined) return V.reviewed;
  if (!r.analysis) return V.resultPending;
  if (r.analysis.verdict === 'correct') return V.resultCorrect;
  if (r.analysis.verdict === 'unclear') return V.resultUnclear;
  return V.resultErrors;
}

function useRecordings() {
  const [list, setList] = useState<Recording[] | null>(null);
  useEffect(() => {
    const load = () => listRecordings().then(setList).catch(() => setList([]));
    load();
    return onRecordingsChange(load);
  }, []);
  return list;
}

// ---------- Una grabación ----------
function RecItem({ r, teacher, all }: { r: Recording; teacher: boolean; all: Recording[] }) {
  const url = useBlobUrl(r.audio);
  const [confirm, setConfirm] = useState(false);
  const [score, setScore] = useState(r.teacher?.score?.toString() ?? '');
  const [comment, setComment] = useState(r.teacher?.comment ?? '');
  const [corr, setCorr] = useState(r.teacher?.corrected ?? r.analysis?.corrected ?? '');
  const [cmp, setCmp] = useState(false);
  const family = all.filter((x) => (x.firstId || x.id) === (r.firstId || r.id)).sort((a, b) => a.attempt - b.attempt);
  return (
    <div className="card rec-item">
      <div className="rec-head">
        <small className="muted">{new Date(r.date).toLocaleString('es-ES')}</small>
        <Es t={gameName(r.game)} as="small" className="pill" />
        <Es t={r.topic} as="b" />
        <span className={`pill res-${r.analysis?.verdict || (r.word ? (r.word.ok ? 'correct' : 'errors') : 'pending')}`}>{resultOf(r).es}</span>
        {r.attempt > 1 && (
          <span className="pill">
            <Es t={V.attempt} /> {r.attempt}
          </span>
        )}
      </div>
      <div>
        💬 <Es t={r.question} />
      </div>
      {url && <audio src={url} controls preload="metadata" />}
      <div className="fb-text">🗣️ {r.transcript || '—'}</div>
      {r.word && (
        <div>
          ✔️ <b>{r.word.expected}</b>
        </div>
      )}
      {!r.word && (
        <details>
          <summary>
            <Es t={V.seeExplanation} />
          </summary>
          <Feedback rec={r} />
        </details>
      )}
      {family.length > 1 && (
        <>
          <Btn label={V.compare} icon="⚖️" className="small" onClick={() => setCmp(!cmp)} />
          {cmp && (
            <div className="compare">
              {family.map((f) => (
                <CompareCol key={f.id} r={f} />
              ))}
            </div>
          )}
        </>
      )}
      {teacher && (
        <div className="teacher-box">
          <label className="field">
            <Es t={V.teacherScore} />
            <input inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value.replace(/[^\d]/g, '').slice(0, 2))} />
          </label>
          <label className="field">
            <Es t={V.teacherCorrection} />
            <textarea rows={2} value={corr} onChange={(e) => setCorr(e.target.value)} />
          </label>
          <label className="field">
            <Es t={V.teacherComment} />
            <textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
          <Btn
            label={V.save}
            icon="💾"
            className="primary small"
            onClick={() =>
              updateRecording(r.id, {
                teacher: { score: score === '' ? undefined : Math.min(10, +score), comment: comment.trim() || undefined, corrected: corr.trim() && corr.trim() !== r.analysis?.corrected ? corr.trim() : undefined, reviewed: Date.now() },
              })
            }
          />
        </div>
      )}
      <div className="row wrap">
        {r.audio && <Btn label={V.download} icon="💾" className="small" onClick={() => downloadBlob(r.audio!, `raz7-${new Date(r.date).toISOString().slice(0, 10)}-${r.id}.${extFor(r.mime)}`)} />}
        {!confirm ? (
          <Btn label={V.delete} icon="🗑️" className="small ghost" onClick={() => setConfirm(true)} />
        ) : (
          <>
            <Es t={V.confirmDelete} />
            <Btn label={UI.yes} className="small danger" onClick={() => deleteRecording(r.id)} />
            <Btn label={UI.no} className="small" onClick={() => setConfirm(false)} />
          </>
        )}
      </div>
    </div>
  );
}

function CompareCol({ r }: { r: Recording }) {
  const url = useBlobUrl(r.audio);
  return (
    <div className="cmp-col">
      <Es t={r.attempt > 1 ? V.secondAttempt : V.firstAttempt} as="b" /> <small>#{r.attempt}</small>
      {url && <audio src={url} controls preload="metadata" />}
      <div className="fb-text">{r.transcript}</div>
      <small className="pill">{resultOf(r).es}</small>
      {r.analysis && r.analysis.errors.length > 0 && <small>✏️ {r.analysis.errors.map((e) => `${e.wrong} → ${e.right}`).join(' · ')}</small>}
    </div>
  );
}

export function Recordings({ onBack, teacher = false }: { onBack: () => void; teacher?: boolean }) {
  const list = useRecordings();
  const [filter, setFilter] = useState('all');
  const [confirmAll, setConfirmAll] = useState(false);
  const games = useMemo(() => [...new Set((list || []).map((r) => r.game))], [list]);
  const shown = (list || []).filter((r) => filter === 'all' || r.game === filter);
  return (
    <div className="screen voice-tools">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onBack} />
        <Es t={teacher ? V.reviewRecordings : V.myRecordings} as="h1" />
      </div>
      <div className="row wrap">
        <button className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>
          {V.filterAll.es}
        </button>
        {games.map((g) => (
          <button key={g} className={`chip ${filter === g ? 'on' : ''}`} onClick={() => setFilter(g)}>
            {gameName(g).es}
          </button>
        ))}
      </div>
      {list === null && <p className="muted">⏳</p>}
      {list && !list.length && <Es t={V.noRecordings} as="p" className="muted" />}
      {shown.map((r) => (
        <RecItem key={r.id} r={r} teacher={teacher} all={list || []} />
      ))}
      {list && list.length > 0 && (
        <div className="row wrap">
          {!confirmAll ? (
            <Btn label={V.deleteAll} icon="🗑️" className="danger small" onClick={() => setConfirmAll(true)} />
          ) : (
            <>
              <Es t={V.confirmDeleteAll} />
              <Btn label={UI.yes} className="danger small" onClick={() => deleteAllRecordings().then(() => setConfirmAll(false))} />
              <Btn label={UI.no} className="small" onClick={() => setConfirmAll(false)} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Mis errores ----------
function fixOk(answer: string, e: ErrItem) {
  const a = ` ${normText(answer)} `;
  const right = normText(e.right);
  const wrong = normText(e.wrong);
  if (!right) return false;
  const hasRight = a.includes(` ${right} `);
  const wrongInRight = ` ${right} `.includes(` ${wrong} `);
  const hasWrong = wrong && !wrongInRight && a.includes(` ${wrong} `);
  return hasRight && !hasWrong;
}

function ErrorPractice({ items: initial, onDone }: { items: ErrItem[]; onDone: () => void }) {
  const [items] = useState(initial);
  const practice = useVoice((s) => s.practiceError);
  const g = useGame();
  const [i, setI] = useState(0);
  const [text, setText] = useState('');
  const [res, setRes] = useState<null | boolean>(null);
  const e = items[i];
  if (!e) return null;
  const check = (t: string) => {
    const ok = fixOk(t, e);
    setRes(ok);
    practice(e.id, ok);
    ding(ok);
    if (ok) g.addXP(10);
  };
  const next = () => {
    setText('');
    setRes(null);
    if (i + 1 >= items.length) onDone();
    else setI(i + 1);
  };
  return (
    <div className="card">
      <small className="muted">
        {i + 1} / {items.length}
      </small>
      <Es t={V.fixSentence} as="p" />
      <div className="fb-text big">
        <mark className="bad">{e.wrong}</mark> — <i>{e.sentence}</i>
      </div>
      <small className="pill">{e.type}</small>
      <div className="row">
        <input className="text-in" value={text} placeholder={V.typeHere.es} onChange={(ev) => setText(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && check(text)} />
        <MicButton
          game="errores"
          topic={V.myErrors}
          question={{ es: e.sentence, hy: '' }}
          onDone={(ts) => {
            if (!ts.length) return;
            const best = ts.find((t) => fixOk(t, e)) || ts[0];
            setText(best);
            check(best);
          }}
          small
        />
        <Btn label={V.check} icon="✅" className="primary small" disabled={!text.trim()} onClick={() => check(text)} />
      </div>
      {res !== null && (
        <div className={res ? 'fb-ok' : 'fb-errors'}>
          <Es t={res ? V.wellDone : V.notYet} as="b" />
          <div>
            <mark className="good">{e.corrected}</mark>{' '}
            <button className="mini" onClick={() => speak(e.corrected, { force: true })}>
              🔊
            </button>
          </div>
          <div className="fb-exp">🇪🇸 {e.es}</div>
          <div className="fb-exp" lang="hy">
            🇦🇲 {e.hy}
          </div>
          <Btn label={UI.next} icon="⏭️" className="small" onClick={next} />
        </div>
      )}
    </div>
  );
}

export function ErrorsScreen({ onBack }: { onBack: () => void }) {
  const errors = useVoice((s) => s.errors);
  const remove = useVoice((s) => s.removeError);
  const [practicing, setPracticing] = useState(false);
  const todo = errors.filter((e) => e.fixed < 2).slice(0, 10);
  return (
    <div className="screen voice-tools">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onBack} />
        <Es t={V.myErrors} as="h1" />
      </div>
      {!errors.length && <Es t={V.noErrorsYet} as="p" className="muted" />}
      {practicing ? (
        <ErrorPractice items={todo} onDone={() => setPracticing(false)} />
      ) : (
        todo.length > 0 && <Btn label={V.practiceErrors} icon="🎯" className="primary" onClick={() => setPracticing(true)} />
      )}
      {!practicing &&
        errors.map((e) => (
          <div key={e.id} className="card err-item">
            <div>
              <mark className="bad">{e.wrong}</mark> → <mark className="good">{e.right}</mark>{' '}
              <button className="mini" onClick={() => speak(e.right, { force: true })}>
                🔊
              </button>{' '}
              <small className="pill">{e.type}</small> <small className="muted">× {e.seen}</small> {e.fixed >= 2 && <Es t={V.mastered} as="small" className="pill ok" />}
            </div>
            <div className="muted">
              «{e.sentence}» → «{e.corrected}»
            </div>
            <div className="fb-exp">🇪🇸 {e.es}</div>
            <div className="fb-exp" lang="hy">
              🇦🇲 {e.hy}
            </div>
            <button className="mini" onClick={() => remove(e.id)}>
              🗑️
            </button>
          </div>
        ))}
    </div>
  );
}

// ---------- Modo profesor ----------
function TopicEditor({ topic, ai, onClose }: { topic: TeacherTopic; ai: boolean; onClose: () => void }) {
  const save = useVoice((s) => s.saveTopic);
  const del = useVoice((s) => s.deleteTopic);
  const [t, setT] = useState<TeacherTopic>(topic);
  const [es, setEs] = useState('');
  const [hy, setHy] = useState('');
  const [lvl, setLvl] = useState<Cefr>('A1');
  const [busy, setBusy] = useState(false);
  const [recFor, setRecFor] = useState<string | null>(null);
  const recRef = useRef<VoiceRecorder | null>(null);

  const translate = async () => {
    if (!es.trim()) return;
    setBusy(true);
    const r = await translateTexts([es.trim()]);
    if (r.ok) setHy(r.data.hy[0]);
    setBusy(false);
  };
  const add = () => {
    if (!es.trim()) return;
    setT({ ...t, questions: [...t.questions, { id: newId(), q: { es: es.trim(), hy: hy.trim() || '—' }, level: lvl }] });
    setEs('');
    setHy('');
  };
  const startVoice = async (qid: string) => {
    const r = new VoiceRecorder();
    const ok = await r.start({ recognize: false, maxSeconds: 20 });
    if (!ok.ok) return;
    recRef.current = r;
    setRecFor(qid);
  };
  const stopVoice = async () => {
    const r = recRef.current;
    if (!r || !recFor) return;
    const res = await r.stop();
    const audioId = 'q-' + recFor;
    await saveTeacherAudio({ id: audioId, blob: res.blob, mime: res.mime });
    setT((x) => ({ ...x, questions: x.questions.map((q) => (q.id === recFor ? { ...q, audioId } : q)) }));
    recRef.current = null;
    setRecFor(null);
  };
  return (
    <div className="card topic-editor">
      <label className="field">
        <Es t={V.topicTitle} />
        <input value={t.title.es} onChange={(e) => setT({ ...t, title: { ...t.title, es: e.target.value } })} />
      </label>
      <label className="field">
        <Es t={V.topicTitleHy} />
        <input value={t.title.hy} onChange={(e) => setT({ ...t, title: { ...t.title, hy: e.target.value } })} lang="hy" />
      </label>
      <label className="field">
        <Es t={V.characterName} />
        <input value={t.character} onChange={(e) => setT({ ...t, character: e.target.value })} />
      </label>
      <ol>
        {t.questions.map((q) => (
          <li key={q.id}>
            <span className="pill">{q.level}</span> <Es t={q.q} speakOnClick />
            {q.audioId ? ' 🎙️' : ''}{' '}
            {recFor === q.id ? (
              <button className="mini danger" onClick={stopVoice}>
                ⏹ {V.stop.es}
              </button>
            ) : (
              <button className="mini" disabled={!!recFor} onClick={() => startVoice(q.id)}>
                🎙️ {V.recordQuestion.es}
              </button>
            )}
            {q.audioId && (
              <button
                className="mini"
                onClick={() => {
                  deleteTeacherAudio(q.audioId!);
                  setT({ ...t, questions: t.questions.map((x) => (x.id === q.id ? { ...x, audioId: undefined } : x)) });
                }}
              >
                {V.deleteVoice.es}
              </button>
            )}
            <button className="mini" onClick={() => setT({ ...t, questions: t.questions.filter((x) => x.id !== q.id) })}>
              🗑️
            </button>
          </li>
        ))}
      </ol>
      {recFor && <Waveform rec={recRef.current} />}
      <div className="q-add">
        <input placeholder={V.questionEs.es} value={es} onChange={(e) => setEs(e.target.value)} />
        <input placeholder={V.questionHy.es} value={hy} onChange={(e) => setHy(e.target.value)} lang="hy" />
        <select value={lvl} onChange={(e) => setLvl(e.target.value as Cefr)}>
          {(['A1', 'A2', 'B1', 'B2'] as Cefr[]).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        {ai && <Btn label={V.autoTranslate} icon="🇦🇲" className="small" disabled={busy || !es.trim()} onClick={translate} />}
        <Btn label={V.addQuestion} icon="➕" className="small" disabled={!es.trim()} onClick={add} />
      </div>
      <div className="row wrap">
        <Btn
          label={V.save}
          icon="💾"
          className="primary"
          disabled={!t.title.es.trim()}
          onClick={() => {
            save({ ...t, title: { es: t.title.es.trim(), hy: t.title.hy.trim() || t.title.es.trim() } });
            onClose();
          }}
        />
        <Btn
          label={V.deleteTopic}
          icon="🗑️"
          className="ghost"
          onClick={() => {
            t.questions.forEach((q) => q.audioId && deleteTeacherAudio(q.audioId));
            del(t.id);
            onClose();
          }}
        />
        <Btn label={UI.back} className="ghost" onClick={onClose} />
      </div>
    </div>
  );
}

export function TeacherScreen({ onBack, onStart, onReview }: { onBack: () => void; onStart: (s: PlayScene, mode: Mode, count?: number) => void; onReview: () => void }) {
  const v = useVoice();
  const g = useGame();
  const [unlocked, setUnlocked] = useState(!v.consent.pin);
  const [pin, setPin] = useState('');
  const [bad, setBad] = useState(false);
  const [st, setSt] = useState<ServerStatus | null>(null);
  const [edit, setEdit] = useState<TeacherTopic | null>(null);
  const [examScene, setExamScene] = useState(ORAL[0].id);
  const [examN, setExamN] = useState(8);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  useEffect(() => {
    serverStatus(true).then(setSt);
  }, []);

  if (!unlocked)
    return (
      <div className="screen voice-tools">
        <div className="screen-head">
          <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onBack} />
          <Es t={V.teacher} as="h1" />
        </div>
        <div className="card">
          <Es t={V.enterPin} as="p" />
          <input className="text-in" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
          <Btn
            label={UI.resume}
            className="primary"
            onClick={() => {
              if (pin === v.consent.pin) setUnlocked(true);
              else setBad(true);
            }}
          />
          {bad && <Es t={V.wrongPin} as="p" className="warn" />}
        </div>
      </div>
    );

  const sceneFor = (id: string): PlayScene | null => {
    const o = ORAL.find((s) => s.id === id);
    if (o) return fromOral(o, g.cefr);
    const t = v.topics.find((x) => 'topic-' + x.id === id);
    return t ? fromTopic(t, g.cefr) : null;
  };

  return (
    <div className="screen voice-tools">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onBack} />
        <Es t={V.teacher} as="h1" />
      </div>
      <div className="card">
        <Es t={V.aiStatus} as="h3" />
        {st && (
          <ul>
            <li>{st.ai ? '✅' : '⚠️'} <Es t={st.ai ? V.aiReady : V.aiMissing} /></li>
            <li>{st.stt ? '✅' : 'ℹ️'} <Es t={st.stt ? V.sttReady : V.sttMissing} /></li>
          </ul>
        )}
        <Es t={V.correctionMoment} as="h3" />
        <div className="row wrap">
          <button className={`chip ${v.correction === 'immediate' ? 'on' : ''}`} onClick={() => v.setCorrection('immediate')}>
            {V.correctNow.es}
          </button>
          <button className={`chip ${v.correction === 'end' ? 'on' : ''}`} onClick={() => v.setCorrection('end')}>
            {V.correctEnd.es}
          </button>
        </div>
      </div>

      <div className="card">
        <Es t={V.startExam} as="h3" />
        <div className="row wrap">
          <select value={examScene} onChange={(e) => setExamScene(e.target.value)}>
            {ORAL.map((s) => (
              <option key={s.id} value={s.id}>
                {s.icon} {s.title.es}
              </option>
            ))}
            {v.topics.map((t) => (
              <option key={t.id} value={'topic-' + t.id}>
                {t.icon} {t.title.es}
              </option>
            ))}
          </select>
          <select value={examN} onChange={(e) => setExamN(+e.target.value)}>
            {[5, 8, 10, 15, 20].map((n) => (
              <option key={n} value={n}>
                {n} {V.questions.es}
              </option>
            ))}
          </select>
          <span className="pill">{g.cefr}</span>
          <Btn label={V.startExam} icon="📝" className="primary small" onClick={() => {
            const s = sceneFor(examScene);
            if (s) onStart(s, 'exam', examN);
          }} />
        </div>
      </div>

      <div className="card">
        <Es t={V.myTopics} as="h3" />
        {edit ? (
          <TopicEditor topic={edit} ai={!!st?.ai} onClose={() => setEdit(null)} />
        ) : (
          <>
            {!v.topics.length && <Es t={V.myTopicsEmpty} as="p" className="muted" />}
            {v.topics.map((t) => (
              <div key={t.id} className="row">
                {t.icon} <Es t={t.title} /> <small>({t.questions.length})</small>
                <button className="mini" onClick={() => setEdit(t)}>
                  ✏️
                </button>
              </div>
            ))}
            <Btn label={V.newTopic} icon="➕" className="small" onClick={() => setEdit({ id: newId(), icon: '📋', title: { es: '', hy: '' }, character: COACH_CHAR.name, questions: [] })} />
          </>
        )}
      </div>

      <div className="card">
        <Es t={V.failedQuestions} as="h3" />
        {!v.failed.length ? (
          <Es t={V.noFailed} as="p" className="muted" />
        ) : (
          <>
            <ul>
              {v.failed.slice(0, 15).map((f) => (
                <li key={f.key}>
                  <small className="muted">{f.topic.es}:</small> <Es t={f.q} />
                </li>
              ))}
            </ul>
            <div className="row wrap">
              <Btn
                label={V.repeatFailed}
                icon="🔁"
                className="primary small"
                onClick={() =>
                  onStart(
                    { id: 'repaso', icon: '🔁', title: V.repaso, char: COACH_CHAR, greeting: p('Vamos a repasar las preguntas difíciles.', 'Եկ կրկնենք դժվար հարցերը։'), sign: 'REPASO', bg: '#dfe6e9', floor: '#2f9a44', questions: v.failed.map((f) => f.q) },
                    'guided',
                  )
                }
              />
              <Btn label={UI.restart} icon="🧹" className="small ghost" onClick={() => v.clearFailed()} />
            </div>
          </>
        )}
      </div>

      <div className="card">
        <Btn label={V.reviewRecordings} icon="🎧" className="primary" onClick={onReview} />
      </div>

      <div className="card">
        <Es t={V.consentManage} as="h3" />
        <label className="check">
          <input type="checkbox" checked={v.consent.ai} onChange={(e) => v.setConsent({ ai: e.target.checked })} /> <Es t={V.consentAi} />
        </label>
        <label className="check">
          <input type="checkbox" checked={v.consent.audioUpload} onChange={(e) => v.setConsent({ audioUpload: e.target.checked })} /> <Es t={V.consentAudio} />
        </label>
        {!confirmRevoke ? (
          <Btn label={V.consentRevoke} icon="🛑" className="danger small" onClick={() => setConfirmRevoke(true)} />
        ) : (
          <div className="row wrap">
            <Es t={V.confirmDeleteAll} />
            <Btn
              label={UI.yes}
              className="danger small"
              onClick={async () => {
                await deleteAllRecordings();
                v.wipe();
                v.revokeConsent();
                onBack();
              }}
            />
            <Btn label={UI.no} className="small" onClick={() => setConfirmRevoke(false)} />
          </div>
        )}
      </div>
    </div>
  );
}
